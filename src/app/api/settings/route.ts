import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ok, handle } from "@/lib/api";
import { requireUser, requireRole } from "@/lib/auth";

export async function GET() {
  return handle(async () => {
    await requireUser();
    const rows = await prisma.setting.findMany();
    const map: Record<string, string> = {};
    for (const r of rows) map[r.key] = r.value;
    return ok(map);
  });
}

const schema = z.record(z.string());

// PUT replaces/sets the provided keys (upsert each).
export async function PUT(req: NextRequest) {
  return handle(async () => {
    await requireRole("ADMIN");
    const body = schema.parse(await req.json());
    await prisma.$transaction(
      Object.entries(body).map(([key, value]) =>
        prisma.setting.upsert({
          where: { key },
          create: { key, value },
          update: { value },
        })
      )
    );
    return ok(body);
  });
}
