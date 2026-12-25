import { notFound } from "next/navigation";
import { loadOrgWorkspace } from "@/modules/organizations/context";
import { ProjectCreateForm } from "@/components/oms/project-create-form";

export default async function ProjectsPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) notFound();

  const { data: projects } = await ctx.supabase
    .from("projects")
    .select("id, title, summary, state, unit_id, target_end_at")
    .eq("org_id", ctx.org.id)
    .order("created_at", { ascending: false });

  const unitMap = new Map(ctx.units.map((u) => [u.id, u.name]));

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
          Initiatives & Milestones
        </p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">
          {ctx.terminology.projectSingular}s
        </h1>
      </header>

      <ProjectCreateForm
        orgSlug={ctx.org.slug}
        projectLabel={ctx.terminology.projectSingular}
        unitLabel={ctx.terminology.unitSingular}
        units={ctx.units.map((u) => ({ id: u.id, name: u.name }))}
      />

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {(projects ?? []).length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500 sm:col-span-2 lg:col-span-3">
            No {ctx.terminology.projectSingular.toLowerCase()}s yet.
          </div>
        ) : (
          (projects ?? []).map((project) => (
            <article
              key={project.id}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium capitalize text-slate-700">
                  {project.state.replace("_", " ")}
                </span>
                {project.target_end_at ? (
                  <span className="text-xs text-slate-400">
                    Target {project.target_end_at.slice(0, 10)}
                  </span>
                ) : null}
              </div>
              <h2 className="mt-3 text-base font-semibold text-slate-900">
                {project.title}
              </h2>
              {project.summary ? (
                <p className="mt-1 text-sm text-slate-600">{project.summary}</p>
              ) : null}
              <p className="mt-3 text-xs font-medium text-slate-500">
                {project.unit_id ? (unitMap.get(project.unit_id) ?? ctx.terminology.unitSingular) : "Organization-wide"}
              </p>
            </article>
          ))
        )}
      </section>
    </div>
  );
}
