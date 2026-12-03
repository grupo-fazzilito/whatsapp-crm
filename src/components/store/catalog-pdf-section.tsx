'use client';

import { useState } from 'react';
import { FileDown, Palette } from 'lucide-react';
import { useT } from '@/i18n/client';
import { Button } from '@/components/ui/button';
import { CatalogPdfDialog } from '@/components/catalog/pdf/catalog-pdf-dialog';

const card = 'space-y-4 rounded-xl border border-border bg-card p-5';

/** Tienda online → Catálogo: the catalog PDF (everyone downloads it, admins design it). */
export function CatalogPdfSection({ readOnly }: { readOnly: boolean }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <section className={card} aria-labelledby="store-catalog-pdf">
      <div className="space-y-1">
        <h2 id="store-catalog-pdf" className="text-base font-semibold">{t('store.catalog.pdfTitle')}</h2>
        <p className="text-sm text-muted-foreground">{t('store.catalog.pdfIntro')}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" render={<a href="/api/catalog/pdf/file" download title={t('catalogPdf.downloadHint')} />}>
          <FileDown className="size-4" aria-hidden />
          {t('catalogPdf.button')}
        </Button>
        {!readOnly && (
          <Button onClick={() => setOpen(true)}>
            <Palette className="size-4" aria-hidden />
            {t('catalogPdf.designButton')}
          </Button>
        )}
      </div>
      {!readOnly && <CatalogPdfDialog open={open} onOpenChange={setOpen} />}
    </section>
  );
}
