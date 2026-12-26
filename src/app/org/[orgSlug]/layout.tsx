import { notFound } from "next/navigation";
import { loadOrgWorkspace } from "@/modules/organizations/context";
import { WorkspaceShell } from "@/components/oms/workspace-shell";

export default async function OrgLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const ctx = await loadOrgWorkspace(orgSlug);

  if (!ctx) {
    notFound();
  }

  return (
    <WorkspaceShell
      org={{
        slug: ctx.org.slug,
        name: ctx.org.name,
        brand_color: ctx.org.brand_color,
        logo_url: ctx.org.logo_url,
      }}
      myOrgs={ctx.myOrgs}
      terminology={ctx.terminology}
      userEmail={ctx.user.email ?? ""}
    >
      {children}
    </WorkspaceShell>
  );
}
