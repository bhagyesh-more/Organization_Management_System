import { describe, expect, it } from "vitest";
import {
  extractBearerToken,
  generatePublicApiToken,
  hashApiToken,
  isValidPublicResourceType,
} from "./tokens";

describe("publishing token helpers", () => {
  it("generates prefixed tokens whose hash matches hashApiToken", () => {
    const generated = generatePublicApiToken();
    expect(generated.rawToken.startsWith("oms_pub_")).toBe(true);
    expect(generated.tokenPrefix).toBe(generated.rawToken.slice(0, 14));
    expect(hashApiToken(generated.rawToken)).toBe(generated.tokenHash);
    expect(generated.tokenHash).toHaveLength(64);
  });

  it("extracts Bearer tokens strictly", () => {
    expect(extractBearerToken("Bearer oms_pub_abc123")).toBe("oms_pub_abc123");
    expect(extractBearerToken("bearer oms_pub_abc123")).toBe("oms_pub_abc123");
    expect(extractBearerToken("Basic abc")).toBeNull();
    expect(extractBearerToken(null)).toBeNull();
  });

  it("validates allowed public resource types", () => {
    expect(isValidPublicResourceType("announcement")).toBe(true);
    expect(isValidPublicResourceType("event")).toBe(true);
    expect(isValidPublicResourceType("achievement")).toBe(true);
    expect(isValidPublicResourceType("members")).toBe(false);
    expect(isValidPublicResourceType("tasks")).toBe(false);
  });
});
