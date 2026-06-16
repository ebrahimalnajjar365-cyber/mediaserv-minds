import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";
import { ok, fail, handle } from "@/lib/api";
import { requireRole } from "@/lib/auth";

export async function GET() {
  return handle(async () => {
    await requireRole("ADMIN");
    const users = await prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        role: true,
        active: true,
        createdAt: true,
      },
    });
    return ok(users);
  });
}

const schema = z.object({
  email: z.string().email(),
  name: z.string().min(1),
  phone: z.string().optional(),
  password: z.string().min(8),
  role: z.enum(["ADMIN", "TEAM", "CUSTOMER"]),
});

export async function POST(req: NextRequest) {
  return handle(async () => {
    await requireRole("ADMIN");
    const { email, name, phone, password, role } = schema.parse(
      await req.json()
    );
    const exists = await prisma.user.findUnique({ where: { email } });
    if (exists) return fail("Email already in use", 409);
    const user = await prisma.user.create({
      data: {
        email,
        name,
        phone,
        role,
        passwordHash: await hashPassword(password),
      },
      select: { id: true, email: true, name: true, role: true, active: true },
    });
    return ok(user, { status: 201 });
  });
}
