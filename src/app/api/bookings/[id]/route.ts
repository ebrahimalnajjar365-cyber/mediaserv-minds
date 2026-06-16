import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ok, fail, handle } from "@/lib/api";
import { requireUser, requireRole } from "@/lib/auth";

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  return handle(async () => {
    await requireUser();
    const booking = await prisma.booking.findUnique({
      where: { id: params.id },
      include: { resource: true, createdBy: { select: { name: true } } },
    });
    if (!booking) return fail("Booking not found", 404);
    return ok(booking);
  });
}

const patchSchema = z.object({
  customerName: z.string().min(1).optional(),
  phone: z.string().min(3).optional(),
  email: z.string().email().optional(),
  notes: z.string().optional(),
  equipment: z.array(z.string()).optional(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  return handle(async () => {
    await requireRole("ADMIN", "TEAM");
    const data = patchSchema.parse(await req.json());
    const booking = await prisma.booking.update({
      where: { id: params.id },
      data,
      include: { resource: true },
    });
    return ok(booking);
  });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  return handle(async () => {
    // Soft-cancel rather than hard delete (frees the slot, keeps history).
    await requireRole("ADMIN", "TEAM");
    const booking = await prisma.booking.update({
      where: { id: params.id },
      data: { status: "CANCELLED" },
    });
    return ok(booking);
  });
}
