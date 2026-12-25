"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, Sparkles } from "lucide-react";

interface AssistantResponse {
  mode: string;
  provider: string;
  answer: string;
  note: string;
  sources: Array<{ id: string; title: string; docType: string; visibility: string }>;
  suggestedActionItems: Array<{ title: string; sourceDocId: string; dueDate: string | null }>;
}

export function AssistantClient({ orgSlug }: { orgSlug: string }) {
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AssistantResponse | null>(null);

  async function handleAsk(event: React.FormEvent) {
    event.preventDefault();
    if (!question.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/orgs/${encodeURIComponent(orgSlug)}/assistant`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: question.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to query assistant.");
        return;
      }
      setResult(data as AssistantResponse);
    } catch {
      setError("Network error while querying assistant.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <form onSubmit={handleAsk} className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-5">
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          required
          minLength={2}
          placeholder="Ask about authorized meeting minutes, decisions, policies, or handovers..."
          className="w-full flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600 sm:min-w-64"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          Ask
        </button>
        {error ? <p className="w-full text-xs text-red-700">{error}</p> : null}
      </form>

      {result ? (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="rounded-full bg-blue-50 px-2.5 py-0.5 font-medium text-blue-800">
              Mode: {result.provider === "none" ? "Citation-only retrieval (AI disabled)" : result.provider}
            </span>
            <span className="text-slate-500">Read-only · Human approval required for changes</span>
          </div>
          <p className="whitespace-pre-wrap text-sm leading-6 text-slate-800">{result.answer}</p>
          <p className="text-xs text-slate-500">{result.note}</p>

          {result.sources.length > 0 ? (
            <div className="border-t border-slate-100 pt-3">
              <p className="text-xs font-semibold text-slate-700">Cited Sources (RLS-filtered)</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {result.sources.map((src) => (
                  <Link
                    key={src.id}
                    href={`/org/${orgSlug}/memory/${src.id}`}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 hover:border-blue-400"
                  >
                    {src.title}
                  </Link>
                ))}
              </div>
            </div>
          ) : null}

          {result.suggestedActionItems.length > 0 ? (
            <div className="border-t border-slate-100 pt-3">
              <p className="text-xs font-semibold text-slate-700">
                Suggested Action Items (open source doc to approve)
              </p>
              <ul className="mt-2 space-y-1 text-xs text-slate-700">
                {result.suggestedActionItems.map((item, idx) => (
                  <li key={`${item.sourceDocId}-${idx}`}>
                    • {item.title}
                    {item.dueDate ? ` (due ${item.dueDate})` : ""}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
