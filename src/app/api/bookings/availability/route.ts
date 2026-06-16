import { NextRequest } from "next/server";
import { z } from "zod";
import { getAvailability } from "@/lib/booking";
import { ok, handle } from "@/lib/api";
import { requireUser } from "@/lib/auth";

const schema = z.object({
  resourceId: z.string().min(1),
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "day must be YYYY-MM-DD"),
});

export async function GET(req: NextRequest) {
  return handle(async () => {
    await requireUser();
    const { searchParams } = new URL(req.url);
    const { resourceId, day } = schema.parse({
      resourceId: searchParams.get("resourceId"),
      day: searchParams.get("day"),
    });
    const { slots, resourceName } = await getAvailability(resourceId, day);
    return ok({
      resourceName,
      day,
      slots: slots.map((s) => ({
        start: s.start.toISOString(),
        end: s.end.toISOString(),
        available: s.available,
      })),
      // convenience: only the free ones
      availableSlots: slots
        .filter((s) => s.available)
        .map((s) => ({ start: s.start.toISOString(), end: s.end.toISOString() })),
    });
  });
}
