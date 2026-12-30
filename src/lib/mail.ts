// Sending email: password resets, Contact messages, auction news. To send through any provider, set SMTP_URL
// (e.g. smtps://user:pass@smtp.example.com:465), or SMTP_HOST, SMTP_PORT, SMTP_USER and SMTP_PASS,
// which need no encoding of the @ or the password. MAIL_FROM sets the sender. Without
// them nothing is sent: the message is written to the server log instead, so the flows still
// work on a development machine or a staging server that has no mail set up.
import "server-only";
import nodemailer from "nodemailer";

export async function sendMail(message: { to: string; subject: string; text: string; replyTo?: string }): Promise<void> {
  const { SMTP_URL, SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM } = process.env;
  const server = SMTP_URL || (SMTP_HOST && { host: SMTP_HOST, port: Number(SMTP_PORT || 587), secure: SMTP_PORT === "465", auth: { user: SMTP_USER, pass: SMTP_PASS } });
  if (!server) {
    console.info(`[mail not configured] To: ${message.to}\nSubject: ${message.subject}\n\n${message.text}`);
    return;
  }
  const transport = nodemailer.createTransport(server);
  await transport.sendMail({ from: MAIL_FROM || `Heart Over Money <${SMTP_USER || "no-reply@heartovermoney.com"}>`, ...message });
}
