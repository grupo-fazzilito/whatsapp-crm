-- Mispidi certification: purchases made in test mode (?test=true, Mispidi's
-- sandbox keys in MISPIDI_TEST_*) are marked and never reach the allied
-- company's invoicing; each paid purchase keeps the receipt Mispidi returns
-- (who paid, bank, reference, amount in Bs, receipt link).
ALTER TABLE "credit_purchases" ADD COLUMN "test" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "credit_purchases" ADD COLUMN "receipt" JSONB;

-- Mispidi's notices already handled, by their idempotency-key: a resend is
-- answered 200 without processing it again.
CREATE TABLE "mispidi_notices" (
  "idempotency_key" TEXT NOT NULL PRIMARY KEY,
  "session_id" TEXT,
  "event" TEXT,
  "received_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now()
);
