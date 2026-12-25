import { cn } from "@/lib/utils";
import type { DeadlineHealth, TaskPriority } from "@/modules/tasks/lifecycle";

const PRIORITY_STYLES: Record<TaskPriority, { label: string; className: string }> = {
  critical: {
    label: "Critical",
    className: "border-rose-200 bg-rose-50 text-rose-800",
  },
  high: {
    label: "High",
    className: "border-amber-200 bg-amber-50 text-amber-800",
  },
  medium: {
    label: "Medium",
    className: "border-sky-200 bg-sky-50 text-sky-800",
  },
  low: {
    label: "Low",
    className: "border-slate-200 bg-slate-50 text-slate-700",
  },
};

const DEADLINE_STYLES: Record<DeadlineHealth, { label: string; className: string }> = {
  none: {
    label: "No deadline",
    className: "border-slate-200 bg-slate-50 text-slate-600",
  },
  upcoming: {
    label: "Upcoming",
    className: "border-slate-200 bg-white text-slate-700",
  },
  due_today: {
    label: "Due today",
    className: "border-amber-300 bg-amber-50 text-amber-900",
  },
  overdue: {
    label: "Overdue",
    className: "border-red-300 bg-red-50 text-red-800 font-semibold",
  },
  on_time: {
    label: "On time",
    className: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  delayed: {
    label: "Delayed",
    className: "border-orange-200 bg-orange-50 text-orange-800",
  },
};

export function TaskStatusBadge({
  label,
  colorHex,
  className,
}: {
  label: string;
  colorHex: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-medium text-slate-800",
        className
      )}
    >
      <span
        className="h-2 w-2 rounded-full"
        style={{ backgroundColor: colorHex }}
        aria-hidden="true"
      />
      {label}
    </span>
  );
}

export function PriorityBadge({
  priority,
  className,
}: {
  priority: TaskPriority;
  className?: string;
}) {
  const style = PRIORITY_STYLES[priority];
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
        style.className,
        className
      )}
    >
      {style.label}
    </span>
  );
}

export function DeadlineHealthBadge({
  health,
  className,
}: {
  health: DeadlineHealth;
  className?: string;
}) {
  const style = DEADLINE_STYLES[health];
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
        style.className,
        className
      )}
    >
      {style.label}
    </span>
  );
}
