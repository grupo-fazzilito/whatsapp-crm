-- Special plans: made by the platform admin for one or more clients (a viral
-- account, a contract). Never listed anywhere: the client subscribes with a
-- hidden link, or the admin assigns the plan and records transfer payments.
CREATE TABLE IF NOT EXISTS special_plans (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name             text NOT NULL,
  -- Monthly price and extra credits, in cents of soles with IGV.
  price_cents      int  NOT NULL CHECK (price_cents >= 0),
  credits          int  NOT NULL CHECK (credits > 0),
  step_tokens      int  NOT NULL DEFAULT 1000 CHECK (step_tokens > 0),
  step_price_cents int  NOT NULL DEFAULT 0 CHECK (step_price_cents >= 0),
  -- Credits per action that differ from the platform's ({"comment_reply": 0}).
  action_costs     jsonb NOT NULL DEFAULT '{}'::jsonb,
  -- 'card': Culqi, charged every month; 'manual': transfer, recorded by the admin.
  payment          text NOT NULL DEFAULT 'card' CHECK (payment IN ('card', 'manual')),
  link_token       text NOT NULL UNIQUE,
  is_active        boolean NOT NULL DEFAULT true,
  notes            text,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);

-- The plan the client is on or moves to at its next renewal (null: the standard plan).
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS special_plan_id uuid REFERENCES special_plans(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_workspaces_special_plan ON workspaces (special_plan_id) WHERE special_plan_id IS NOT NULL;

-- The special plan the current month is billed with (null: the standard plan).
ALTER TABLE token_subscriptions ADD COLUMN IF NOT EXISTS special_plan_id uuid REFERENCES special_plans(id) ON DELETE SET NULL;

-- Transfer-paid plans: what each month owes, and when the admin recorded its payment.
CREATE TABLE IF NOT EXISTS special_plan_dues (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id    uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  special_plan_id uuid REFERENCES special_plans(id) ON DELETE SET NULL,
  plan_name       text NOT NULL,
  period_start    timestamptz NOT NULL,
  period_end      timestamptz NOT NULL,
  credits         int NOT NULL DEFAULT 0,
  plan_cents      int NOT NULL DEFAULT 0,
  overage_credits int NOT NULL DEFAULT 0,
  overage_cents   int NOT NULL DEFAULT 0,
  paid_at         timestamptz,
  paid_by         uuid,
  invoice_id      text,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_special_plan_dues_ws ON special_plan_dues (workspace_id, period_start DESC);

-- Special plans have no limit on extra credits (the AI never stops): the
-- standard plan's limit is still checked by the app (up to 1,000 steps).
ALTER TABLE token_subscriptions DROP CONSTRAINT IF EXISTS token_subscriptions_overage_limit_check;
ALTER TABLE token_subscriptions ADD CONSTRAINT token_subscriptions_overage_limit_check CHECK (overage_limit > 0);

-- A transfer plan that ends because the business moves to a card plan or the standard one.
ALTER TABLE token_subscriptions DROP CONSTRAINT IF EXISTS token_subscriptions_end_reason_check;
ALTER TABLE token_subscriptions ADD CONSTRAINT token_subscriptions_end_reason_check CHECK (end_reason = ANY (ARRAY['canceled', 'payment_failed', 'plan_change']));
