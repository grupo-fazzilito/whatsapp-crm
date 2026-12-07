-- Broadcasts on Telegram: free text (+ optional image) from the business's
-- bot to the people who already wrote to it.
ALTER TABLE public.broadcasts DROP CONSTRAINT IF EXISTS broadcasts_kind_check;
ALTER TABLE public.broadcasts
  ADD CONSTRAINT broadcasts_kind_check CHECK (kind IN ('whatsapp_template', 'messenger_card', 'telegram_text'));

-- The customer blocked the account (Telegram answers 403 «bot was blocked by
-- the user»): broadcasts skip the chat. Cleared when the customer writes again.
ALTER TABLE public.conversations ADD COLUMN IF NOT EXISTS customer_blocked_at timestamptz;
