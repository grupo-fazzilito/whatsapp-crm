-- Phones of the mobile app that receive push notifications (Expo push tokens).
-- One row per device; a user can have several. What to notify still comes
-- from public.notifications (and new customer messages); this only says where.
CREATE TABLE public.push_devices (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  token         text NOT NULL UNIQUE,
  platform      text NOT NULL CHECK (platform IN ('ios', 'android')),
  created_at    timestamptz NOT NULL DEFAULT now(),
  last_seen_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX push_devices_user ON public.push_devices (user_id);
