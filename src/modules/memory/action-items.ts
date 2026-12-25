export interface DraftActionItem {
  assigneeHint: string | null;
  title: string;
  dueDate: string | null;
  sourceLine: number;
  rawText: string;
}

const ACTION_LINE_REGEX =
  /^\s*(?:[-*]\s+)?(?:ACTION|TODO)\s*:\s*(?:@([a-zA-Z0-9._-]+)\s*[-–:]?\s*)?(.+?)(?:\s*\(\s*due\s*:\s*(\d{4}-\d{2}-\d{2})\s*\))?\s*$/i;

/**
 * Deterministic, AI-free parser that extracts candidate action items from
 * meeting minutes so humans can review and convert them into tasks.
 * Never silently creates or assigns tasks.
 */
export function parseDraftActionItems(markdown: string): DraftActionItem[] {
  const lines = markdown.split(/\r?\n/);
  const items: DraftActionItem[] = [];

  lines.forEach((line, index) => {
    const match = ACTION_LINE_REGEX.exec(line);
    if (!match) return;

    const assigneeHint = match[1]?.trim() || null;
    const title = match[2]?.trim() || "";
    const dueDate = match[3]?.trim() || null;

    if (!title) return;

    items.push({
      assigneeHint,
      title,
      dueDate,
      sourceLine: index + 1,
      rawText: line.trim(),
    });
  });

  return items;
}
