import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ok, handle } from "@/lib/api";
import { requireRole } from "@/lib/auth";

const schema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().optional(),
  capacity: z.number().int().positive().nullable().optional(),
  imageUrl: z.string().url().nullable().optional(),
  openMinute: z.number().int().min(0).max(1440).optional(),
  closeMinute: z.number().int().min(0).max(1440).optional(),
  slotMinutes: z.number().int().positive().optional(),
  active: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  return handle(async () => {
    await requireRole("ADMIN");
    const data = schema.parse(await req.json());
    const resource = await prisma.resource.update({
      where: { id: params.id },
      data,
    });
    return ok(resource);
  });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  return handle(async () => {
    await requireRole("ADMIN");
    // Deactivate instead of deleting if bookings reference it (FK Restrict).
    const count = await prisma.booking.count({
      where: { resourceId: params.id },
    });
    if (count > 0) {
      const r = await prisma.resource.update({
        where: { id: params.id },
        data: { active: false },
      });
      return ok({ ...r, softDeleted: true });
    }
    await prisma.resource.delete({ where: { id: params.id } });
    return ok({ deleted: true });
  });
}
