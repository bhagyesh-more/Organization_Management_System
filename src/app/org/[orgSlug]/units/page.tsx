import { notFound } from "next/navigation";
import { loadOrgWorkspace } from "@/modules/organizations/context";
import { getTemplatePack, type OrgTemplatePack } from "@/modules/templates/packs";
import { UnitCreateForm } from "@/components/oms/unit-create-form";

interface UnitRow {
  id: string;
  name: string;
  unit_type: string;
  description: string | null;
  parent_unit_id: string | null;
}

export default async function UnitsPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) notFound();

  const [{ data: canManage }, { data: unitAssignments }] = await Promise.all([
    ctx.supabase.rpc("has_org_permission", {
      target_org_id: ctx.org.id,
      perm_key: "unit.manage",
    }),
    ctx.supabase
      .from("member_role_assignments")
      .select("unit_id, membership_id")
      .eq("org_id", ctx.org.id)
      .not("unit_id", "is", null),
  ]);

  const memberSetsByUnit = new Map<string, Set<string>>();
  for (const row of unitAssignments ?? []) {
    if (!row.unit_id) continue;
    const set = memberSetsByUnit.get(row.unit_id) ?? new Set<string>();
    set.add(row.membership_id);
    memberSetsByUnit.set(row.unit_id, set);
  }

  const templatePack = getTemplatePack(ctx.org.template_key as OrgTemplatePack["key"]);
  const unitTypes = templatePack?.defaultUnitTypes ?? ["executive", "committee", "chapter", "team"];

  const units: UnitRow[] = ctx.units.map((u) => ({
    id: u.id,
    name: u.name,
    unit_type: u.unit_type,
    description: u.description,
    parent_unit_id: u.parent_unit_id,
  }));

  const unitIds = new Set(units.map((u) => u.id));
  const childrenByParent = new Map<string, UnitRow[]>();
  const topLevel: UnitRow[] = [];

  for (const unit of units) {
    if (unit.parent_unit_id && unitIds.has(unit.parent_unit_id)) {
      const list = childrenByParent.get(unit.parent_unit_id) ?? [];
      list.push(unit);
      childrenByParent.set(unit.parent_unit_id, list);
    } else {
      topLevel.push(unit);
    }
  }

  function renderUnitCard(unit: UnitRow, depth = 0, visited = new Set<string>()) {
    if (visited.has(unit.id)) return null;
    const nextVisited = new Set(visited);
    nextVisited.add(unit.id);
    const memberCount = memberSetsByUnit.get(unit.id)?.size ?? 0;
    const children = childrenByParent.get(unit.id) ?? [];
    return (
      <div key={unit.id} className={depth > 0 ? "mt-3 border-l-2 border-slate-200 pl-4" : ""}>
        <article className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-wide text-slate-600">
              {unit.unit_type}
            </span>
            <span className="text-xs text-slate-500">
              {memberCount} assigned {memberCount === 1 ? "member" : "members"}
            </span>
          </div>
          <h2 className="mt-3 text-base font-semibold text-slate-900">{unit.name}</h2>
          {unit.description ? (
            <p className="mt-1 text-sm text-slate-600">{unit.description}</p>
          ) : null}
        </article>
        {children.length > 0 ? (
          <div className="space-y-3">
            {children.map((child) => renderUnitCard(child, depth + 1, nextVisited))}
          </div>
        ) : null}
      </div>
    );
  }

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

      {canManage ? (
        <UnitCreateForm
          orgSlug={ctx.org.slug}
          unitLabel={ctx.terminology.unitSingular}
          unitTypes={unitTypes}
          parentUnits={units.map((u) => ({ id: u.id, name: u.name }))}
        />
      ) : null}

      <section className="grid gap-4 lg:grid-cols-2">
        {topLevel.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500 lg:col-span-2">
            No {ctx.terminology.unitPlural.toLowerCase()} yet.
          </div>
        ) : (
          topLevel.map((unit) => renderUnitCard(unit, 0))
        )}
      </section>
    </div>
  );
}
