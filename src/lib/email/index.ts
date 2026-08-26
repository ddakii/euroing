import { env } from "@/lib/env";

export type EmailMessage = {
  to: string;
  subject: string;
  html: string;
};

export async function sendEmail(message: EmailMessage) {
  if (env.EMAIL_PROVIDER === "console" || !env.EMAIL_API_KEY) {
    console.info("[email:console]", {
      from: env.EMAIL_FROM,
      to: message.to,
      subject: message.subject,
    });
    return { id: `console-${Date.now()}` };
  }

  // Provider abstraction: add Resend / SendGrid / Postmark here.
  console.info("[email] Provideri nuk është konfiguruar ende. Mesazhi u regjistrua.", message.subject);
  return { id: `queued-${Date.now()}` };
}

export function emailLayout(title: string, body: string) {
  return `<!doctype html>
<html>
  <body style="margin:0;background:#f4f5f7;font-family:Arial,sans-serif;color:#111827;">
    <table width="100%" cellpadding="0" cellspacing="0" style="padding:24px 0;">
      <tr>
        <td align="center">
          <table width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border:1px solid #e5e7eb;border-radius:8px;padding:28px;">
            <tr><td style="font-size:13px;letter-spacing:.12em;color:#1a8192;font-weight:700;">EUROING</td></tr>
            <tr><td style="padding-top:16px;font-size:20px;font-weight:700;">${title}</td></tr>
            <tr><td style="padding-top:12px;font-size:14px;line-height:1.6;color:#374151;">${body}</td></tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}
