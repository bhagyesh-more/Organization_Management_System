import { afterEach, describe, expect, it, vi } from "vitest";
import nodemailer from "nodemailer";
import { buildInviteEmailHtml, sendInvitationEmail } from "./resend";

describe("invite email helper", () => {
  const savedEnv = {
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    SMTP_USER: process.env.SMTP_USER,
    SMTP_PASS: process.env.SMTP_PASS,
    SMTP_HOST: process.env.SMTP_HOST,
    SMTP_PORT: process.env.SMTP_PORT,
    EMAIL_FROM: process.env.EMAIL_FROM,
    EMAIL_PROVIDER: process.env.EMAIL_PROVIDER,
  };

  afterEach(() => {
    for (const [key, value] of Object.entries(savedEnv)) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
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

  it("returns pending_manual when no provider is configured", async () => {
    delete process.env.RESEND_API_KEY;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;
    const result = await sendInvitationEmail({
      to: "user@example.com",
      orgName: "Acme",
      roleName: "Member",
      inviteUrl: "https://app.example.com/invite/abc",
      expiresAtIso: "2027-01-01T00:00:00.000Z",
    });

    expect(result).toEqual({ status: "pending_manual" });
  });

  it("prefers SMTP when configured and overrides resend.dev From header for Gmail", async () => {
    process.env.SMTP_USER = "branch@gmail.com";
    process.env.SMTP_PASS = "abcd efgh ijkl mnop";
    process.env.SMTP_HOST = "smtp.gmail.com";
    process.env.EMAIL_FROM = "Organization Management System <onboarding@resend.dev>";
    process.env.RESEND_API_KEY = "re_should_not_be_used";

    const sendMail = vi.fn().mockResolvedValue({ messageId: "smtp_1" });
    const createTransportSpy = vi
      .spyOn(nodemailer, "createTransport")
      .mockReturnValue({ sendMail } as unknown as ReturnType<typeof nodemailer.createTransport>);

    const result = await sendInvitationEmail({
      to: "member@mmit.edu.in",
      orgName: "MMIT IEEE",
      roleName: "Member",
      inviteUrl: "https://app.example.com/invite/abc",
      expiresAtIso: "2027-01-01T00:00:00.000Z",
    });

    expect(result).toEqual({ status: "sent", provider: "smtp" });
    expect(createTransportSpy).toHaveBeenCalledTimes(1);
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        from: "Organization Management System <branch@gmail.com>",
        to: "member@mmit.edu.in",
      })
    );
  });

  it("posts to Resend when SMTP is unset and returns sent on 2xx", async () => {
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;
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

    expect(result).toEqual({ status: "sent", provider: "resend" });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy.mock.calls[0]?.[0]).toBe("https://api.resend.com/emails");
  });

  it("returns failed with error context on non-2xx Resend response", async () => {
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;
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
    expect(result.provider).toBe("resend");
    expect(result.error).toContain("403");
  });
});
