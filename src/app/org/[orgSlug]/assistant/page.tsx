import { notFound } from "next/navigation";
import { loadOrgWorkspace } from "@/modules/organizations/context";
import { AssistantClient } from "@/components/oms/assistant-client";

export default async function AssistantPage({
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
          Phase 4 · Optional AI Layer
        </p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">Organizational Assistant</h1>
        <p className="mt-1 text-sm text-slate-600">
          Answers strictly from authorized Organization Memory records with source citations. Works even when AI is disabled and never silently mutates tasks or records.
        </p>
      </header>

      <AssistantClient orgSlug={ctx.org.slug} />
    </div>
  );
}
