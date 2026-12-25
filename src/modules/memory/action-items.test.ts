import { describe, expect, it } from "vitest";
import { parseDraftActionItems } from "./action-items";

describe("parseDraftActionItems", () => {
  it("extracts structured ACTION and TODO lines with optional assignee and due date", () => {
    const minutes = [
      "# Monthly Coordination Meeting",
      "- ACTION: @ananya - Finalize event checklist (due: 2026-12-30)",
      "TODO: Share room booking confirmation",
      "* action: @rohan: Publish approved summary (due: 2027-01-05)",
      "Regular note mentioning action later in sentence",
    ].join("\n");

    expect(parseDraftActionItems(minutes)).toEqual([
      {
        assigneeHint: "ananya",
        title: "Finalize event checklist",
        dueDate: "2026-12-30",
        sourceLine: 2,
        rawText: "- ACTION: @ananya - Finalize event checklist (due: 2026-12-30)",
      },
      {
        assigneeHint: null,
        title: "Share room booking confirmation",
        dueDate: null,
        sourceLine: 3,
        rawText: "TODO: Share room booking confirmation",
      },
      {
        assigneeHint: "rohan",
        title: "Publish approved summary",
        dueDate: "2027-01-05",
        sourceLine: 4,
        rawText: "* action: @rohan: Publish approved summary (due: 2027-01-05)",
      },
    ]);
  });
});
