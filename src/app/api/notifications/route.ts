import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ok, handle } from "@/lib/api";
import { requireUser } from "@/lib/auth";

export async function GET() {
  return handle(async () => {
    const s = await requireUser();
    const items = await prisma.notification.findMany({
      where: { userId: s.sub },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    return ok(items);
  });
}

const schema = z.object({ ids: z.array(z.string()).optional(), all: z.boolean().optional() });

export async function PATCH(req: NextRequest) {
  return handle(async () => {
    const s = await requireUser();
    const { ids, all } = schema.parse(await req.json());
    await prisma.notification.updateMany({
      where: { userId: s.sub, ...(all ? {} : { id: { in: ids ?? [] } }) },
      data: { read: true },
    });
    return ok({ marked: true });
  });
}
