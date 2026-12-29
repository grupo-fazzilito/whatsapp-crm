-- Culqi sandbox per business: the platform charges with the live keys, and the
-- businesses marked here (the admin's test ones) with the test keys. A
-- subscription keeps the mode it was created in (its Culqi ids carry it:
-- cus_test_… / cus_live_…), so switching the mark never breaks a renewal.
ALTER TABLE public.workspaces ADD COLUMN IF NOT EXISTS culqi_sandbox BOOLEAN NOT NULL DEFAULT false;
