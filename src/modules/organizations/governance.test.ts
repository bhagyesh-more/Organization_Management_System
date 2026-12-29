import { describe, expect, it } from "vitest";
import {
  canCreateOrganization,
  canDeleteRole,
  canRemoveAdminAssignment,
  canRemoveMember,
  parseEmailList,
} from "./governance";

describe("parseEmailList", () => {
  it("parses, lowercases, and deduplicates multiple email separators", () => {
    const result = parseEmailList("Chair@College.edu, co@college.edu;\nchair@college.edu");
    expect(result.emails).toEqual(["chair@college.edu", "co@college.edu"]);
    expect(result.invalid).toEqual([]);
  });

  it("reports invalid email tokens separately", () => {
    const result = parseEmailList("valid@org.edu, not-an-email");
    expect(result.emails).toEqual(["valid@org.edu"]);
    expect(result.invalid).toEqual(["not-an-email"]);
  });
});

describe("canCreateOrganization", () => {
  it("stays open when allowlist is blank", () => {
    expect(canCreateOrganization("anyone@example.com", "")).toBe(true);
    expect(canCreateOrganization("anyone@example.com", "   ")).toBe(true);
  });

  it("restricts creation case-insensitively when allowlist is configured", () => {
    const allowlist = "head@example.com, deputy@example.com";
    expect(canCreateOrganization("HEAD@example.com", allowlist)).toBe(true);
    expect(canCreateOrganization("other@example.com", allowlist)).toBe(false);
    expect(canCreateOrganization(null, allowlist)).toBe(false);
  });
});

describe("canRemoveAdminAssignment", () => {
  it("blocks removing the last active Organization Manager", () => {
    expect(
      canRemoveAdminAssignment({ assignmentIsAdmin: true, totalActiveAdminAssignments: 1 }).allowed
    ).toBe(false);
  });

  it("allows removing one manager when multiple managers exist", () => {
    expect(
      canRemoveAdminAssignment({ assignmentIsAdmin: true, totalActiveAdminAssignments: 2 }).allowed
    ).toBe(true);
  });

  it("allows removing non-admin roles regardless of admin count", () => {
    expect(
      canRemoveAdminAssignment({ assignmentIsAdmin: false, totalActiveAdminAssignments: 1 }).allowed
    ).toBe(true);
  });
});

describe("canDeleteRole", () => {
  it("blocks system, admin, and in-use roles", () => {
    expect(
      canDeleteRole({ isSystem: true, isAdmin: false, assignmentCount: 0, totalAdminRoles: 1 })
        .allowed
    ).toBe(false);
    expect(
      canDeleteRole({ isSystem: false, isAdmin: true, assignmentCount: 0, totalAdminRoles: 1 })
        .allowed
    ).toBe(false);
    expect(
      canDeleteRole({ isSystem: false, isAdmin: false, assignmentCount: 3, totalAdminRoles: 1 })
        .allowed
    ).toBe(false);
  });

  it("allows deleting unused custom non-admin roles", () => {
    expect(
      canDeleteRole({ isSystem: false, isAdmin: false, assignmentCount: 0, totalAdminRoles: 1 })
        .allowed
    ).toBe(true);
  });
});

describe("canRemoveMember", () => {
  it("blocks removing yourself", () => {
    expect(
      canRemoveMember({ isSelf: true, targetIsActiveAdmin: false, totalActiveAdminMembers: 2 })
        .allowed
    ).toBe(false);
  });

  it("blocks removing the last active Organization Manager", () => {
    expect(
      canRemoveMember({ isSelf: false, targetIsActiveAdmin: true, totalActiveAdminMembers: 1 })
        .allowed
    ).toBe(false);
  });

  it("allows removing a co-manager when another active manager remains", () => {
    expect(
      canRemoveMember({ isSelf: false, targetIsActiveAdmin: true, totalActiveAdminMembers: 2 })
        .allowed
    ).toBe(true);
  });

  it("allows removing regular members", () => {
    expect(
      canRemoveMember({ isSelf: false, targetIsActiveAdmin: false, totalActiveAdminMembers: 1 })
        .allowed
    ).toBe(true);
  });
});
