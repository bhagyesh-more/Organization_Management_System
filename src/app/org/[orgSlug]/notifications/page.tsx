import Link from "next/link";
import { notFound } from "next/navigation";
import { loadOrgWorkspace } from "@/modules/organizations/context";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/modules/comms/notification-actions";
import { Bell, CheckCheck } from "lucide-react";

export default async function NotificationsPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) notFound();

  const { data: items } = await ctx.supabase
    .from("notifications")
    .select("id, title, body, link_path, read_at, created_at")
    .eq("org_id", ctx.org.id)
    .eq("recipient_user_id", ctx.user.id)
    .order("created_at", { ascending: false })
    .limit(50);

  const unreadCount = (items ?? []).filter((n) => !n.read_at).length;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
            Inbox · {unreadCount} unread
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">Notifications</h1>
        </div>
        {unreadCount > 0 ? (
          <form action={markAllNotificationsReadAction}>
            <input type="hidden" name="orgSlug" value={ctx.org.slug} />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
            >
              <CheckCheck className="h-4 w-4" aria-hidden="true" />
              Mark all read
            </button>
          </form>
        ) : null}
      </header>

      <section className="space-y-2.5">
        {(items ?? []).length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
            <Bell className="mx-auto mb-2 h-6 w-6 text-slate-400" aria-hidden="true" />
            You&apos;re all caught up.
          </div>
        ) : (
          (items ?? []).map((n) => (
            <article
              key={n.id}
              className={`rounded-xl border p-4 ${
                n.read_at
                  ? "border-slate-200 bg-white"
                  : "border-blue-200 bg-blue-50/40"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{n.title}</p>
                  {n.body ? <p className="mt-0.5 text-sm text-slate-700">{n.body}</p> : null}
                  <div className="mt-1.5 flex items-center gap-3 text-xs text-slate-500">
                    <span>{new Date(n.created_at).toLocaleString()}</span>
                    {n.link_path && n.link_path.startsWith("/") && !n.link_path.startsWith("//") ? (
                      <Link href={n.link_path} className="font-medium text-blue-700 hover:underline">
                        Open record →
                      </Link>
                    ) : null}
                  </div>
                </div>
                {!n.read_at ? (
                  <form action={markNotificationReadAction}>
                    <input type="hidden" name="orgSlug" value={ctx.org.slug} />
                    <input type="hidden" name="notificationId" value={n.id} />
                    <button
                      type="submit"
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Mark read
                    </button>
                  </form>
                ) : null}
              </div>
            </article>
          ))
        )}
      </section>
    </div>
  );
}
