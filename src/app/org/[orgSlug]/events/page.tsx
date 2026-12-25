import Link from "next/link";
import { notFound } from "next/navigation";
import { loadOrgWorkspace } from "@/modules/organizations/context";
import { EventCreateForm } from "@/components/oms/events-client";
import { CalendarDays, MapPin } from "lucide-react";

export default async function EventsPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) notFound();

  const [{ data: events }, { data: projects }] = await Promise.all([
    ctx.supabase
      .from("events")
      .select("id, title, description, location, starts_at, state, capacity, unit_id")
      .eq("org_id", ctx.org.id)
      .order("starts_at", { ascending: false }),
    ctx.supabase
      .from("projects")
      .select("id, title")
      .eq("org_id", ctx.org.id)
      .order("title", { ascending: true }),
  ]);

  const unitMap = new Map(ctx.units.map((u) => [u.id, u.name]));

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
          Phase 3 · Activities &amp; Outreach
        </p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">Events</h1>
        <p className="mt-1 text-sm text-slate-600">
          Plan events, track registrations &amp; check-ins, collect feedback, issue certificates, and stage approved items to your public website.
        </p>
      </header>

      <EventCreateForm
        orgSlug={ctx.org.slug}
        unitLabel={ctx.terminology.unitSingular}
        units={ctx.units.map((u) => ({ id: u.id, name: u.name }))}
        projects={(projects ?? []).map((p) => ({ id: p.id, title: p.title }))}
      />

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {(events ?? []).length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500 sm:col-span-2 lg:col-span-3">
            No events planned yet.
          </div>
        ) : (
          (events ?? []).map((ev) => (
            <Link
              key={ev.id}
              href={`/org/${ctx.org.slug}/events/${ev.id}`}
              className="rounded-xl border border-slate-200 bg-white p-5 transition hover:border-blue-400"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium capitalize text-slate-700">
                  {ev.state}
                </span>
                {ev.unit_id ? (
                  <span className="text-[11px] text-slate-500">{unitMap.get(ev.unit_id)}</span>
                ) : null}
              </div>
              <h2 className="mt-3 text-base font-semibold text-slate-900">{ev.title}</h2>
              <div className="mt-2 space-y-1 text-xs text-slate-500">
                <p className="flex items-center gap-1.5">
                  <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                  {new Date(ev.starts_at).toLocaleString()}
                </p>
                {ev.location ? (
                  <p className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    {ev.location}
                  </p>
                ) : null}
              </div>
            </Link>
          ))
        )}
      </section>
    </div>
  );
}
