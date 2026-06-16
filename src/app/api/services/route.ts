import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ok, handle } from "@/lib/api";
import { requireUser, requireRole } from "@/lib/auth";

export async function GET() {
  return handle(async () => {
    await requireUser();
    const services = await prisma.service.findMany({
      where: { active: true },
      orderBy: { createdAt: "asc" },
    });
    return ok(services);
  });
}

const schema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  priceCents: z.number().int().min(0).optional(),
  durationMin: z.number().int().positive().optional(),
});

export async function POST(req: NextRequest) {
  return handle(async () => {
    await requireRole("ADMIN");
    const data = schema.parse(await req.json());
    const service = await prisma.service.create({ data });
    return ok(service, { status: 201 });
  });
}
