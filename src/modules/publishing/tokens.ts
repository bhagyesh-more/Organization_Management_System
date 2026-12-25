import crypto from "crypto";

export const PUBLIC_RESOURCE_TYPES = ["announcement", "event", "achievement"] as const;
export type PublicResourceType = (typeof PUBLIC_RESOURCE_TYPES)[number];

export function hashApiToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export function generatePublicApiToken(): {
  rawToken: string;
  tokenPrefix: string;
  tokenHash: string;
} {
  const secret = crypto.randomBytes(24).toString("base64url");
  const rawToken = `oms_pub_${secret}`;
  return {
    rawToken,
    tokenPrefix: rawToken.slice(0, 14),
    tokenHash: hashApiToken(rawToken),
  };
}

export function extractBearerToken(headerValue: string | null): string | null {
  if (!headerValue) return null;
  const match = /^Bearer\s+(\S+)$/i.exec(headerValue.trim());
  return match?.[1] ?? null;
}

export function isValidPublicResourceType(value: string): value is PublicResourceType {
  return (PUBLIC_RESOURCE_TYPES as readonly string[]).includes(value);
}
