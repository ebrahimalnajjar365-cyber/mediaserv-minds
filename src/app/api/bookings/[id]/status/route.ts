import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { notify, alertTeam } from "@/lib/notify";
import { ok, fail, handle } from "@/lib/api";
import { requireRole } from "@/lib/auth";

const schema = z.object({
  status: z.enum(["PENDING", "CONFIRMED", "REJECTED", "CANCELLED", "COMPLETED"]),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  return handle(async () => {
    // Only team & admin can change status.
    await requireRole("ADMIN", "TEAM");
    const { status } = schema.parse(await req.json());

    const existing = await prisma.booking.findUnique({
      where: { id: params.id },
      include: { resource: true },
    });
    if (!existing) return fail("Booking not found", 404);

    const booking = await prisma.booking.update({
      where: { id: params.id },
      data: { status },
      include: { resource: true },
    });

    await notify({
      type: "STATUS_UPDATE",
      title: `Booking ${status.toLowerCase()}: ${booking.resource.name}`,
      body: `Your booking on ${booking.startTime.toISOString()} is now ${status}.`,
      email: booking.email,
      bookingId: booking.id,
    });
    await alertTeam(
      "Booking status changed",
      `${booking.resource.name} / ${booking.customerName} → ${status}`,
      booking.id
    );

    return ok(booking);
  });
}
