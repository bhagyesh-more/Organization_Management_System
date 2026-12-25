import Link from "next/link";
import { notFound } from "next/navigation";
import { loadOrgWorkspace } from "@/modules/organizations/context";
import {
  EventFeedbackForm,
  EventRegisterForm,
} from "@/components/oms/events-client";
import {
  issueEventCertificateAction,
  stageEventToPublicAction,
  toggleEventCheckInAction,
} from "@/modules/events/actions";
import { Award, CheckCircle2, Globe } from "lucide-react";

export default async function EventDetailPage({
  params,
}: {
  params: Promise<{ orgSlug: string; eventId: string }>;
}) {
  const { orgSlug, eventId } = await params;
  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) notFound();

  const [{ data: ev }, { data: regs }, { data: feedback }, { data: certs }] =
    await Promise.all([
      ctx.supabase
        .from("events")
        .select("*")
        .eq("org_id", ctx.org.id)
        .eq("id", eventId)
        .maybeSingle(),
      ctx.supabase
        .from("event_registrations")
        .select("*")
        .eq("org_id", ctx.org.id)
        .eq("event_id", eventId)
        .order("registered_at", { ascending: false }),
      ctx.supabase
        .from("event_feedback")
        .select("id, rating, comments, submitted_at")
        .eq("org_id", ctx.org.id)
        .eq("event_id", eventId)
        .order("submitted_at", { ascending: false }),
      ctx.supabase
        .from("event_certificates")
        .select("registration_id, certificate_code")
        .eq("org_id", ctx.org.id)
        .eq("event_id", eventId),
    ]);

  if (!ev) notFound();

  const certMap = new Map((certs ?? []).map((c) => [c.registration_id, c.certificate_code]));
  const checkedInCount = (regs ?? []).filter((r) => Boolean(r.checked_in_at)).length;
  const avgRating =
    (feedback ?? []).length > 0
      ? ((feedback ?? []).reduce((sum, f) => sum + f.rating, 0) / (feedback ?? []).length).toFixed(1)
      : "—";

  return (
    <div className="space-y-6">
      <Link href={`/org/${ctx.org.slug}/events`} className="text-xs font-medium text-blue-700 hover:underline">
        ← Back to Events
      </Link>

      <article className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium capitalize text-slate-700">
              {ev.state}
            </span>
            <h1 className="mt-2 text-2xl font-bold text-slate-900">{ev.title}</h1>
            <p className="mt-1 text-sm text-slate-500">
              {new Date(ev.starts_at).toLocaleString()}
              {ev.location ? ` · ${ev.location}` : ""}
              {ev.capacity ? ` · Capacity ${ev.capacity}` : ""}
            </p>
            {ev.description ? (
              <p className="mt-3 text-sm leading-6 text-slate-700">{ev.description}</p>
            ) : null}
          </div>
          <form action={stageEventToPublicAction}>
            <input type="hidden" name="orgSlug" value={ctx.org.slug} />
            <input type="hidden" name="eventId" value={ev.id} />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-medium text-blue-800 hover:bg-blue-100"
            >
              <Globe className="h-3.5 w-3.5" aria-hidden="true" />
              Stage to Public API
            </button>
          </form>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg bg-slate-50 p-3">
            <p className="text-[11px] text-slate-500">Registrations</p>
            <p className="text-xl font-bold text-slate-900">{(regs ?? []).length}</p>
          </div>
          <div className="rounded-lg bg-slate-50 p-3">
            <p className="text-[11px] text-slate-500">Checked in</p>
            <p className="text-xl font-bold text-emerald-700">{checkedInCount}</p>
          </div>
          <div className="rounded-lg bg-slate-50 p-3">
            <p className="text-[11px] text-slate-500">Average rating</p>
            <p className="text-xl font-bold text-slate-900">{avgRating}</p>
          </div>
        </div>
      </article>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-slate-900">
          Registrations, Attendance &amp; Certificates
        </h2>
        <EventRegisterForm orgSlug={ctx.org.slug} eventId={ev.id} />
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2 pr-3 font-medium">Attendee</th>
                <th className="py-2 pr-3 font-medium">Attendance</th>
                <th className="py-2 font-medium">Certificate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(regs ?? []).map((r) => {
                const certCode = certMap.get(r.id);
                return (
                  <tr key={r.id}>
                    <td className="py-2.5 pr-3">
                      <p className="font-medium text-slate-900">{r.attendee_name}</p>
                      <p className="text-slate-500">{r.attendee_email}</p>
                    </td>
                    <td className="py-2.5 pr-3">
                      <form action={toggleEventCheckInAction}>
                        <input type="hidden" name="orgSlug" value={ctx.org.slug} />
                        <input type="hidden" name="eventId" value={ev.id} />
                        <input type="hidden" name="registrationId" value={r.id} />
                        <input
                          type="hidden"
                          name="nextCheckedIn"
                          value={r.checked_in_at ? "false" : "true"}
                        />
                        <button
                          type="submit"
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-medium ${
                            r.checked_in_at
                              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                          }`}
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          {r.checked_in_at ? "Checked in" : "Check in"}
                        </button>
                      </form>
                    </td>
                    <td className="py-2.5">
                      {certCode ? (
                        <Link
                          href={`/org/${ctx.org.slug}/events/${ev.id}/certificates/${certCode}`}
                          className="inline-flex items-center gap-1 font-mono text-[11px] text-emerald-800 hover:underline"
                        >
                          <Award className="h-3.5 w-3.5" />
                          {certCode}
                        </Link>
                      ) : r.checked_in_at ? (
                        <form action={issueEventCertificateAction}>
                          <input type="hidden" name="orgSlug" value={ctx.org.slug} />
                          <input type="hidden" name="eventId" value={ev.id} />
                          <input type="hidden" name="registrationId" value={r.id} />
                          <input type="hidden" name="recipientName" value={r.attendee_name} />
                          <button
                            type="submit"
                            className="rounded border border-blue-200 bg-blue-50 px-2.5 py-0.5 font-medium text-blue-800 hover:bg-blue-100"
                          >
                            Issue cert
                          </button>
                        </form>
                      ) : (
                        <span className="text-slate-400">Check in first</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-slate-900">Post-Event Feedback</h2>
        <EventFeedbackForm orgSlug={ctx.org.slug} eventId={ev.id} />
        {(feedback ?? []).length > 0 ? (
          <ul className="mt-4 divide-y divide-slate-100 text-xs">
            {(feedback ?? []).map((f) => (
              <li key={f.id} className="py-2.5">
                <span className="font-semibold text-slate-900">{f.rating}/5</span>
                {f.comments ? <p className="mt-0.5 text-slate-700">{f.comments}</p> : null}
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    </div>
  );
}
