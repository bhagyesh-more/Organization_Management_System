export interface CitedSource {
  id: string;
  title: string;
  docType: string;
  visibility: string;
}

export interface AssistantAnswer {
  mode: "disabled_extractive" | "llm";
  provider: string;
  answer: string;
  sources: CitedSource[];
  note: string;
}

export interface AiProvider {
  readonly name: string;
  answerFromSources(question: string, sources: CitedSource[]): Promise<AssistantAnswer>;
}

/**
 * Default non-AI provider used when AI_PROVIDER=none or no API key is configured.
 * Core workflows and cited document retrieval stay useful without paid AI keys.
 */
export class ExtractiveRetrievalProvider implements AiProvider {
  readonly name = "none";

  async answerFromSources(
    question: string,
    sources: CitedSource[]
  ): Promise<AssistantAnswer> {
    if (sources.length === 0) {
      return {
        mode: "disabled_extractive",
        provider: this.name,
        answer: `No authorized organization documents matched "${question}".`,
        sources: [],
        note: "AI provider is disabled (AI_PROVIDER=none). Showing permission-filtered document matches only.",
      };
    }

    const bulletList = sources
      .map((src, i) => `${i + 1}. ${src.title} (${src.docType.replace("_", " ")})`)
      .join("\n");

    return {
      mode: "disabled_extractive",
      provider: this.name,
      answer: `Found ${sources.length} authorized source record(s) relevant to "${question}":\n${bulletList}\n\nOpen the linked records below to review exact decisions and notes.`,
      sources,
      note: "AI provider is disabled (AI_PROVIDER=none). No records were modified. Configure AI_PROVIDER=gemini & AI_API_KEY to enable synthesized answers.",
    };
  }
}

/**
 * Optional Gemini REST adapter (read-only synthesis strictly grounded in
 * already-RLS-filtered source titles; falls back cleanly on error).
 */
export class GeminiCitationProvider implements AiProvider {
  readonly name = "gemini";

  constructor(
    private readonly apiKey: string,
    private readonly model: string = "gemini-2.5-flash"
  ) {}

  async answerFromSources(
    question: string,
    sources: CitedSource[]
  ): Promise<AssistantAnswer> {
    if (sources.length === 0) {
      return new ExtractiveRetrievalProvider().answerFromSources(question, sources);
    }

    const sourceList = sources
      .map((s, i) => `[${i + 1}] ${s.title} (${s.docType})`)
      .join("\n");

    const prompt = [
      "You are a read-only organizational assistant.",
      "Answer concisely using ONLY the authorized source titles below. Cite sources like [1].",
      "Never claim to have created tasks, assigned people, or modified records.",
      `Sources:\n${sourceList}`,
      `Question: ${question}`,
    ].join("\n\n");

    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.model)}:generateContent?key=${encodeURIComponent(this.apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { maxOutputTokens: 400, temperature: 0.2 },
          }),
        }
      );

      if (!response.ok) {
        return new ExtractiveRetrievalProvider().answerFromSources(question, sources);
      }

      const data = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();

      if (!text) {
        return new ExtractiveRetrievalProvider().answerFromSources(question, sources);
      }

      return {
        mode: "llm",
        provider: this.name,
        answer: text,
        sources,
        note: "Synthesized by Gemini using RLS-filtered sources only. Human confirmation is required for any action.",
      };
    } catch {
      return new ExtractiveRetrievalProvider().answerFromSources(question, sources);
    }
  }
}

export function getAiProvider(
  env: Record<string, string | undefined> = process.env
): AiProvider {
  const provider = env.AI_PROVIDER?.toLowerCase();
  const key = env.AI_API_KEY?.trim();

  if (provider === "gemini" && key) {
    return new GeminiCitationProvider(key);
  }

  return new ExtractiveRetrievalProvider();
}
