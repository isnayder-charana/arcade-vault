import type { ContactInput } from "@/lib/contact";

export interface ContactEmail {
  subject: string;
  html: string;
  text: string;
}

const HTML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch]);
}

// Builds the email the team receives for a validated contact message.
// Every user value is escaped before it reaches the HTML body.
export function buildContactEmail({ name, email, message }: ContactInput): ContactEmail {
  // A subject is a single header line: collapse any line break in the name.
  const subject = `[Arcade Vault] Mensaje de ${name.replace(/[\r\n]+/g, " ")}`;

  const safeName = escapeHtml(name);
  const safeEmail = escapeHtml(email);
  const safeMessage = escapeHtml(message).replace(/\r?\n/g, "<br>");

  const html = `<!DOCTYPE html>
<html lang="es">
  <body style="margin:0;padding:24px;background:#0a0a0f;color:#e8e8f0;font-family:monospace;">
    <h1 style="margin:0 0 16px;font-size:18px;color:#00f5ff;">Nuevo mensaje de contacto</h1>
    <p style="margin:0 0 8px;"><strong>Nombre:</strong> ${safeName}</p>
    <p style="margin:0 0 16px;"><strong>Correo:</strong> ${safeEmail}</p>
    <div style="padding:16px;border:1px solid #2a2a3a;line-height:1.6;">${safeMessage}</div>
    <p style="margin:16px 0 0;font-size:12px;color:#8a8aa0;">Responde a este correo para contestar a ${safeName}.</p>
  </body>
</html>`;

  const text = [
    "Nuevo mensaje de contacto",
    "",
    `Nombre: ${name}`,
    `Correo: ${email}`,
    "",
    message,
    "",
    `Responde a este correo para contestar a ${name}.`,
  ].join("\n");

  return { subject, html, text };
}
