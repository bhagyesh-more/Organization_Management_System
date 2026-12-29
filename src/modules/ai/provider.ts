export interface CitedSource {
  id: string;
  title: string;
  docType: string;
  visibility: string;
  excerpt?: string;
}

export interface WorkspaceAssistantContext {
  orgName: string;
  orgSlug: string;
  terminology: {
    unitPlural: string;
    memberPlural: string;
    projectSingular: string;
  };
  stats: {
    activeMembers: number;
    unitsCount: number;
    unitNames: string[];
    roleNames: string[];
    totalTasks: number;
    activeTasks: number;
    overdueTasks: number;
    blockedTasks: number;
    projectsCount: number;
    eventsCount: number;
    docsCount: number;
    pendingInvitesCount: number;
  };
  userRoleLabel: string;
}

export interface AssistantMessageTurn {
  role: "user" | "assistant";
  content: string;
}

export interface AssistantAnswer {
  mode: "disabled_extractive" | "llm" | "llm_error";
  provider: string;
  answer: string;
  sources: CitedSource[];
  note: string;
}

export interface AiProvider {
  readonly name: string;
  answerFromSources(
    question: string,
    sources: CitedSource[],
    context?: WorkspaceAssistantContext,
    history?: AssistantMessageTurn[]
  ): Promise<AssistantAnswer>;
}

const OMS_HELP_GUIDE = [
  "Platform quick guide:",
  "- Create chapters/committees/teams: open Units/Committees page and pick unit type + optional parent group.",
  "- Add roles & edit permissions: Settings -> Configured Roles (apply a preset or add a custom role), then Edit Role Permissions (Off / Unit / Org).",
  "- Invite members: Members -> Invite a member (sends email via SMTP/Resend with backup link; recipient must sign in/up using exact invited email).",
  "- Assign tasks: Tasks -> create task (can select assignee inline or open task detail -> Assigned Members -> Assign).",
  "- Manage branding & dark mode: Settings -> Organization Logo & Brand; theme toggle in header/sidebar footer.",
  "- Print to PDF: Reports -> Print / Save as PDF or Contributions -> Print Passport.",
].join("\n");

/**
 * Default non-AI provider used ONLY when AI_PROVIDER=none or no API key is configured.
 * Handles greetings, platform questions, workspace overview, and document matches cleanly.
 */
export class ExtractiveRetrievalProvider implements AiProvider {
  readonly name = "none";

  async answerFromSources(
    question: string,
    sources: CitedSource[],
    context?: WorkspaceAssistantContext
  ): Promise<AssistantAnswer> {
    const q = question.trim().toLowerCase();

    if (/^(hi|hello|hey|good\s+(morning|afternoon|evening)|namaste)\b/.test(q)) {
      const orgLabel = context?.orgName ?? "your workspace";
      return {
        mode: "disabled_extractive",
        provider: this.name,
        answer: `Hello! I'm your assistant for ${orgLabel}. You can ask me about your workspace summary, how to invite members or assign tasks, or search authorized documents in Memory.`,
        sources,
        note: "Running in basic mode (AI_PROVIDER=none). Add AI_PROVIDER=gemini and AI_API_KEY for full conversational AI.",
      };
    }

    if (sources.length === 0) {
      if (context && /(overview|summary|status|how many|stats|count|tasks|members|chapters|units|roles)/.test(q)) {
        const s = context.stats;
        return {
          mode: "disabled_extractive",
          provider: this.name,
          answer: `${context.orgName} snapshot:\n• Active ${context.terminology.memberPlural.toLowerCase()}: ${s.activeMembers}\n• ${context.terminology.unitPlural}: ${s.unitsCount}${s.unitNames.length ? ` (${s.unitNames.slice(0, 6).join(", ")})` : ""}\n• Tasks: ${s.activeTasks} active (${s.overdueTasks} overdue, ${s.blockedTasks} blocked) out of ${s.totalTasks} total\n• Roles: ${s.roleNames.join(", ") || "Organization Manager"}\n• ${context.terminology.projectSingular}s: ${s.projectsCount} · Events: ${s.eventsCount} · Memory docs: ${s.docsCount}`,
          sources: [],
          note: "Running in basic mode (AI_PROVIDER=none). Enable Gemini for richer conversational answers.",
        };
      }

      return {
        mode: "disabled_extractive",
        provider: this.name,
        answer: `No authorized organization documents matched "${question}".`,
        sources: [],
        note: "AI provider is disabled (AI_PROVIDER=none). Showing permission-filtered matches only.",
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
      note: "AI provider is disabled (AI_PROVIDER=none). No records were modified.",
    };
  }
}

/**
 * Gemini REST adapter supporting natural conversation, live workspace context,
 * platform how-to help, and RLS-filtered Memory document excerpts.
 * Read-only: never claims to create, delete, or assign records.
 */
const DEFAULT_GEMINI_MODELS = [
  "gemini-3.5-flash",
  "gemini-flash-latest",
  "gemini-3.1-flash-lite-preview",
] as const;

export class GeminiCitationProvider implements AiProvider {
  readonly name = "gemini";

  constructor(
    private readonly apiKey: string,
    private readonly model: string = DEFAULT_GEMINI_MODELS[0]
  ) {}

  async answerFromSources(
    question: string,
    sources: CitedSource[],
    context?: WorkspaceAssistantContext,
    history: AssistantMessageTurn[] = []
  ): Promise<AssistantAnswer> {
    const contextBlock = context
      ? [
          `Workspace: ${context.orgName} (/${context.orgSlug})`,
          `User role context: ${context.userRoleLabel}`,
          `Terminology: units="${context.terminology.unitPlural}", members="${context.terminology.memberPlural}", projects="${context.terminology.projectSingular}"`,
          `Live counts: ${context.stats.activeMembers} active members, ${context.stats.unitsCount} units (${context.stats.unitNames.slice(0, 10).join(", ") || "none yet"}), ${context.stats.activeTasks} active tasks (${context.stats.overdueTasks} overdue, ${context.stats.blockedTasks} blocked, ${context.stats.totalTasks} total), ${context.stats.projectsCount} projects, ${context.stats.eventsCount} events, ${context.stats.docsCount} Memory docs, ${context.stats.pendingInvitesCount} pending invites.`,
          `Roles configured: ${context.stats.roleNames.join(", ") || "Organization Manager"}`,
        ].join("\n")
      : "No workspace stats available.";

    const sourceBlock =
      sources.length > 0
        ? sources
            .map((s, i) => {
              const snippet = s.excerpt ? `\nExcerpt: ${s.excerpt.slice(0, 600)}` : "";
              return `[${i + 1}] ${s.title} (${s.docType})${snippet}`;
            })
            .join("\n\n")
        : "No Memory documents matched this message.";

    const systemInstruction = [
      "You are the built-in AI assistant for Organization Management System.",
      "Be friendly, concise, helpful, and natural — respond appropriately to greetings, general questions, platform how-to questions, workspace overview queries, and document questions.",
      "When answering about specific internal policies, decisions, or notes, rely strictly on the Authorized Memory Sources below and cite them like [1]. If no document matches a policy question, clearly say so instead of guessing.",
      "You are strictly read-only: NEVER claim you created, edited, deleted, emailed, or assigned anything. Guide the user to the right page instead.",
      "Never rank or shame individual members.",
      "",
      OMS_HELP_GUIDE,
      "",
      `=== Live Workspace Context ===\n${contextBlock}`,
      "",
      `=== Authorized Memory Sources (RLS-filtered) ===\n${sourceBlock}`,
    ].join("\n");

    const trimmedHistory = history.slice(-6).map((turn) => ({
      role: turn.role === "assistant" ? "model" : "user",
      parts: [{ text: turn.content.slice(0, 1200) }],
    }));

    const contents = [...trimmedHistory, { role: "user", parts: [{ text: question }] }];

    const candidateModels = Array.from(
      new Set([this.model, ...DEFAULT_GEMINI_MODELS].map((m) => m.trim()).filter(Boolean))
    );

    try {
      let lastStatus = 0;
      let lastErrBody = "";
      let activeModel = candidateModels[0] ?? DEFAULT_GEMINI_MODELS[0];
      let data: {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      } | null = null;

      for (const modelId of candidateModels) {
        activeModel = modelId;
        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelId)}:generateContent`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": this.apiKey,
            },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemInstruction }] },
              contents,
              generationConfig: { maxOutputTokens: 600, temperature: 0.35 },
            }),
          }
        );

        if (response.ok) {
          data = (await response.json()) as {
            candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
          };
          break;
        }

        lastStatus = response.status;
        lastErrBody = await response.text().catch(() => "");

        // Only try the next fallback model when this model ID is unavailable / retired (404).
        if (response.status !== 404) {
          break;
        }
      }

      if (!data) {
        const reason =
          lastStatus === 400 || lastStatus === 403
            ? "Check AI_API_KEY permissions and validity in Vercel."
            : lastStatus === 404
              ? `No supported Gemini model was available (tried: ${candidateModels.join(", ")}). Set AI_MODEL in Vercel to an active model ID.`
              : lastStatus === 429
                ? "Rate limit reached — please try again shortly."
                : `HTTP ${lastStatus}`;
        return {
          mode: "llm_error",
          provider: this.name,
          answer: `Gemini is enabled, but the request could not be completed (${reason}).`,
          sources,
          note: `Gemini API returned ${lastStatus} for ${activeModel}${lastErrBody ? ` (${lastErrBody.slice(0, 120).replace(/\s+/g, " ")})` : ""}.`,
        };
      }

      const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();

      if (!text) {
        return {
          mode: "llm_error",
          provider: this.name,
          answer: "Gemini returned an empty response. Please rephrase and try again.",
          sources,
          note: "Gemini is active, no empty fallback applied.",
        };
      }

      return {
        mode: "llm",
        provider: this.name,
        answer: text,
        sources,
        note:
          sources.length > 0
            ? `Answered by Gemini (${activeModel}) using live workspace stats and RLS-filtered Memory excerpts. Read-only.`
            : `Answered by Gemini (${activeModel}) using live workspace stats and platform knowledge. Read-only.`,
      };
    } catch (err) {
      return {
        mode: "llm_error",
        provider: this.name,
        answer: "Gemini is enabled, but a network error interrupted the request. Please try again.",
        sources,
        note: err instanceof Error ? err.message : "Unknown network error.",
      };
    }
  }
}

export function getAiProvider(
  env: Record<string, string | undefined> = process.env
): AiProvider {
  const provider = env.AI_PROVIDER?.trim().toLowerCase();
  const key = env.AI_API_KEY?.trim();
  const model = env.AI_MODEL?.trim() || DEFAULT_GEMINI_MODELS[0];

  if (provider === "gemini" && key) {
    return new GeminiCitationProvider(key, model);
  }

  return new ExtractiveRetrievalProvider();
}
