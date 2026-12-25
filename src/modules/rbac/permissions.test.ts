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
    expect(hasPermission(adminCtx, "org-a", "task.assign", "unit-cs")).toBe(true);
    expect(hasPermission(adminCtx, "org-a", "doc.read_restricted", "unit-any")).toBe(true);
    expect(hasPermission(adminCtx, "org-b", "audit.read")).toBe(false);
  });

  it("allows chapter ExCom to assign tasks across chapters when task.assign is org-scoped", () => {
    const chapterExcomCtx: MembershipAuthContext = {
      orgId: "org-a",
      status: "active",
      grants: [
        {
          roleId: "role-excom",
          isAdmin: false,
          unitId: "chapter-cs",
          permissions: [
            { key: "task.assign", scope: "org" },
            { key: "task.review", scope: "unit" },
          ],
        },
      ],
    };
    expect(hasPermission(chapterExcomCtx, "org-a", "task.assign", "chapter-ras")).toBe(true);
    expect(hasPermission(chapterExcomCtx, "org-a", "task.review", "chapter-cs")).toBe(true);
    expect(hasPermission(chapterExcomCtx, "org-a", "task.review", "chapter-ras")).toBe(false);
  });

  it("supports dual-role Org Manager + ExCom member and denies task.assign to plain members", () => {
    const dualCtx: MembershipAuthContext = {
      orgId: "org-a",
      status: "active",
      grants: [
        { roleId: "role-manager", isAdmin: true, unitId: null, permissions: [] },
        {
          roleId: "role-excom",
          isAdmin: false,
          unitId: "chapter-cs",
          permissions: [{ key: "task.assign", scope: "org" }],
        },
      ],
    };
    const memberCtx: MembershipAuthContext = {
      orgId: "org-a",
      status: "active",
      grants: [
        {
          roleId: "role-member",
          isAdmin: false,
          unitId: "chapter-cs",
          permissions: [{ key: "task.update_own", scope: "org" }],
        },
      ],
    };
    expect(hasPermission(dualCtx, "org-a", "role.manage")).toBe(true);
    expect(hasPermission(dualCtx, "org-a", "task.assign", "chapter-wie")).toBe(true);
    expect(hasPermission(memberCtx, "org-a", "task.assign", "chapter-cs")).toBe(false);
  });
});
