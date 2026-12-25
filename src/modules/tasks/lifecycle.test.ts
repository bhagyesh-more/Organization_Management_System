import { describe, expect, it } from "vitest";
import {
  computeDeadlineHealth,
  validateStatusTransition,
  type WorkflowStatusConfig,
} from "./lifecycle";

describe("computeDeadlineHealth", () => {
  const now = new Date("2026-12-25T10:00:00.000Z");

  it("returns none when no due date is set", () => {
    expect(
      computeDeadlineHealth({ lifecycle: "in_progress", dueAt: null, completedAt: null }, now)
    ).toBe("none");
  });

  it("keeps overdue independent from active workflow status", () => {
    expect(
      computeDeadlineHealth(
        {
          lifecycle: "in_progress",
          dueAt: "2026-12-20T18:00:00.000Z",
          completedAt: null,
        },
        now
      )
    ).toBe("overdue");
  });

  it("returns due_today when UTC calendar date matches", () => {
    expect(
      computeDeadlineHealth(
        {
          lifecycle: "assigned",
          dueAt: "2026-12-25T23:59:00.000Z",
          completedAt: null,
        },
        now
      )
    ).toBe("due_today");
  });

  it("returns upcoming for future deadlines", () => {
    expect(
      computeDeadlineHealth(
        {
          lifecycle: "under_review",
          dueAt: "2026-12-28T12:00:00.000Z",
          completedAt: null,
        },
        now
      )
    ).toBe("upcoming");
  });

  it("distinguishes on_time vs delayed completion", () => {
    expect(
      computeDeadlineHealth(
        {
          lifecycle: "completed",
          dueAt: "2026-12-25T18:00:00.000Z",
          completedAt: "2026-12-25T17:00:00.000Z",
        },
        now
      )
    ).toBe("on_time");

    expect(
      computeDeadlineHealth(
        {
          lifecycle: "completed",
          dueAt: "2026-12-20T18:00:00.000Z",
          completedAt: "2026-12-21T09:00:00.000Z",
        },
        now
      )
    ).toBe("delayed");
  });

  it("returns none for cancelled tasks", () => {
    expect(
      computeDeadlineHealth(
        {
          lifecycle: "cancelled",
          dueAt: "2026-12-01T00:00:00.000Z",
          completedAt: null,
        },
        now
      )
    ).toBe("none");
  });
});

describe("validateStatusTransition", () => {
  const reviewStatus: WorkflowStatusConfig = {
    id: "st-review",
    key: "under_review",
    label: "Under Review",
    lifecycle: "under_review",
    colorHex: "#2563eb",
    requiresReason: false,
    requiresEvidence: true,
    isTerminal: false,
  };

  const revisionStatus: WorkflowStatusConfig = {
    id: "st-rev",
    key: "revision_required",
    label: "Revision Required",
    lifecycle: "revision_required",
    colorHex: "#d97706",
    requiresReason: true,
    requiresEvidence: false,
    isTerminal: false,
  };

  it("rejects transition when required evidence is missing", () => {
    const result = validateStatusTransition(reviewStatus, { toStatusId: "st-review" });
    expect(result.allowed).toBe(false);
    expect(result.errors[0]).toContain("evidence");
  });

  it("allows transition with either evidence URL or summary", () => {
    expect(
      validateStatusTransition(reviewStatus, {
        toStatusId: "st-review",
        evidenceUrl: "https://example.org/report.pdf",
      }).allowed
    ).toBe(true);

    expect(
      validateStatusTransition(reviewStatus, {
        toStatusId: "st-review",
        evidenceSummary: "Uploaded final deck to shared folder",
      }).allowed
    ).toBe(true);
  });

  it("requires a reason for statuses flagged requiresReason", () => {
    const failed = validateStatusTransition(revisionStatus, {
      toStatusId: "st-rev",
      reason: "no",
    });
    expect(failed.allowed).toBe(false);

    const passed = validateStatusTransition(revisionStatus, {
      toStatusId: "st-rev",
      reason: "Missing budget breakdown table",
    });
    expect(passed.allowed).toBe(true);
  });
});
