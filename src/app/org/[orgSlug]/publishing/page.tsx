import { notFound } from "next/navigation";
import { loadOrgWorkspace } from "@/modules/organizations/context";
import {
  ApiTokenCreateForm,
  PublishItemForm,
} from "@/components/oms/publishing-client";
import {
  revokeApiTokenAction,
  transitionPublishStateAction,
} from "@/modules/publishing/actions";

const STATE_BADGE: Record<string, string> = {
  draft: "bg-slate-100 text-slate-700 border-slate-200",
  approved: "bg-sky-50 text-sky-800 border-sky-200",
  published: "bg-emerald-50 text-emerald-800 border-emerald-200",
  unpublished: "bg-amber-50 text-amber-800 border-amber-200",
};

export default async function PublishingPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) notFound();

  const [{ data: items }, { data: tokens }] = await Promise.all([
    ctx.supabase
      .from("org_publish_queue")
      .select("id, resource_type, slug, title, state, public_payload, published_at")
      .eq("org_id", ctx.org.id)
      .order("created_at", { ascending: false }),
    ctx.isAdmin
      ? ctx.supabase
          .from("org_api_tokens")
          .select("id, name, token_prefix, scopes, revoked_at, created_at")
          .eq("org_id", ctx.org.id)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
  ]);

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
          External Website Boundary
        </p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">Public Publishing</h1>
        <p className="mt-1 text-sm text-slate-600">
          Read-only endpoint:{" "}
          <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-800">
            GET /api/public/v1/{ctx.org.slug}/announcement|event|achievement
          </code>
        </p>
      </header>

      <PublishItemForm orgSlug={ctx.org.slug} />

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-slate-900">Staging Queue</h2>
        {(items ?? []).length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">No staged public items yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100">
            {(items ?? []).map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-medium text-slate-900">{item.title}</p>
                  <p className="text-xs text-slate-500">
                    {item.resource_type} · /{item.slug}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${
                      STATE_BADGE[item.state] ?? STATE_BADGE.draft
                    }`}
                  >
                    {item.state}
                  </span>
                  {item.state !== "published" ? (
                    <form action={transitionPublishStateAction}>
                      <input type="hidden" name="orgSlug" value={ctx.org.slug} />
                      <input type="hidden" name="itemId" value={item.id} />
                      <input type="hidden" name="nextState" value="published" />
                      <button
                        type="submit"
                        className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-700"
                      >
                        Publish
                      </button>
                    </form>
                  ) : (
                    <form action={transitionPublishStateAction}>
                      <input type="hidden" name="orgSlug" value={ctx.org.slug} />
                      <input type="hidden" name="itemId" value={item.id} />
                      <input type="hidden" name="nextState" value="unpublished" />
                      <button
                        type="submit"
                        className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Unpublish
                      </button>
                    </form>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {ctx.isAdmin ? (
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Read-Only API Tokens</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Tokens are stored strictly as SHA-256 hashes and scoped to <code>public:read</code>.
            </p>
          </div>
          <ApiTokenCreateForm orgSlug={ctx.org.slug} />
          <ul className="divide-y divide-slate-100 text-xs">
            {(tokens ?? []).map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-2 py-2.5">
                <div>
                  <p className="font-medium text-slate-900">{t.name}</p>
                  <p className="font-mono text-slate-500">
                    {t.token_prefix}… {t.revoked_at ? "(revoked)" : "(active)"}
                  </p>
                </div>
                {!t.revoked_at ? (
                  <form action={revokeApiTokenAction}>
                    <input type="hidden" name="orgSlug" value={ctx.org.slug} />
                    <input type="hidden" name="tokenId" value={t.id} />
                    <button
                      type="submit"
                      className="rounded border border-red-200 bg-red-50 px-2.5 py-1 font-medium text-red-700 hover:bg-red-100"
                    >
                      Revoke
                    </button>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
