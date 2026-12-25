import { z } from "zod";

export const LIFECYCLE_CATEGORIES = [
  "backlog",
  "assigned",
  "accepted",
  "in_progress",
  "blocked",
  "under_review",
  "revision_required",
  "completed",
  "cancelled",
] as const;

export type LifecycleCategory = (typeof LIFECYCLE_CATEGORIES)[number];

export const TASK_PRIORITIES = ["critical", "high", "medium", "low"] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export const DEADLINE_HEALTH_VALUES = [
  "none",
  "upcoming",
  "due_today",
  "overdue",
  "on_time",
  "delayed",
] as const;

export type DeadlineHealth = (typeof DEADLINE_HEALTH_VALUES)[number];

export interface WorkflowStatusConfig {
  id: string;
  key: string;
  label: string;
  lifecycle: LifecycleCategory;
  colorHex: string;
  requiresReason: boolean;
  requiresEvidence: boolean;
  isTerminal: boolean;
}

export interface TaskScheduleSnapshot {
  lifecycle: LifecycleCategory;
  dueAt: Date | string | null;
  completedAt: Date | string | null;
}

function toUtcDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function parseDate(value: Date | string | null): Date | null {
  if (!value) return null;
  const parsed = value instanceof Date ? value : new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Computes deadline health independently from workflow status and priority.
 * A task can simultaneously be "In Progress", "High" priority, and "Overdue".
 */
export function computeDeadlineHealth(
  task: TaskScheduleSnapshot,
  now: Date = new Date()
): DeadlineHealth {
  const due = parseDate(task.dueAt);
  if (!due) return "none";

  const completed = parseDate(task.completedAt);
  if (task.lifecycle === "completed" || completed) {
    if (!completed) return "on_time";
    return completed.getTime() <= due.getTime() ? "on_time" : "delayed";
  }

  if (task.lifecycle === "cancelled") {
    return "none";
  }

  const dueKey = toUtcDateKey(due);
  const nowKey = toUtcDateKey(now);

  if (dueKey < nowKey) return "overdue";
  if (dueKey === nowKey) return "due_today";
  return "upcoming";
}

export const transitionInputSchema = z.object({
  toStatusId: z.string().min(1),
  reason: z.string().trim().optional(),
  evidenceUrl: z.string().trim().url().optional().or(z.literal("")),
  evidenceSummary: z.string().trim().optional(),
});

export type TransitionInput = z.infer<typeof transitionInputSchema>;

export interface TransitionValidationResult {
  allowed: boolean;
  errors: string[];
  nextCompletedAt: Date | null;
}

/**
 * Validates org-configured workflow status gates (reason / evidence)
 * without hardcoding organization-specific status names.
 */
export function validateStatusTransition(
  targetStatus: WorkflowStatusConfig,
  input: TransitionInput,
  now: Date = new Date()
): TransitionValidationResult {
  const errors: string[] = [];

  if (targetStatus.requiresReason && (!input.reason || input.reason.trim().length < 3)) {
    errors.push(`A brief reason is required to move a task to "${targetStatus.label}".`);
  }

  const hasEvidence =
    Boolean(input.evidenceUrl && input.evidenceUrl.trim().length > 0) ||
    Boolean(input.evidenceSummary && input.evidenceSummary.trim().length >= 3);

  if (targetStatus.requiresEvidence && !hasEvidence) {
    errors.push(
      `Completion evidence (link or summary) is required to move a task to "${targetStatus.label}".`
    );
  }

  const nextCompletedAt = targetStatus.lifecycle === "completed" ? now : null;

  return {
    allowed: errors.length === 0,
    errors,
    nextCompletedAt,
  };
}
