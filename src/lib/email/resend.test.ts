import { afterEach, describe, expect, it, vi } from "vitest";
import { buildInviteEmailHtml, sendInvitationEmail } from "./resend";

describe("invite email helper", () => {
  const originalKey = process.env.RESEND_API_KEY;

  afterEach(() => {
    process.env.RESEND_API_KEY = originalKey;
    vi.restoreAllMocks();
  });

  it("escapes HTML fields inside the invitation email template", () => {
    const html = buildInviteEmailHtml({
      to: "user@example.com",
      orgName: "Acme <Org>",
      roleName: "ExCom & Lead",
      unitName: "CS Chapter",
      inviterName: "Alice",
      inviteUrl: "https://app.example.com/invite/abc",
      expiresAtIso: "2027-01-01T00:00:00.000Z",
    });

    expect(html).toContain("Acme &lt;Org&gt;");
    expect(html).toContain("ExCom &amp; Lead");
    expect(html).toContain("CS Chapter");
    expect(html).toContain("user@example.com");
    expect(html).not.toContain("<Org>");
  });

  it("returns pending_manual when RESEND_API_KEY is not configured", async () => {
    delete process.env.RESEND_API_KEY;
    const result = await sendInvitationEmail({
      to: "user@example.com",
      orgName: "Acme",
      roleName: "Member",
      inviteUrl: "https://app.example.com/invite/abc",
      expiresAtIso: "2027-01-01T00:00:00.000Z",
    });

    expect(result).toEqual({ status: "pending_manual" });
  });

  it("posts to Resend and returns sent on 2xx response", async () => {
    process.env.RESEND_API_KEY = "re_test_123";
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(JSON.stringify({ id: "mail_1" }), { status: 200 }));

    const result = await sendInvitationEmail({
      to: "user@example.com",
      orgName: "Acme",
      roleName: "Member",
      inviteUrl: "https://app.example.com/invite/abc",
      expiresAtIso: "2027-01-01T00:00:00.000Z",
    });

    expect(result).toEqual({ status: "sent" });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy.mock.calls[0]?.[0]).toBe("https://api.resend.com/emails");
  });

  it("returns failed with error context on non-2xx Resend response", async () => {
    process.env.RESEND_API_KEY = "re_test_123";
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("Invalid domain", { status: 403 })
    );

    const result = await sendInvitationEmail({
      to: "user@example.com",
      orgName: "Acme",
      roleName: "Member",
      inviteUrl: "https://app.example.com/invite/abc",
      expiresAtIso: "2027-01-01T00:00:00.000Z",
    });

    expect(result.status).toBe("failed");
    expect(result.error).toContain("403");
  });
});
