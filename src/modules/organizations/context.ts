import { cache } from "react";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { OrgTerminology } from "@/modules/templates/packs";

export interface OrgSummary {
  org_id: string;
  slug: string;
  name: string;
  brand_color: string;
  template_key: string;
  membership_id: string;
  title: string | null;
}

const DEFAULT_TERMINOLOGY: OrgTerminology = {
  unitSingular: "Team",
  unitPlural: "Teams",
  memberSingular: "Member",
  memberPlural: "Members",
  leadTitle: "Lead",
  projectSingular: "Project",
  contributionLabel: "Contribution Passport",
};

export function resolveTerminology(raw: unknown): OrgTerminology {
  if (!raw || typeof raw !== "object") return DEFAULT_TERMINOLOGY;
  const obj = raw as Record<string, unknown>;
  return {
    unitSingular:
      typeof obj.unitSingular === "string" ? obj.unitSingular : DEFAULT_TERMINOLOGY.unitSingular,
    unitPlural:
      typeof obj.unitPlural === "string" ? obj.unitPlural : DEFAULT_TERMINOLOGY.unitPlural,
    memberSingular:
      typeof obj.memberSingular === "string"
        ? obj.memberSingular
        : DEFAULT_TERMINOLOGY.memberSingular,
    memberPlural:
      typeof obj.memberPlural === "string" ? obj.memberPlural : DEFAULT_TERMINOLOGY.memberPlural,
    leadTitle: typeof obj.leadTitle === "string" ? obj.leadTitle : DEFAULT_TERMINOLOGY.leadTitle,
    projectSingular:
      typeof obj.projectSingular === "string"
        ? obj.projectSingular
        : DEFAULT_TERMINOLOGY.projectSingular,
    contributionLabel:
      typeof obj.contributionLabel === "string"
        ? obj.contributionLabel
        : DEFAULT_TERMINOLOGY.contributionLabel,
  };
}

export const requireAuthenticatedUser = cache(async () => {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  return { supabase, user };
});

export const loadMyOrganizations = cache(async (): Promise<OrgSummary[]> => {
  const { supabase } = await requireAuthenticatedUser();
  const { data } = await supabase.rpc("get_my_organizations");
  return (data ?? []).map((row) => ({
    org_id: row.org_id,
    slug: row.slug,
    name: row.name,
    brand_color: row.brand_color,
    template_key: row.template_key,
    membership_id: row.membership_id,
    title: row.title,
  }));
});

export const loadOrgWorkspace = cache(async (orgSlug: string) => {
  const { supabase, user } = await requireAuthenticatedUser();

  // Fetch org metadata and user's org list in parallel (saves 1 sequential round-trip).
  const [{ data: org }, { data: myOrgs }] = await Promise.all([
    supabase.from("organizations").select("*").eq("slug", orgSlug).maybeSingle(),
    supabase.rpc("get_my_organizations"),
  ]);

  if (!org) {
    return null;
  }

  const { data: membership } = await supabase
    .from("org_memberships")
    .select("*")
    .eq("org_id", org.id)
    .eq("user_id", user.id)
    .eq("status", "active")
    .maybeSingle();

  if (!membership) {
    return null;
  }

  const [{ data: units }, { data: statuses }, { data: myAssignments }] = await Promise.all([
    supabase
      .from("org_units")
      .select("*")
      .eq("org_id", org.id)
      .eq("is_archived", false)
      .order("sort_order", { ascending: true }),
    supabase
      .from("workflow_statuses")
      .select("*")
      .eq("org_id", org.id)
      .order("sort_order", { ascending: true }),
    supabase
      .from("member_role_assignments")
      .select("role_id, unit_id, roles(key, name, is_admin)")
      .eq("org_id", org.id)
      .eq("membership_id", membership.id),
  ]);

  const isAdmin = (myAssignments ?? []).some((a) => {
    const role = a.roles as { is_admin?: boolean } | null;
    return Boolean(role?.is_admin);
  });

  return {
    supabase,
    user,
    org,
    membership,
    isAdmin,
    terminology: resolveTerminology(org.terminology),
    myOrgs: (myOrgs ?? []) as OrgSummary[],
    units: units ?? [],
    statuses: statuses ?? [],
  };
});
