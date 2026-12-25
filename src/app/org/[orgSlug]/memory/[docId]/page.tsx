import Link from "next/link";
import { notFound } from "next/navigation";
import { loadOrgWorkspace } from "@/modules/organizations/context";
import { parseDraftActionItems } from "@/modules/memory/action-items";
import { ActionItemApproveButton } from "@/components/oms/action-item-approve-button";
import { AddDocumentTagForm } from "@/components/oms/task-detail-client";
import { removeDocumentTagAction } from "@/modules/work/detail-actions";
import { X } from "lucide-react";

export default async function DocumentDetailPage({
  params,
}: {
  params: Promise<{ orgSlug: string; docId: string }>;
}) {
  const { orgSlug, docId } = await params;
  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) notFound();

  const [{ data: doc }, { data: tagLinks }] = await Promise.all([
    ctx.supabase
      .from("documents")
      .select("*")
      .eq("org_id", ctx.org.id)
      .eq("id", docId)
      .maybeSingle(),
    ctx.supabase
      .from("document_tag_links")
      .select("tag_id, document_tags(id, name)")
      .eq("org_id", ctx.org.id)
      .eq("document_id", docId),
  ]);

  if (!doc) notFound();

  const tags = (tagLinks ?? [])
    .map((tl) => tl.document_tags as { id: string; name: string } | null)
    .filter((t): t is { id: string; name: string } => Boolean(t));

  const actionItems = parseDraftActionItems(doc.body_markdown);

  return (
    <div className="space-y-6">
      <Link
        href={`/org/${ctx.org.slug}/memory`}
        className="text-xs font-medium text-blue-700 hover:underline"
      >
        ← Back to Organization Memory
      </Link>

      <article className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium capitalize text-slate-700">
            {doc.doc_type.replace("_", " ")}
          </span>
          <span className="rounded-full border border-slate-200 px-2.5 py-0.5">
            {doc.visibility.replace("_", " ")}
          </span>
          <span>Updated {new Date(doc.updated_at).toLocaleString()}</span>
        </div>
        <h1 className="mt-3 text-2xl font-bold text-slate-900">{doc.title}</h1>
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {tags.map((tag) => (
            <form
              key={tag.id}
              action={removeDocumentTagAction}
              className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-800"
            >
              <input type="hidden" name="orgSlug" value={ctx.org.slug} />
              <input type="hidden" name="docId" value={doc.id} />
              <input type="hidden" name="tagId" value={tag.id} />
              #{tag.name}
              <button
                type="submit"
                aria-label={`Remove tag ${tag.name}`}
                className="text-blue-400 hover:text-red-600"
              >
                <X className="h-3 w-3" />
              </button>
            </form>
          ))}
        </div>
        <AddDocumentTagForm orgSlug={ctx.org.slug} docId={doc.id} />
        <pre className="mt-5 whitespace-pre-wrap rounded-lg bg-slate-50 p-4 font-sans text-sm leading-6 text-slate-800">
          {doc.body_markdown || "No content recorded yet."}
        </pre>
      </article>

      {actionItems.length > 0 ? (
        <section className="rounded-xl border border-blue-200 bg-blue-50/40 p-5">
          <h2 className="text-sm font-semibold text-slate-900">
            Suggested Action Items (AI-Free Parser — Human Approval Required)
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Review extracted lines before creating tasks. Nothing is assigned automatically.
          </p>
          <ul className="mt-4 divide-y divide-blue-100">
            {actionItems.map((item) => (
              <li
                key={`${item.sourceLine}-${item.title}`}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div>
                  <p className="text-sm font-medium text-slate-900">{item.title}</p>
                  <p className="text-xs text-slate-500">
                    Line {item.sourceLine}
                    {item.assigneeHint ? ` · hint @${item.assigneeHint}` : ""}
                    {item.dueDate ? ` · due ${item.dueDate}` : ""}
                  </p>
                </div>
                <ActionItemApproveButton
                  orgSlug={ctx.org.slug}
                  sourceDocId={doc.id}
                  unitId={doc.unit_id}
                  item={item}
                />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
