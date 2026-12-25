import { computeDeadlineHealth, type LifecycleCategory } from "@/modules/tasks/lifecycle";

export interface UnitTaskRecord {
  id: string;
  unitId: string | null;
  lifecycle: LifecycleCategory;
  dueAt: string | null;
  completedAt: string | null;
}

export interface UnitWorkloadSummary {
  unitId: string | null;
  activeCount: number;
  blockedCount: number;
  overdueCount: number;
  underReviewCount: number;
  completedCount: number;
}

/**
 * Produces non-punitive operational visibility grouped by organizational unit
 * (team / committee / chapter) — intentionally avoids individual member rankings.
 */
export function summarizeWorkloadByUnit(
  tasks: UnitTaskRecord[],
  now: Date = new Date()
): UnitWorkloadSummary[] {
  const buckets = new Map<string, UnitWorkloadSummary>();

  for (const task of tasks) {
    const key = task.unitId ?? "__unassigned__";
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        unitId: task.unitId,
        activeCount: 0,
        blockedCount: 0,
        overdueCount: 0,
        underReviewCount: 0,
        completedCount: 0,
      };
      buckets.set(key, bucket);
    }

    if (task.lifecycle === "completed") {
      bucket.completedCount += 1;
      continue;
    }

    if (task.lifecycle === "cancelled") {
      continue;
    }

    bucket.activeCount += 1;
    if (task.lifecycle === "blocked") bucket.blockedCount += 1;
    if (task.lifecycle === "under_review") bucket.underReviewCount += 1;
    if (computeDeadlineHealth(task, now) === "overdue") bucket.overdueCount += 1;
  }

  return Array.from(buckets.values());
}
