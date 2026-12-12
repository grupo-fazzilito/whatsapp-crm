-- Action costs may have fractions (an answered comment costs 0.5 credit).
-- Credits stay whole: each workspace adds up the fractions in credit_carry
-- and is charged one credit each time they reach a whole one.
ALTER TABLE "billing_accounts" ADD COLUMN "credit_carry" NUMERIC(12,4) NOT NULL DEFAULT 0;

-- The platform's comment cost goes from 1 to 0.5 when it was left at 1.
UPDATE "platform_settings"
SET "value" = jsonb_set("value"::jsonb, '{action_costs,comment_reply}', '0.5'::jsonb),
    "updated_at" = now()
WHERE "key" = 'billing'
  AND ("value"::jsonb #>> '{action_costs,comment_reply}') = '1';
