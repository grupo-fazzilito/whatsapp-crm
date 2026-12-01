'use client';

import { useEffect, useRef, useState } from 'react';
import { Download, FileText, Link2, Loader2, Share2 } from 'lucide-react';
import type { StoreTexts } from '@/lib/store/texts';
import { fill } from '@/lib/store/texts';

type Texts = StoreTexts['catalogPdf'];

/**
 * Store: download the whole catalog as a PDF (immediate: it is built ahead
 * of time) or share the store link / the PDF itself.
 */
export function StoreCatalogPdf({ pdfPath, storeUrl, fileName, business, accent, t }: { pdfPath: string; storeUrl: string; fileName: string; business: string; accent: string; t: Texts }) {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const started = useRef(false);

  // The PDF is fetched when the share menu opens, so sharing it happens
  // right on the tap (phones only allow sharing files during the tap).
  useEffect(() => {
    if (!open || started.current) return;
    started.current = true;
    setLoading(true);
    void fetch(pdfPath)
      .then((r) => (r.ok ? r.blob() : null))
      .then((b) => b && setFile(new File([b], fileName, { type: 'application/pdf' })))
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, [open, pdfPath, fileName]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  const flash = (text: string) => {
    setNote(text);
    setTimeout(() => setNote(null), 2500);
  };
  const text = fill(t.shareText, { name: business });
  const pdfUrl = typeof window === 'undefined' ? pdfPath : new URL(pdfPath, window.location.origin).toString();

  async function shareUrl(url: string) {
    if (navigator.share) {
      try {
        await navigator.share({ title: business, text, url });
      } catch (err) {
        if ((err as Error).name !== 'AbortError') flash(t.failed);
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      flash(t.copied);
    } catch {
      flash(t.failed);
    }
  }

  async function sharePdf() {
    setOpen(false);
    if (file && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: business, text });
      } catch (err) {
        if ((err as Error).name !== 'AbortError') flash(t.failed);
      }
      return;
    }
    // Browsers that can't share files: share the PDF's link.
    await shareUrl(pdfUrl);
  }

  const btn = 'inline-flex h-10 items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2';

  return (
    <section className="mb-6 flex flex-wrap items-center gap-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200 sm:p-5">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full text-white" style={{ background: accent }} aria-hidden>
        <FileText className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="text-sm font-semibold sm:text-base">{t.title}</h2>
        <p className="text-xs text-slate-600 sm:text-sm">{note ?? t.hint}</p>
      </div>
      <div className="flex w-full gap-2 sm:w-auto">
        <a href={`${pdfPath}?descargar=1`} download={fileName} className={`${btn} flex-1 text-white sm:flex-none`} style={{ background: accent, ['--tw-ring-color' as string]: accent }}>
          <Download className="size-4" aria-hidden />
          {t.download}
        </a>
        <div ref={box} className="relative flex-1 sm:flex-none">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-haspopup="menu"
            aria-expanded={open}
            className={`${btn} w-full border border-slate-200 bg-white text-slate-800 hover:bg-slate-50`}
            style={{ ['--tw-ring-color' as string]: accent }}
          >
            <Share2 className="size-4" aria-hidden />
            {t.share}
          </button>
          {open && (
            <div role="menu" className="absolute right-0 z-20 mt-2 w-64 overflow-hidden rounded-xl bg-white p-1 shadow-lg ring-1 ring-slate-200">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  void shareUrl(storeUrl);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm hover:bg-slate-50"
              >
                <Link2 className="size-4 shrink-0 text-slate-500" aria-hidden />
                {t.shareLink}
              </button>
              <button type="button" role="menuitem" onClick={() => void sharePdf()} disabled={loading} className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm hover:bg-slate-50 disabled:opacity-60">
                {loading ? <Loader2 className="size-4 shrink-0 animate-spin text-slate-500" aria-hidden /> : <FileText className="size-4 shrink-0 text-slate-500" aria-hidden />}
                {loading ? t.preparing : t.sharePdf}
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
