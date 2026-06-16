import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const pw = (s: string) => bcrypt.hash(s, 12);

  // ── Users ──
  await prisma.user.upsert({
    where: { email: "admin@mediaserv.test" },
    update: {},
    create: {
      email: "admin@mediaserv.test",
      name: "Studio Admin",
      role: "ADMIN",
      passwordHash: await pw("admin12345"),
    },
  });
  await prisma.user.upsert({
    where: { email: "team@mediaserv.test" },
    update: {},
    create: {
      email: "team@mediaserv.test",
      name: "Team Member",
      role: "TEAM",
      passwordHash: await pw("team12345"),
    },
  });
  await prisma.user.upsert({
    where: { email: "customer@mediaserv.test" },
    update: {},
    create: {
      email: "customer@mediaserv.test",
      name: "Sample Customer",
      role: "CUSTOMER",
      phone: "+201000000000",
      passwordHash: await pw("customer12345"),
    },
  });

  // ── Resources (mirroring the portal: Meeting 09:00–24:00, Studios 09:00–23:30) ──
  const rooms = [
    {
      name: "Meeting Room",
      type: "MEETING_ROOM" as const,
      capacity: 12,
      openMinute: 9 * 60,
      closeMinute: 24 * 60,
      slotMinutes: 15,
      sortOrder: 1,
      description: "Boardroom with projector, whiteboard and video conferencing.",
    },
    {
      name: "Studio A",
      type: "STUDIO" as const,
      capacity: 6,
      openMinute: 9 * 60,
      closeMinute: 23 * 60 + 30,
      slotMinutes: 15,
      sortOrder: 2,
      description: "Primary recording studio.",
    },
    {
      name: "Studio B",
      type: "STUDIO" as const,
      capacity: 4,
      openMinute: 9 * 60,
      closeMinute: 23 * 60 + 30,
      slotMinutes: 15,
      sortOrder: 3,
      description: "Secondary studio for podcasts and voice-over.",
    },
  ];
  for (const r of rooms) {
    const existing = await prisma.resource.findFirst({ where: { name: r.name } });
    if (!existing) await prisma.resource.create({ data: r });
  }

  // ── Equipment ──
  const equipment = ["Projector", "Whiteboard", "Video conf.", "HDMI", "Coffee", "Audio"];
  for (const [i, name] of equipment.entries()) {
    const existing = await prisma.resource.findFirst({ where: { name, type: "EQUIPMENT" } });
    if (!existing) {
      await prisma.resource.create({
        data: { name, type: "EQUIPMENT", sortOrder: 10 + i, slotMinutes: 30 },
      });
    }
  }

  // ── Services ──
  const services = [
    { name: "Podcast Recording", durationMin: 120, priceCents: 50000 },
    { name: "Photo Shoot", durationMin: 180, priceCents: 80000 },
    { name: "Strategy Meeting", durationMin: 60, priceCents: 0 },
  ];
  for (const s of services) {
    const existing = await prisma.service.findFirst({ where: { name: s.name } });
    if (!existing) await prisma.service.create({ data: s });
  }

  // ── Editable site content ──
  await prisma.setting.upsert({
    where: { key: "site.tagline" },
    update: {},
    create: { key: "site.tagline", value: "One link, all services." },
  });

  console.log("Seed complete. Logins:");
  console.log("  admin@mediaserv.test / admin12345");
  console.log("  team@mediaserv.test / team12345");
  console.log("  customer@mediaserv.test / customer12345");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
