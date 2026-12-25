import { notFound } from "next/navigation";
import { loadOrgWorkspace } from "@/modules/organizations/context";
import { AnnouncementForm } from "@/components/oms/comms-client";
import { Pin } from "lucide-react";

export default async function AnnouncementsPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) notFound();

  const { data: items } = await ctx.supabase
    .from("announcements")
    .select("id, title, body, is_pinned, unit_id, created_at")
    .eq("org_id", ctx.org.id)
    .order("is_pinned", { ascending: false })
    .order("created_at", { ascending: false });

  const unitMap = new Map(ctx.units.map((u) => [u.id, u.name]));

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
          Module 5.10 · Internal Comms
        </p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">Announcements</h1>
        <p className="mt-1 text-sm text-slate-600">
          Targeted updates for your organization and {ctx.terminology.unitPlural.toLowerCase()}.
        </p>
      </header>

      <AnnouncementForm
        orgSlug={ctx.org.slug}
        unitLabel={ctx.terminology.unitSingular}
        units={ctx.units.map((u) => ({ id: u.id, name: u.name }))}
      />

      <section className="space-y-3">
        {(items ?? []).length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
            No announcements posted yet.
          </div>
        ) : (
          (items ?? []).map((item) => (
            <article key={item.id} className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-1.5 text-base font-semibold text-slate-900">
                  {item.is_pinned ? (
                    <Pin className="h-4 w-4 text-blue-600" aria-hidden="true" />
                  ) : null}
                  {item.title}
                </h2>
                <span className="text-xs text-slate-400">
                  {item.unit_id ? `${unitMap.get(item.unit_id)} · ` : "Org-wide · "}
                  {new Date(item.created_at).toLocaleDateString()}
                </span>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                {item.body}
              </p>
            </article>
          ))
        )}
      </section>
    </div>
  );
}
