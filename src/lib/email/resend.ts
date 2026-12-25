export interface SendInviteEmailInput {
  to: string;
  orgName: string;
  roleName: string;
  unitName?: string | null;
  inviterName?: string | null;
  inviteUrl: string;
  expiresAtIso: string;
}

export type InviteDeliveryStatus = "sent" | "pending_manual" | "failed";

export interface SendInviteEmailResult {
  status: InviteDeliveryStatus;
  error?: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildAppBaseUrl(fallbackOrigin?: string | null): string {
  const configured = (process.env.NEXT_PUBLIC_APP_URL ?? "").trim().replace(/\/+$/, "");
  if (configured) return configured;
  if (fallbackOrigin) return fallbackOrigin.replace(/\/+$/, "");
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return "http://localhost:3000";
}

export function buildInviteEmailHtml(input: SendInviteEmailInput): string {
  const orgName = escapeHtml(input.orgName);
  const roleName = escapeHtml(input.roleName);
  const scopeText = input.unitName
    ? `${escapeHtml(input.unitName)}`
    : "All chapters / Org-wide";
  const inviterLine = input.inviterName
    ? `<p style="margin:0 0 12px;color:#475569;font-size:14px;">Invited by <strong>${escapeHtml(input.inviterName)}</strong></p>`
    : "";
  const invitedEmail = escapeHtml(input.to);
  const expiryDate = escapeHtml(input.expiresAtIso.slice(0, 10));
  const safeUrl = escapeHtml(input.inviteUrl);

  return `<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:24px;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:540px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;padding:32px;">
    <tr>
      <td>
        <p style="margin:0 0 8px;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#1d4ed8;">Organization Management System</p>
        <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#0f172a;">You&apos;re invited to join ${orgName}</h1>
        ${inviterLine}
        <div style="margin:16px 0;padding:14px 16px;background:#f1f5f9;border-radius:10px;font-size:13px;color:#334155;">
          <p style="margin:0 0 6px;"><strong>Role:</strong> ${roleName}</p>
          <p style="margin:0 0 6px;"><strong>Scope:</strong> ${scopeText}</p>
          <p style="margin:0;"><strong>Account email:</strong> ${invitedEmail}</p>
        </div>
        <p style="margin:16px 0;font-size:14px;line-height:1.5;color:#475569;">
          Click below to accept your invitation. If you don&apos;t have an account yet, you&apos;ll be prompted to create one using <strong>${invitedEmail}</strong>.
        </p>
        <p style="margin:24px 0;">
          <a href="${safeUrl}" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:12px 22px;border-radius:8px;">Accept Invitation</a>
        </p>
        <p style="margin:16px 0 4px;font-size:12px;color:#64748b;">Or copy and paste this single-use link (expires ${expiryDate}):</p>
        <p style="margin:0;font-size:12px;word-break:break-all;color:#334155;">${safeUrl}</p>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendInvitationEmail(
  input: SendInviteEmailInput
): Promise<SendInviteEmailResult> {
  const apiKey = (process.env.RESEND_API_KEY ?? "").trim();
  const from = (process.env.EMAIL_FROM ?? "Organization Management System <onboarding@resend.dev>").trim();

  if (!apiKey) {
    return { status: "pending_manual" };
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [input.to],
        subject: `You're invited to join ${input.orgName}`,
        html: buildInviteEmailHtml(input),
        text: [
          `You're invited to join ${input.orgName} on Organization Management System.`,
          `Role: ${input.roleName}`,
          `Scope: ${input.unitName ?? "All chapters / Org-wide"}`,
          `Account email: ${input.to}`,
          `Accept your invitation (expires ${input.expiresAtIso.slice(0, 10)}): ${input.inviteUrl}`,
          `If you don't have an account yet, create one using ${input.to}.`,
        ].join("\n"),
      }),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => "");
      return {
        status: "failed",
        error: `Resend rejected email (${response.status}): ${errorText.slice(0, 180)}`,
      };
    }

    return { status: "sent" };
  } catch (err) {
    return {
      status: "failed",
      error: err instanceof Error ? err.message : "Network error sending invitation email.",
    };
  }
}
