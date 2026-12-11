-- Venezuela: prepaid credits bought with Mispidi (US$, charged in bolívares
-- at the BCV rate). Each purchase adds days of the paid plan.

-- Paid plan bought with credits (Venezuela): unlimited accounts and the other
-- paid features until this moment. Peru's monthly plan lives in token_subscriptions.
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS paid_until timestamptz;

CREATE TABLE IF NOT EXISTS credit_purchases (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id  uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  provider      text NOT NULL DEFAULT 'mispidi',
  credits       int  NOT NULL CHECK (credits > 0),
  -- What the business pays, in cents of the reference currency (US$).
  amount_cents  int  NOT NULL CHECK (amount_cents >= 0),
  currency      text NOT NULL DEFAULT 'USD',
  -- Days of paid plan it adds once paid.
  plan_days     int  NOT NULL DEFAULT 0 CHECK (plan_days >= 0),
  status        text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'expired', 'failed')),
  -- Mispidi's payment session and its page.
  session_id    text UNIQUE,
  payment_url   text,
  -- BCV rate (Bs per US$) Mispidi used, once known.
  bcv_rate      numeric,
  -- The credit lot granted when it was paid.
  lot_id        uuid,
  last_error    text,
  created_by    uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  paid_at       timestamptz
);
CREATE INDEX IF NOT EXISTS idx_credit_purchases_ws ON credit_purchases (workspace_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_credit_purchases_pending ON credit_purchases (created_at) WHERE status = 'pending';
