import { notFound } from "next/navigation";
import { loadOrgWorkspace } from "@/modules/organizations/context";
import { UnitCreateForm } from "@/components/oms/unit-create-form";

export default async function UnitsPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) notFound();

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
          Organization Structure
        </p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">
          {ctx.terminology.unitPlural}
        </h1>
      </header>

      <UnitCreateForm orgSlug={ctx.org.slug} unitLabel={ctx.terminology.unitSingular} />

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {ctx.units.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500 sm:col-span-2 lg:col-span-3">
            No {ctx.terminology.unitPlural.toLowerCase()} yet.
          </div>
        ) : (
          ctx.units.map((unit) => (
            <article key={unit.id} className="rounded-xl border border-slate-200 bg-white p-5">
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-wide text-slate-600">
                {unit.unit_type}
              </span>
              <h2 className="mt-3 text-base font-semibold text-slate-900">{unit.name}</h2>
              {unit.description ? (
                <p className="mt-1 text-sm text-slate-600">{unit.description}</p>
              ) : null}
            </article>
          ))
        )}
      </section>
    </div>
  );
}
