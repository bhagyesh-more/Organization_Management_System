"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, Send, Sparkles } from "lucide-react";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  mode?: string;
  provider?: string;
  note?: string;
  sources?: Array<{ id: string; title: string; docType: string; visibility: string }>;
  suggestedActionItems?: Array<{ title: string; sourceDocId: string; dueDate: string | null }>;
}

const QUICK_PROMPTS = [
  "Give me an overview of this workspace",
  "How do I invite members and assign tasks?",
  "What roles and chapters are configured?",
  "Summarize our recent Memory documents",
];

export function AssistantClient({ orgSlug }: { orgSlug: string }) {
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: trimmed,
    };
    const nextHistory = [...messages, userMsg].slice(-8).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setMessages((prev) => [...prev, userMsg]);
    setQuestion("");
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`/api/orgs/${encodeURIComponent(orgSlug)}/assistant`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: trimmed, history: nextHistory.slice(0, -1) }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to query assistant.");
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: data.answer,
          mode: data.mode,
          provider: data.provider,
          note: data.note,
          sources: data.sources ?? [],
          suggestedActionItems: data.suggestedActionItems ?? [],
        },
      ]);
    } catch {
      setError("Network error while querying assistant.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {QUICK_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={loading}
            onClick={() => void sendMessage(prompt)}
            className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-blue-400 hover:text-blue-700 disabled:opacity-50"
          >
            {prompt}
          </button>
        ))}
      </div>

      <div className="min-h-64 space-y-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-blue-700">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </span>
            <p className="mt-3 text-sm font-semibold text-slate-900">
              Ask me anything about your workspace
            </p>
            <p className="mt-1 max-w-md text-xs text-slate-500">
              I can chat naturally, summarize live tasks/members/chapters, guide you through
              features, and answer from your authorized Memory documents. Read-only — I never modify
              records silently.
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm sm:max-w-[80%] ${
                  msg.role === "user"
                    ? "bg-blue-600 text-white"
                    : "border border-slate-200 bg-slate-50 text-slate-900"
                }`}
              >
                {msg.role === "assistant" && msg.provider ? (
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[10px]">
                    <span
                      className={`rounded-full px-2 py-0.5 font-medium ${
                        msg.mode === "llm"
                          ? "bg-emerald-50 text-emerald-800"
                          : msg.mode === "llm_error"
                            ? "bg-red-50 text-red-700"
                            : "bg-blue-50 text-blue-800"
                      }`}
                    >
                      {msg.mode === "llm"
                        ? `Gemini AI (${msg.provider})`
                        : msg.mode === "llm_error"
                          ? "Gemini error"
                          : "Basic mode (AI disabled)"}
                    </span>
                    <span className="text-slate-500">Read-only</span>
                  </div>
                ) : null}

                <p className="whitespace-pre-wrap leading-6">{msg.content}</p>

                {msg.note ? <p className="mt-2 text-[11px] text-slate-500">{msg.note}</p> : null}

                {msg.sources && msg.sources.length > 0 ? (
                  <div className="mt-3 border-t border-slate-200 pt-2.5">
                    <p className="text-[11px] font-semibold text-slate-700">Cited Sources</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {msg.sources.map((src) => (
                        <Link
                          key={src.id}
                          href={`/org/${orgSlug}/memory/${src.id}`}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-800 hover:border-blue-400"
                        >
                          {src.title}
                        </Link>
                      ))}
                    </div>
                  </div>
                ) : null}

                {msg.suggestedActionItems && msg.suggestedActionItems.length > 0 ? (
                  <div className="mt-3 border-t border-slate-200 pt-2.5">
                    <p className="text-[11px] font-semibold text-slate-700">
                      Suggested Action Items (open source doc to approve)
                    </p>
                    <ul className="mt-1 space-y-0.5 text-[11px] text-slate-700">
                      {msg.suggestedActionItems.map((item, idx) => (
                        <li key={`${item.sourceDocId}-${idx}`}>
                          • {item.title}
                          {item.dueDate ? ` (due ${item.dueDate})` : ""}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            </div>
          ))
        )}
        {loading ? (
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            Thinking...
          </div>
        ) : null}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage(question);
        }}
        className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-3.5"
      >
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          required
          minLength={1}
          placeholder="Say hi, ask how something works, or ask about workspace docs & tasks..."
          className="w-full flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600 sm:min-w-64"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          Send
        </button>
        {error ? <p className="w-full text-xs text-red-700">{error}</p> : null}
      </form>
    </div>
  );
}
