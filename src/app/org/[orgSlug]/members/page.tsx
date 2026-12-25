import { notFound } from "next/navigation";
import { loadOrgWorkspace } from "@/modules/organizations/context";
import { InviteMemberForm } from "@/components/oms/member-controls";

const AVAILABILITY_BADGE: Record<string, string> = {
  available: "bg-emerald-50 text-emerald-800 border-emerald-200",
  balanced: "bg-sky-50 text-sky-800 border-sky-200",
  stretched: "bg-amber-50 text-amber-800 border-amber-200",
  unavailable: "bg-slate-100 text-slate-700 border-slate-200",
};

export default async function MembersPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) notFound();

  const [{ data: memberships }, { data: roles }, { data: canInvite }] = await Promise.all([
    ctx.supabase
      .from("org_memberships")
      .select("id, user_id, title, status, availability, joined_at")
      .eq("org_id", ctx.org.id)
      .order("joined_at", { ascending: true }),
    ctx.supabase
      .from("roles")
      .select("id, name")
      .eq("org_id", ctx.org.id)
      .order("name", { ascending: true }),
    ctx.supabase.rpc("has_org_permission", {
      target_org_id: ctx.org.id,
      perm_key: "member.invite",
    }),
  ]);

  const userIds = (memberships ?? []).map((m) => m.user_id);
  const { data: profiles } =
    userIds.length > 0
      ? await ctx.supabase.from("profiles").select("id, full_name, email").in("id", userIds)
      : { data: [] };

  const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
          People Directory
        </p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">
          {ctx.terminology.memberPlural}
        </h1>
      </header>

      {canInvite ? (
        <InviteMemberForm
          orgSlug={ctx.org.slug}
          unitLabel={ctx.terminology.unitSingular}
          roles={roles ?? []}
          units={ctx.units.map((u) => ({ id: u.id, name: u.name }))}
        />
      ) : null}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium">{ctx.terminology.memberSingular}</th>
              <th className="px-4 py-3 font-medium">Role title</th>
              <th className="px-4 py-3 font-medium">Lifecycle</th>
              <th className="px-4 py-3 font-medium">Availability</th>
              <th className="px-4 py-3 font-medium">Joined</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(memberships ?? []).map((m) => {
              const profile = profileMap.get(m.user_id);
              const badge = AVAILABILITY_BADGE[m.availability] ?? AVAILABILITY_BADGE.balanced;
              return (
                <tr key={m.id}>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">
                      {profile?.full_name || "Member"}
                    </p>
                    <p className="text-xs text-slate-500">{profile?.email}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{m.title ?? "—"}</td>
                  <td className="px-4 py-3 capitalize text-slate-700">{m.status}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${badge}`}>
                      {m.availability}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {m.joined_at.slice(0, 10)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
