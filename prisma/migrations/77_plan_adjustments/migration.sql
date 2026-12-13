-- Plan adjustments (2026-12-13): only AI work costs credits.
-- Flows, automations and booking reminders are free; a comment rule's fixed
-- reply is free and 'comment_reply' now means a reply written by the AI (1 credit).
UPDATE "platform_settings"
SET "value" = jsonb_set(jsonb_set(jsonb_set("value"::jsonb,
      '{action_costs,automation_message}', '0'::jsonb),
      '{action_costs,reminder}', '0'::jsonb),
      '{action_costs,comment_reply}', '1'::jsonb),
    "updated_at" = now()
WHERE "key" = 'billing' AND "value"::jsonb ? 'action_costs';

-- Special plans: drop their overrides of those three actions (they follow the platform).
UPDATE "special_plans"
SET "action_costs" = ("action_costs"::jsonb - 'automation_message' - 'reminder' - 'comment_reply')
WHERE "action_costs" IS NOT NULL AND jsonb_typeof("action_costs"::jsonb) = 'object';

-- New subscriptions: S/ 39.99 a month and S/ 14.99 per 1,000 extra credits
-- (only where the old defaults were still set; current subscribers keep their price).
UPDATE "platform_settings"
SET "value" = jsonb_set("value"::jsonb, '{subscription,base_price}', '39.99'::jsonb), "updated_at" = now()
WHERE "key" = 'billing' AND ("value"::jsonb #>> '{subscription,base_price}') = '39.9';
UPDATE "platform_settings"
SET "value" = jsonb_set("value"::jsonb, '{subscription,step_price}', '14.99'::jsonb), "updated_at" = now()
WHERE "key" = 'billing' AND ("value"::jsonb #>> '{subscription,step_price}') = '14.9';

-- Comment rules can answer with the AI instead of a fixed text.
ALTER TABLE "comment_rules" ADD COLUMN "ai_reply" BOOLEAN NOT NULL DEFAULT false;
