import { Building2 } from 'lucide-react';
import { getT } from '@/i18n/server';

// The listing could not be loaded, so its language is unknown: use the
// visitor's (Spanish unless they picked English).
export default async function ListingNotFound() {
  const t = await getT();
  return (
    <main className="flex min-h-screen items-center justify-center bg-white px-4 text-center text-slate-900 [color-scheme:light]">
      <div className="grid max-w-sm justify-items-center gap-3">
        <span className="flex size-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-700" aria-hidden>
          <Building2 className="size-6" />
        </span>
        <h1 className="text-xl font-bold">{t('notFound.listingTitle')}</h1>
        <p className="text-slate-700">{t('notFound.listingBody')}</p>
      </div>
    </main>
  );
}
