-- Mispidi certification: purchases made in test mode (?test=true, Mispidi's
-- sandbox keys in MISPIDI_TEST_*) are marked and never reach the allied
-- company's invoicing; each paid purchase keeps the receipt Mispidi returns
-- (who paid, bank, reference, amount in Bs, receipt link).
ALTER TABLE "credit_purchases" ADD COLUMN "test" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "credit_purchases" ADD COLUMN "receipt" JSONB;
