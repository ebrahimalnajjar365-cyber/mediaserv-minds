import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createBooking } from "@/lib/booking";
import { notify, alertTeam } from "@/lib/notify";
import { ok, handle } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import type { Prisma } from "@prisma/client";

// ─── GET /api/bookings ───
// Powers the team dashboard. Filters: ?scope=today|upcoming|all,
// ?resourceId=, ?status=, ?from=&to= (ISO). Polled by the client.
export async function GET(req: NextRequest) {
  return handle(async () => {
    await requireUser();
    const { searchParams } = new URL(req.url);
    const scope = searchParams.get("scope") ?? "all";
    const resourceId = searchParams.get("resourceId") ?? undefined;
    const status = searchParams.get("status") ?? undefined;

    const where: Prisma.BookingWhereInput = {};
    if (resourceId) where.resourceId = resourceId;
    if (status) where.status = status as Prisma.BookingWhereInput["status"];

    const now = new Date();
    if (scope === "today") {
      const start = new Date(now);
      start.setUTCHours(0, 0, 0, 0);
      const end = new Date(start);
      end.setUTCDate(end.getUTCDate() + 1);
      where.startTime = { gte: start, lt: end };
    } else if (scope === "upcoming") {
      where.startTime = { gte: now };
    }

    const bookings = await prisma.booking.findMany({
      where,
      include: { resource: true, createdBy: { select: { name: true } } },
      orderBy: { startTime: "asc" },
    });
    return ok(bookings);
  });
}

// ─── POST /api/bookings ───
const createSchema = z.object({
  customerName: z.string().min(1),
  phone: z.string().min(3),
  email: z.string().email(),
  type: z.enum(["STUDIO_SESSION", "MEETING", "EQUIPMENT_RENTAL"]),
  resourceId: z.string().min(1),
  startTime: z.string().datetime(),
  endTime: z.string().datetime(),
  notes: z.string().optional(),
  equipment: z.array(z.string()).optional(),
});

export async function POST(req: NextRequest) {
  return handle(async () => {
    const session = await requireUser();
    const body = createSchema.parse(await req.json());

    // Team/Admin bookings auto-confirm; customer bookings start PENDING.
    const status = session.role === "CUSTOMER" ? "PENDING" : "CONFIRMED";

    const booking = await createBooking({
      ...body,
      startTime: new Date(body.startTime),
      endTime: new Date(body.endTime),
      createdById: session.sub,
      status,
    });

    // Notifications: confirmation to the customer + team alert.
    await notify({
      type: "BOOKING_CONFIRMATION",
      title: `Booking ${status === "CONFIRMED" ? "confirmed" : "received"}: ${booking.resource.name}`,
      body: `${booking.customerName} — ${booking.startTime.toISOString()} → ${booking.endTime.toISOString()}`,
      email: booking.email,
      bookingId: booking.id,
    });
    await alertTeam(
      "New booking",
      `${session.name} booked ${booking.resource.name} for ${booking.customerName}.`,
      booking.id
    );

    return ok(booking, { status: 201 });
  });
}
