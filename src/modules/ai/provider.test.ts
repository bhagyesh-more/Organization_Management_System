import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ExtractiveRetrievalProvider,
  GeminiCitationProvider,
  getAiProvider,
} from "./provider";

describe("AI provider adapter", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("defaults to ExtractiveRetrievalProvider when disabled or key missing", () => {
    expect(getAiProvider({ AI_PROVIDER: "none" }).name).toBe("none");
    expect(getAiProvider({ AI_PROVIDER: "gemini", AI_API_KEY: "" }).name).toBe("none");
  });

  it("selects GeminiCitationProvider when AI_PROVIDER=gemini and key is present", () => {
    expect(getAiProvider({ AI_PROVIDER: "gemini", AI_API_KEY: "test-key" }).name).toBe("gemini");
  });

  it("responds conversationally to greetings and workspace overview in basic mode", async () => {
    const provider = new ExtractiveRetrievalProvider();
    const greeting = await provider.answerFromSources("hi", [], {
      orgName: "MMIT IEEE",
      orgSlug: "mmit-ieee",
      terminology: { unitPlural: "Chapters", memberPlural: "Members", projectSingular: "Initiative" },
      stats: {
        activeMembers: 1,
        unitsCount: 0,
        unitNames: [],
        roleNames: ["Organization Manager"],
        totalTasks: 0,
        activeTasks: 0,
        overdueTasks: 0,
        blockedTasks: 0,
        projectsCount: 0,
        eventsCount: 0,
        docsCount: 0,
        pendingInvitesCount: 0,
      },
      userRoleLabel: "Organization Manager",
    });
    expect(greeting.answer).toContain("MMIT IEEE");
  });

  it("reports real Gemini error instead of claiming AI is disabled", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("API key invalid", { status: 403 })
    );
    const provider = new GeminiCitationProvider("bad-key");
    const result = await provider.answerFromSources("hi", []);
    expect(result.mode).toBe("llm_error");
    expect(result.answer).not.toContain("AI_PROVIDER=none");
    expect(result.answer).toContain("Gemini is enabled");
  });
});
