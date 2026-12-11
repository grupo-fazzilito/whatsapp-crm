-- Booking reminders become a list each business edits (30 minutes to 48 hours
-- before, in steps of 30). A booking keeps the smallest offset already sent;
-- the old 24h/4h/2h flags carry over for upcoming bookings.
ALTER TABLE "bookings" ADD COLUMN "reminder_sent_minutes" INTEGER;

UPDATE "bookings"
SET "reminder_sent_minutes" = CASE
  WHEN "reminder_2h_sent" THEN 120
  WHEN "reminder_4h_sent" THEN 240
  WHEN "reminder_24h_sent" THEN 1440
END
WHERE "status" IN ('pending', 'confirmed')
  AND ("reminder_2h_sent" OR "reminder_4h_sent" OR "reminder_24h_sent");
