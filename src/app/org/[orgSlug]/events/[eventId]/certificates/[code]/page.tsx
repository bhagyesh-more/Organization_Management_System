import Link from "next/link";
import { notFound } from "next/navigation";
import { loadOrgWorkspace } from "@/modules/organizations/context";
import { PrintButton } from "@/components/oms/print-button";

export default async function EventCertificatePage({
  params,
}: {
  params: Promise<{ orgSlug: string; eventId: string; code: string }>;
}) {
  const { orgSlug, eventId, code } = await params;
  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) notFound();

  const [{ data: ev }, { data: cert }] = await Promise.all([
    ctx.supabase
      .from("events")
      .select("title, starts_at, location")
      .eq("org_id", ctx.org.id)
      .eq("id", eventId)
      .maybeSingle(),
    ctx.supabase
      .from("event_certificates")
      .select("recipient_name, certificate_code, issued_at")
      .eq("org_id", ctx.org.id)
      .eq("event_id", eventId)
      .eq("certificate_code", code)
      .maybeSingle(),
  ]);

  if (!ev || !cert) notFound();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between print:hidden">
        <Link href={`/org/${ctx.org.slug}/events/${eventId}`} className="text-xs font-medium text-blue-700 hover:underline">
          ← Back to event
        </Link>
        <PrintButton label="Print / Save Certificate PDF" />
      </div>

      <article className="mx-auto max-w-3xl rounded-2xl border-4 border-double border-slate-800 bg-white p-12 text-center shadow-sm print:shadow-none">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-blue-700">
          {ctx.org.name}
        </p>
        <h1 className="mt-4 text-4xl font-bold tracking-tight text-slate-900">
          Certificate of Participation
        </h1>
        <p className="mt-6 text-sm text-slate-500">This certifies that</p>
        <p className="mt-2 text-3xl font-semibold text-slate-900">{cert.recipient_name}</p>
        <p className="mt-6 text-sm text-slate-600">participated in</p>
        <p className="mt-2 text-xl font-semibold text-slate-900">{ev.title}</p>
        <p className="mt-1 text-xs text-slate-500">
          {new Date(ev.starts_at).toLocaleDateString()}
          {ev.location ? ` · ${ev.location}` : ""}
        </p>
        <footer className="mt-10 flex items-center justify-between border-t border-slate-200 pt-4 text-xs text-slate-500">
          <span>Issued {new Date(cert.issued_at).toLocaleDateString()}</span>
          <span className="font-mono">{cert.certificate_code}</span>
        </footer>
      </article>
    </div>
  );
}
