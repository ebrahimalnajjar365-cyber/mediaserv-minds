// Optional email sender. Only invoked when SMTP_* env vars are present.
// Uses a dynamic nodemailer import so the dependency stays optional;
// add "nodemailer" to package.json if you enable real email.
export async function sendEmail(opts: {
  to: string;
  subject: string;
  text: string;
}): Promise<void> {
  if (!process.env.SMTP_HOST) return;
  // @ts-ignore — optional peer dependency, install nodemailer to enable
  const nodemailer = await import("nodemailer").catch(() => null);
  if (!nodemailer) {
    console.warn("[email] nodemailer not installed; skipping send to", opts.to);
    return;
  }
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT ?? 587),
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
      : undefined,
  });
  await transport.sendMail({
    from: process.env.SMTP_FROM ?? "no-reply@mediaserv.test",
    to: opts.to,
    subject: opts.subject,
    text: opts.text,
  });
}
