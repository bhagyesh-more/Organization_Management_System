import { describe, expect, it } from "vitest";
import { ORG_TEMPLATE_PACKS, getTemplatePack } from "./packs";

describe("ORG_TEMPLATE_PACKS", () => {
  it("provides distinct non-hardcoded presets with default and terminal statuses", () => {
    for (const pack of ORG_TEMPLATE_PACKS) {
      expect(pack.statuses.filter((s) => s.isDefault)).toHaveLength(1);
      expect(pack.statuses.some((s) => s.isTerminal)).toBe(true);
      expect(pack.roles.some((r) => r.isAdmin)).toBe(true);
    }
  });

  it("maps different organization vocabularies onto the same internal lifecycle", () => {
    const student = getTemplatePack("student_branch");
    const ngo = getTemplatePack("ngo_field_team");

    expect(student?.terminology.unitSingular).toBe("Committee");
    expect(ngo?.terminology.unitSingular).toBe("Chapter");

    expect(ngo?.statuses.find((s) => s.key === "field_work")?.lifecycle).toBe("in_progress");
    expect(student?.statuses.find((s) => s.key === "in_progress")?.lifecycle).toBe("in_progress");
  });

  it("seeds every organization with only the Organization Manager role initially", () => {
    for (const pack of ORG_TEMPLATE_PACKS) {
      expect(pack.roles).toHaveLength(1);
      expect(pack.roles[0]?.key).toBe("org_manager");
      expect(pack.roles[0]?.name).toBe("Organization Manager");
      expect(pack.roles[0]?.isAdmin).toBe(true);
    }
  });
});
