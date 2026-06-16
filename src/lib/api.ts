import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AuthError } from "./auth";
import { DoubleBookingError } from "./booking";

export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json({ ok: true, data }, init);
}

export function fail(message: string, status = 400, extra?: unknown) {
  return NextResponse.json({ ok: false, error: message, extra }, { status });
}

/** Wrap a handler so thrown errors become clean JSON responses. */
export function handle(
  fn: () => Promise<NextResponse>
): Promise<NextResponse> {
  return fn().catch((e) => {
    if (e instanceof AuthError) return fail(e.message, e.status);
    if (e instanceof DoubleBookingError) return fail(e.message, 409);
    if (e instanceof ZodError) {
      return fail("Validation failed", 422, e.flatten());
    }
    console.error("[api] unhandled:", e);
    return fail("Internal server error", 500);
  });
}
