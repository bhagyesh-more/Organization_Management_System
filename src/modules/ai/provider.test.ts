import { describe, expect, it } from "vitest";
import {
  ExtractiveRetrievalProvider,
  GeminiCitationProvider,
  getAiProvider,
} from "./provider";

describe("AI provider abstraction", () => {
  it("defaults to non-AI extractive provider when AI_PROVIDER=none or key missing", () => {
    expect(getAiProvider({}).name).toBe("none");
    expect(getAiProvider({ AI_PROVIDER: "gemini" }).name).toBe("none");
    expect(getAiProvider({ AI_PROVIDER: "none", AI_API_KEY: "abc" }).name).toBe("none");
  });

  it("selects Gemini provider when explicitly configured with an API key", () => {
    const provider = getAiProvider({ AI_PROVIDER: "gemini", AI_API_KEY: "test-key" });
    expect(provider).toBeInstanceOf(GeminiCitationProvider);
  });

  it("returns cited source list cleanly without paid AI", async () => {
    const provider = new ExtractiveRetrievalProvider();
    const res = await provider.answerFromSources("handover", [
      { id: "d1", title: "2026 Handover Guide", docType: "handover_note", visibility: "org_members" },
    ]);
    expect(res.mode).toBe("disabled_extractive");
    expect(res.answer).toContain("2026 Handover Guide");
    expect(res.sources).toHaveLength(1);
  });
});
