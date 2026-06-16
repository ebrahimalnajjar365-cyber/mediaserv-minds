import { prisma } from "./prisma";
import type { NotificationType } from "@prisma/client";

/**
 * Persist a notification. The optional email hook is a stub — wire up
 * nodemailer / Resend / SES here when SMTP creds are configured.
 */
export async function notify(opts: {
  type: NotificationType;
  title: string;
  body: string;
  userId?: string | null;
  bookingId?: string | null;
  email?: string | null;
}) {
  const n = await prisma.notification.create({
    data: {
      type: opts.type,
      title: opts.title,
      body: opts.body,
      userId: opts.userId ?? null,
      bookingId: opts.bookingId ?? null,
    },
  });

  // ── EMAIL HOOK (no-op unless SMTP_* env vars are set) ──
  if (opts.email && process.env.SMTP_HOST) {
    // import nodemailer dynamically to keep it optional
    try {
      const mod = await import("./email").catch(() => null);
      await mod?.sendEmail?.({
        to: opts.email,
        subject: opts.title,
        text: opts.body,
      });
    } catch {
      /* swallow — notification row already persisted */
    }
  }

  return n;
}

/** Fan out a TEAM_ALERT to all active team members + admins. */
export async function alertTeam(title: string, body: string, bookingId?: string) {
  const team = await prisma.user.findMany({
    where: { active: true, role: { in: ["ADMIN", "TEAM"] } },
    select: { id: true },
  });
  await prisma.notification.createMany({
    data: team.map((u) => ({
      type: "TEAM_ALERT" as const,
      title,
      body,
      userId: u.id,
      bookingId: bookingId ?? null,
    })),
  });
}
