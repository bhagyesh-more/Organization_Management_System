import { describe, expect, it } from "vitest";
import { summarizeWorkloadByUnit } from "./workload";

describe("summarizeWorkloadByUnit", () => {
  const now = new Date("2026-12-25T12:00:00.000Z");

  it("groups active, blocked, overdue, review, and completed counts per unit", () => {
    const summaries = summarizeWorkloadByUnit(
      [
        {
          id: "t1",
          unitId: "u-ops",
          lifecycle: "in_progress",
          dueAt: "2026-12-20T00:00:00.000Z",
          completedAt: null,
        },
        {
          id: "t2",
          unitId: "u-ops",
          lifecycle: "blocked",
          dueAt: "2026-12-30T00:00:00.000Z",
          completedAt: null,
        },
        {
          id: "t3",
          unitId: "u-ops",
          lifecycle: "completed",
          dueAt: "2026-12-22T00:00:00.000Z",
          completedAt: "2026-12-21T00:00:00.000Z",
        },
        {
          id: "t4",
          unitId: null,
          lifecycle: "under_review",
          dueAt: null,
          completedAt: null,
        },
        {
          id: "t5",
          unitId: "u-ops",
          lifecycle: "cancelled",
          dueAt: "2026-12-10T00:00:00.000Z",
          completedAt: null,
        },
      ],
      now
    );

    expect(summaries).toEqual([
      {
        unitId: "u-ops",
        activeCount: 2,
        blockedCount: 1,
        overdueCount: 1,
        underReviewCount: 0,
        completedCount: 1,
      },
      {
        unitId: null,
        activeCount: 1,
        blockedCount: 0,
        overdueCount: 0,
        underReviewCount: 1,
        completedCount: 0,
      },
    ]);
  });
});
