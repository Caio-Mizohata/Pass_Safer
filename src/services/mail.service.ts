import nodemailer from "nodemailer";
import type { Transporter } from "nodemailer";
import { ENV } from "../config/env.ts";

let cachedTransporter: Transporter | null = null;

function getTransporter(): Transporter {
    if (!cachedTransporter) {
        cachedTransporter = nodemailer.createTransport({
            host: ENV.SMTP_HOST,
            port: ENV.SMTP_PORT,
            secure: ENV.SMTP_PORT === 465,
            requireTLS: ENV.SMTP_PORT !== 465,
            auth: {
                user: ENV.SMTP_USER,
                pass: ENV.SMTP_PASS,
            },
        });
    }
    return cachedTransporter;
}

export function buildPasswordResetEmail(code: string, frontendUrl = "", recipientEmail = "") {
    const cleanUrl = frontendUrl.trim().replace(/\/+$/, "");
    const resetLink = cleanUrl
        ? `${cleanUrl}/reset-password${recipientEmail ? `?email=${encodeURIComponent(recipientEmail)}` : ""}`
        : "";

    const subject = "PassSafer — Código de redefinição de senha";

    const textLines = [
        "PassSafer — Redefinição de senha",
        "",
        "Recebemos uma solicitação para redefinir a senha da sua conta.",
        "",
        "Seu código de 6 dígitos (válido por 15 minutos):",
        code,
        ...(resetLink ? ["", "Acesse a tela de redefinição:", resetLink] : []),
        "",
        "Se você não solicitou esta alteração, ignore este e-mail.",
    ];

    const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${subject}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #0d0d0d; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #f2f2f2;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #0d0d0d; padding: 40px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 460px;">
          <tr>
            <td align="center" style="padding-bottom: 20px;">
              <div style="font-size: 22px; font-weight: 700; letter-spacing: -0.02em; color: #f2f2f2;">
                Pass<span style="color: #10b981;">Safer</span>
              </div>
            </td>
          </tr>
          <tr>
            <td style="background-color: #141414; border: 1px solid #2b2b2b; border-radius: 10px; padding: 28px 24px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="font-size: 18px; font-weight: 600; color: #f2f2f2; padding-bottom: 8px;">
                    Redefinir senha
                  </td>
                </tr>
                <tr>
                  <td style="font-size: 14px; line-height: 1.6; color: #999999; padding-bottom: 20px;">
                    Use o código abaixo no PassSafer para cadastrar uma nova senha. Ele expira em <strong style="color: #f2f2f2;">15 minutos</strong> e pode ser usado apenas uma vez.
                  </td>
                </tr>
                <tr>
                  <td style="padding-bottom: 10px;">
                    <div style="background-color: #242424; border: 1px solid #2b2b2b; border-radius: 8px; padding: 18px 16px; font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 32px; font-weight: 700; letter-spacing: 0.35em; padding-left: 24px; line-height: 1.2; color: #f2f2f2; text-align: center; user-select: all; -webkit-user-select: all;">
                      ${code}
                    </div>
                  </td>
                </tr>
                <tr>
                  <td align="center" style="font-size: 12px; color: #999999; padding-bottom: 20px;">
                    Clique no código acima para selecionar e copiar.
                  </td>
                </tr>
                <tr>
                  <td style="font-size: 12px; line-height: 1.5; color: #999999; border-top: 1px solid #2b2b2b; padding-top: 16px;">
                    Se você não solicitou a redefinição de senha, ignore este e-mail.
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

    return {
        subject,
        text: textLines.join("\n"),
        html,
    };
}

export async function sendPasswordResetEmail(to: string, code: string): Promise<void> {
    if (!ENV.SMTP_HOST || !ENV.SMTP_USER || !ENV.SMTP_PASS) {
        if (ENV.NODE_ENV === "production") {
            throw new Error("Serviço de e-mail SMTP não configurado em produção");
        }
        console.info(`[DEV] Código de redefinição de senha para ${to}: ${code}`);
        return;
    }

    const { subject, text, html } = buildPasswordResetEmail(code, ENV.FRONTEND_URL, to);
    await getTransporter().sendMail({
        from: ENV.SMTP_FROM || ENV.SMTP_USER,
        to,
        subject,
        text,
        html,
    });
}
