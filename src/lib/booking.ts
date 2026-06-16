import { prisma } from "./prisma";
import { Prisma, type BookingStatus } from "@prisma/client";

// Statuses that occupy a slot (mirror of the DB partial constraint).
export const BLOCKING_STATUSES: BookingStatus[] = [
  "PENDING",
  "CONFIRMED",
  "COMPLETED",
];

export interface Slot {
  start: Date;
  end: Date;
  available: boolean;
}

/** Combine a calendar day (YYYY-MM-DD) + minutes-from-midnight into a Date. */
function atMinute(day: string, minutes: number): Date {
  const [y, m, d] = day.split("-").map(Number);
  // Construct in UTC; callers pass UTC-normalised days.
  return new Date(Date.UTC(y, m - 1, d, 0, 0, 0) + minutes * 60_000);
}

/** Two ranges overlap iff aStart < bEnd AND bStart < aEnd. */
export function overlaps(aS: Date, aE: Date, bS: Date, bE: Date): boolean {
  return aS < bE && bS < aE;
}

/**
 * Compute available slots for a resource on a given day.
 * Returns ONLY the grid the UI should show, each flagged available/busy.
 */
export async function getAvailability(
  resourceId: string,
  day: string
): Promise<{ slots: Slot[]; resourceName: string }> {
  const resource = await prisma.resource.findUnique({
    where: { id: resourceId },
  });
  if (!resource || !resource.active) {
    throw new Error("Resource not found or inactive");
  }

  const dayStart = atMinute(day, 0);
  const dayEnd = atMinute(day, 24 * 60);

  const existing = await prisma.booking.findMany({
    where: {
      resourceId,
      status: { in: BLOCKING_STATUSES },
      startTime: { lt: dayEnd },
      endTime: { gt: dayStart },
    },
    select: { startTime: true, endTime: true },
  });

  const slots: Slot[] = [];
  for (
    let m = resource.openMinute;
    m + resource.slotMinutes <= resource.closeMinute;
    m += resource.slotMinutes
  ) {
    const start = atMinute(day, m);
    const end = atMinute(day, m + resource.slotMinutes);
    const busy = existing.some((b) =>
      overlaps(start, end, b.startTime, b.endTime)
    );
    slots.push({ start, end, available: !busy });
  }

  return { slots, resourceName: resource.name };
}

export class DoubleBookingError extends Error {
  constructor() {
    super("That time range overlaps an existing booking.");
  }
}

export interface CreateBookingInput {
  customerName: string;
  phone: string;
  email: string;
  type: "STUDIO_SESSION" | "MEETING" | "EQUIPMENT_RENTAL";
  resourceId: string;
  startTime: Date;
  endTime: Date;
  notes?: string;
  equipment?: string[];
  createdById?: string | null;
  // Admins may create directly CONFIRMED; otherwise PENDING.
  status?: BookingStatus;
}

/**
 * Create a booking with double-booking prevention.
 *
 * Two layers of defense:
 *  1. Application check inside a serializable-ish transaction.
 *  2. The Postgres EXCLUDE constraint (booking_no_overlap) — the
 *     authoritative guard against the check-then-insert race.
 *
 * If the DB constraint fires we translate it into DoubleBookingError.
 */
export async function createBooking(input: CreateBookingInput) {
  if (input.endTime <= input.startTime) {
    throw new Error("End time must be after start time.");
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const clash = await tx.booking.findFirst({
        where: {
          resourceId: input.resourceId,
          status: { in: BLOCKING_STATUSES },
          startTime: { lt: input.endTime },
          endTime: { gt: input.startTime },
        },
        select: { id: true },
      });
      if (clash) throw new DoubleBookingError();

      const booking = await tx.booking.create({
        data: {
          customerName: input.customerName,
          phone: input.phone,
          email: input.email,
          type: input.type,
          resourceId: input.resourceId,
          startTime: input.startTime,
          endTime: input.endTime,
          notes: input.notes,
          equipment: input.equipment ?? [],
          createdById: input.createdById ?? null,
          status: input.status ?? "PENDING",
        },
        include: { resource: true },
      });

      return booking;
    });
  } catch (e) {
    // 23P01 = exclusion_violation, 23505 = unique_violation
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      (e.code === "P2010" || e.code === "P2002")
    ) {
      throw new DoubleBookingError();
    }
    if (
      e instanceof Error &&
      /exclusion|overlap|23P01/i.test(e.message)
    ) {
      throw new DoubleBookingError();
    }
    throw e;
  }
}
