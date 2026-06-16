import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ok, handle } from "@/lib/api";
import { requireUser, requireRole } from "@/lib/auth";

export async function GET(req: NextRequest) {
  return handle(async () => {
    await requireUser();
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type") ?? undefined;
    const resources = await prisma.resource.findMany({
      where: {
        active: true,
        ...(type ? { type: type as "STUDIO" | "MEETING_ROOM" | "EQUIPMENT" } : {}),
      },
      orderBy: { sortOrder: "asc" },
    });
    return ok(resources);
  });
}

const schema = z.object({
  name: z.string().min(1),
  type: z.enum(["STUDIO", "MEETING_ROOM", "EQUIPMENT"]),
  description: z.string().optional(),
  capacity: z.number().int().positive().optional(),
  imageUrl: z.string().url().optional(),
  openMinute: z.number().int().min(0).max(1440).optional(),
  closeMinute: z.number().int().min(0).max(1440).optional(),
  slotMinutes: z.number().int().positive().optional(),
  sortOrder: z.number().int().optional(),
});

export async function POST(req: NextRequest) {
  return handle(async () => {
    await requireRole("ADMIN");
    const data = schema.parse(await req.json());
    const resource = await prisma.resource.create({ data });
    return ok(resource, { status: 201 });
  });
}
