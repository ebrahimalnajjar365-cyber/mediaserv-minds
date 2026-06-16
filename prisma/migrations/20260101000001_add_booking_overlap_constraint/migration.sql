-- ════════════════════════════════════════════════════════════════
--  Database-level double-booking prevention.
--  Two active bookings for the same resource may not have
--  overlapping [startTime, endTime) ranges.
--
--  This is the hard guarantee: even under concurrent requests or a
--  bug in application code, Postgres will reject the second insert.
-- ════════════════════════════════════════════════════════════════

-- Needed for GiST exclusion on ranges + equality.
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- CANCELLED / REJECTED bookings should NOT block the slot, so the
-- constraint only applies to "live" rows via a partial WHERE clause.
ALTER TABLE "Booking"
  ADD CONSTRAINT booking_no_overlap
  EXCLUDE USING gist (
    "resourceId" WITH =,
    tsrange("startTime", "endTime") WITH &&
  )
  WHERE (status IN ('PENDING', 'CONFIRMED', 'COMPLETED'));

-- Sanity: end must be strictly after start.
ALTER TABLE "Booking"
  ADD CONSTRAINT booking_time_order
  CHECK ("endTime" > "startTime");
