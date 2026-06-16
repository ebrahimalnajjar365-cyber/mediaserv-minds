import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ok, handle } from "@/lib/api";
import { requireRole } from "@/lib/auth";

const schema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().optional(),
  priceCents: z.number().int().min(0).optional(),
  durationMin: z.number().int().positive().optional(),
  active: z.boolean().optional(),
});

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  return handle(async () => {
    await requireRole("ADMIN");
    const data = schema.parse(await req.json());
    const service = await prisma.service.update({ where: { id: params.id }, data });
    return ok(service);
  });
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  return handle(async () => {
    await requireRole("ADMIN");
    await prisma.service.delete({ where: { id: params.id } });
    return ok({ deleted: true });
  });
}
