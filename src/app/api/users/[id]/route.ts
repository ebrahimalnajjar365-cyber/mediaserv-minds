import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword, requireRole } from "@/lib/auth";
import { ok, handle } from "@/lib/api";

const schema = z.object({
  name: z.string().min(1).optional(),
  phone: z.string().optional(),
  role: z.enum(["ADMIN", "TEAM", "CUSTOMER"]).optional(),
  active: z.boolean().optional(),
  password: z.string().min(8).optional(),
});

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  return handle(async () => {
    await requireRole("ADMIN");
    const body = schema.parse(await req.json());
    const data: Record<string, unknown> = { ...body };
    if (body.password) {
      data.passwordHash = await hashPassword(body.password);
      delete data.password;
    }
    const user = await prisma.user.update({
      where: { id: params.id },
      data,
      select: { id: true, email: true, name: true, role: true, active: true },
    });
    return ok(user);
  });
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  return handle(async () => {
    await requireRole("ADMIN");
    // Deactivate to preserve booking history (createdBy FK is SetNull).
    const user = await prisma.user.update({
      where: { id: params.id },
      data: { active: false },
      select: { id: true, active: true },
    });
    return ok(user);
  });
}
