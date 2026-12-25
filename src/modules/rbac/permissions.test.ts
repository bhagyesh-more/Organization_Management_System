import { describe, expect, it } from "vitest";
import { hasPermission, type MembershipAuthContext } from "./permissions";

describe("hasPermission", () => {
  const unitLeadCtx: MembershipAuthContext = {
    orgId: "org-a",
    status: "active",
    grants: [
      {
        roleId: "role-lead",
        isAdmin: false,
        unitId: "unit-tech",
        permissions: [
          { key: "task.assign", scope: "unit" },
          { key: "contribution.verify", scope: "unit" },
          { key: "doc.read", scope: "org" },
        ],
      },
    ],
  };

  it("denies access across tenant boundaries", () => {
    expect(hasPermission(unitLeadCtx, "org-b", "doc.read")).toBe(false);
  });

  it("denies access for alumni and suspended memberships", () => {
    expect(
      hasPermission({ ...unitLeadCtx, status: "alumni" }, "org-a", "doc.read")
    ).toBe(false);
    expect(
      hasPermission({ ...unitLeadCtx, status: "suspended" }, "org-a", "task.assign", "unit-tech")
    ).toBe(false);
  });

  it("enforces unit-scoped permissions strictly to assigned unit", () => {
    expect(hasPermission(unitLeadCtx, "org-a", "task.assign", "unit-tech")).toBe(true);
    expect(hasPermission(unitLeadCtx, "org-a", "task.assign", "unit-media")).toBe(false);
    expect(hasPermission(unitLeadCtx, "org-a", "task.assign", null)).toBe(false);
  });

  it("grants org-scoped permissions regardless of unit", () => {
    expect(hasPermission(unitLeadCtx, "org-a", "doc.read", "unit-media")).toBe(true);
  });

  it("allows org admin across all permissions and units", () => {
    const adminCtx: MembershipAuthContext = {
      orgId: "org-a",
      status: "active",
      grants: [{ roleId: "role-admin", isAdmin: true, unitId: null, permissions: [] }],
    };
    expect(hasPermission(adminCtx, "org-a", "audit.read")).toBe(true);
    expect(hasPermission(adminCtx, "org-a", "doc.read_restricted", "unit-any")).toBe(true);
    expect(hasPermission(adminCtx, "org-b", "audit.read")).toBe(false);
  });
});
