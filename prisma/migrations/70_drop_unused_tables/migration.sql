-- Tables left over from removed features, checked empty in production on
-- 2026-12-07: the template's «Showcase Portfolio» (removed 2026-10-22) and the
-- Mercado Libre / real-estate portal imports (removed 2026-10-14).
-- Runs reference feeds, so they go first.
DROP TABLE IF EXISTS public.portal_import_runs CASCADE;
DROP TABLE IF EXISTS public.portal_feeds CASCADE;
DROP TABLE IF EXISTS public.portal_connections CASCADE;
DROP TABLE IF EXISTS public.portfolio_items CASCADE;

-- The Mercado Libre connection's saved setting (not present in production).
DELETE FROM public.platform_settings WHERE key = 'mercadolibre';
