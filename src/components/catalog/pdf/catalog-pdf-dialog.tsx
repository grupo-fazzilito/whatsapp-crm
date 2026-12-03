'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { Check, Download, ExternalLink, FileUp, ImagePlus, Info, Loader2, Plus, Save, Trash2, X } from 'lucide-react';
import { Dialog as DialogPrimitive } from '@base-ui/react/dialog';
import { useI18n } from '@/i18n/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { uploadFile } from '@/lib/storage/client';
import {
  DEFAULT_PDF_CONFIG,
  MAX_FIELDS,
  MAX_GALLERY,
  PDF_DESIGNS,
  PDF_LAYOUTS,
  SHOW_FIELDS,
  roomForExtras,
  type CatalogPdfConfig,
  type ItemOptions,
  type Mode,
  type PdfDesign,
} from '@/lib/catalog/pdf/config';
import { CATALOG_BUCKET } from '../types';

interface PickProduct {
  id: string;
  name: string;
  category_id: string | null;
  images: string[];
  price: number | null;
}

interface FileInfo {
  source: 'design' | 'upload';
  agent: boolean;
  upload: { name: string; size: number; at: string; url: string } | null;
}

interface Setup {
  config: CatalogPdfConfig;
  saved: boolean;
  has_logo: boolean;
  payment_methods: number;
  categories: { id: string; name: string }[];
  products: PickProduct[];
  file: FileInfo;
  store: { enabled: boolean; url: string };
  /** Free plan: the built PDF carries the Whasalia line. */
  branded: boolean;
}

type Tab = 'design' | 'products' | 'content' | 'texts' | 'payments' | 'file';
const TABS: Tab[] = ['design', 'products', 'content', 'texts', 'payments', 'file'];
const MAX_PDF_MB = 20;

/** Mini drawing of each design for the picker. */
const DESIGN_SWATCH: Record<PdfDesign, { page: string; card: string; accent: string; serif: boolean }> = {
  classic: { page: '#ffffff', card: '#f1f5f9', accent: '#10b981', serif: false },
  showcase: { page: '#f1f5f9', card: '#ffffff', accent: '#0f172a', serif: false },
  boutique: { page: '#faf7f2', card: '#efe7da', accent: '#8b6f47', serif: true },
};

async function postPdf(config: CatalogPdfConfig, preview: boolean, signal?: AbortSignal) {
  const res = await fetch('/api/catalog/pdf', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ config, preview }), signal });
  if (!res.ok) throw new Error('render_failed');
  return { blob: await res.blob(), total: Number(res.headers.get('X-Catalog-Total') ?? 0) };
}

/**
 * Catalog → "PDF design" (admins): the catalog PDF everyone downloads (team
 * and store customers), built with a live preview — or the business's own
 * PDF — and whether the AI agent sends it.
 */
export function CatalogPdfDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const { t } = useI18n();
  const [setup, setSetup] = useState<Setup | null>(null);
  const [cfg, setCfg] = useState<CatalogPdfConfig>(DEFAULT_PDF_CONFIG);
  const [tab, setTab] = useState<Tab>('design');
  /** Phones: builder and preview take turns. */
  const [mobilePreview, setMobilePreview] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [previewError, setPreviewError] = useState(false);
  const [total, setTotal] = useState<number | null>(null);
  const [busy, setBusy] = useState<'download' | 'save' | null>(null);
  const urlRef = useRef<string | null>(null);

  // Open: load the saved setup and the products.
  useEffect(() => {
    if (!open) return;
    let alive = true;
    void fetch('/api/catalog/pdf/settings', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((s: Setup | null) => {
        if (!alive || !s) return;
        setSetup(s);
        setCfg(s.config);
      });
    return () => {
      alive = false;
    };
  }, [open]);

  /** After a file change: only the file part is reloaded (the design being edited stays). */
  const reloadFile = useCallback(async () => {
    const r = await fetch('/api/catalog/pdf/settings', { cache: 'no-store' });
    if (!r.ok) return;
    const s = (await r.json()) as Setup;
    setSetup((cur) => (cur ? { ...cur, file: s.file, store: s.store } : s));
  }, []);

  const ready = !!setup;
  // Live preview: the first pages, re-rendered a moment after each change.
  useEffect(() => {
    if (!open || !ready) return;
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      setPreviewing(true);
      setPreviewError(false);
      try {
        const { blob, total: n } = await postPdf(cfg, true, ctrl.signal);
        const url = URL.createObjectURL(blob);
        if (urlRef.current) URL.revokeObjectURL(urlRef.current);
        urlRef.current = url;
        setPreviewUrl(url);
        setTotal(n);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') setPreviewError(true);
      } finally {
        if (!ctrl.signal.aborted) setPreviewing(false);
      }
    }, 700);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [cfg, open, ready]);

  useEffect(
    () => () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    [],
  );

  const set = useCallback(<K extends keyof CatalogPdfConfig>(key: K, value: CatalogPdfConfig[K]) => setCfg((c) => ({ ...c, [key]: value })), []);
  const patch = useCallback(<K extends keyof CatalogPdfConfig>(key: K, value: Partial<CatalogPdfConfig[K]>) => setCfg((c) => ({ ...c, [key]: { ...(c[key] as object), ...value } })), []);
  const setItem = useCallback(
    (id: string, value: Partial<ItemOptions>) =>
      setCfg((c) => {
        const next = { ...(c.items[id] ?? {}), ...value };
        return { ...c, items: { ...c.items, [id]: next } };
      }),
    [],
  );

  const fileName = 'catalogo.pdf';
  async function download() {
    setBusy('download');
    try {
      const { blob } = await postPdf(cfg, false);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = fileName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    } catch {
      toast.error(t('catalogPdf.errors.render'));
    } finally {
      setBusy(null);
    }
  }
  async function save() {
    setBusy('save');
    const res = await fetch('/api/catalog/pdf/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ config: cfg }) });
    setBusy(null);
    if (res.ok) toast.success(t('catalogPdf.saved'));
    else toast.error(t('catalogPdf.errors.save'));
  }

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <DialogPrimitive.Popup className="fixed inset-0 z-50 flex items-center justify-center p-2 outline-none sm:p-4">
          <div className="border-border bg-popover text-popover-foreground flex h-[calc(100dvh-1rem)] w-full max-w-7xl flex-col overflow-hidden rounded-2xl border shadow-2xl sm:h-[calc(100dvh-2rem)]">
            <div className="border-border flex items-start justify-between gap-3 border-b px-5 py-4">
              <div className="min-w-0">
                <DialogPrimitive.Title className="text-foreground text-lg font-semibold">{t('catalogPdf.title')}</DialogPrimitive.Title>
                <DialogPrimitive.Description className="text-muted-foreground text-sm">{t('catalogPdf.description')}</DialogPrimitive.Description>
              </div>
              <DialogPrimitive.Close className="text-muted-foreground hover:bg-muted hover:text-foreground rounded-md p-1" aria-label={t('catalogPdf.close')}>
                <X className="size-4" aria-hidden />
              </DialogPrimitive.Close>
            </div>

            {!setup ? (
              <div className="flex flex-1 items-center justify-center">
                <Loader2 className="text-muted-foreground size-6 animate-spin" aria-label={t('catalogPdf.loading')} />
              </div>
            ) : (
              <div className="grid min-h-0 flex-1 lg:grid-cols-[minmax(0,26rem)_1fr]">
                {/* Builder */}
                <div className={cn('border-border min-h-0 flex-col lg:flex lg:border-r', mobilePreview ? 'hidden' : 'flex')}>
                  <div role="tablist" className="border-border flex gap-1 overflow-x-auto border-b px-3 py-2">
                    {TABS.map((k) => (
                      <button
                        key={k}
                        role="tab"
                        aria-selected={tab === k}
                        onClick={() => setTab(k)}
                        className={cn('shrink-0 rounded-md px-3 py-1.5 text-sm font-medium', tab === k ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted')}
                      >
                        {t(`catalogPdf.tabs.${k}`)}
                      </button>
                    ))}
                  </div>
                  <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-5">
                    {setup.file.source === 'upload' && tab !== 'file' && (
                      <p className="flex gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-100">
                        <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
                        {t('catalogPdf.file.usingUpload')}
                      </p>
                    )}
                    {tab === 'file' && <FileTab setup={setup} onChanged={reloadFile} />}
                    {tab === 'design' && <DesignTab cfg={cfg} set={set} patch={patch} hasLogo={setup.has_logo} />}
                    {tab === 'products' && <ProductsTab cfg={cfg} setup={setup} patch={patch} setItem={setItem} />}
                    {tab === 'content' && <ContentTab cfg={cfg} patch={patch} />}
                    {tab === 'texts' && <TextsTab cfg={cfg} set={set} patch={patch} />}
                    {tab === 'payments' && <PaymentsTab cfg={cfg} patch={patch} count={setup.payment_methods} />}
                  </div>
                </div>

                {/* Preview */}
                <div className={cn('bg-muted/40 relative min-h-0 flex-col lg:flex', mobilePreview ? 'flex' : 'hidden')}>
                  <div className="text-muted-foreground flex items-center justify-between gap-2 px-4 py-2 text-xs">
                    <span>{t('catalogPdf.previewNote')}</span>
                    {total !== null && <span>{t('catalogPdf.total', { n: total })}</span>}
                  </div>
                  <div className="relative min-h-0 flex-1 px-4 pb-4">
                    {previewUrl && <iframe src={`${previewUrl}#toolbar=0&navpanes=0&view=FitH`} title={t('catalogPdf.preview')} className="h-full w-full rounded-lg border bg-white" />}
                    {previewing && (
                      <div className="bg-background/60 absolute inset-0 flex items-center justify-center">
                        <Loader2 className="text-primary size-6 animate-spin" aria-label={t('catalogPdf.loading')} />
                      </div>
                    )}
                    {previewError && <p className="text-destructive absolute inset-x-4 top-4 rounded-md bg-white p-3 text-sm shadow">{t('catalogPdf.errors.render')}</p>}
                  </div>
                </div>
              </div>
            )}

            <div className="border-border flex flex-wrap items-center justify-between gap-2 border-t px-5 py-3">
              <div className="text-muted-foreground space-y-0.5 text-xs">
                <p>{total !== null ? t('catalogPdf.total', { n: total }) : ''}</p>
                {setup?.branded && (
                  <p>
                    {t('catalogPdf.branded')}{' '}
                    <Link href="/settings?tab=invoicing&plan=1" className="text-primary font-medium underline underline-offset-2">
                      {t('catalogPdf.brandedLink')}
                    </Link>
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" className="lg:hidden" onClick={() => setMobilePreview((v) => !v)} disabled={!setup}>
                  {mobilePreview ? t('catalogPdf.showBuilder') : t('catalogPdf.showPreview')}
                </Button>
                <Button variant="outline" onClick={download} disabled={!setup || !!busy}>
                  {busy === 'download' ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />} {busy === 'download' ? t('catalogPdf.generating') : t('catalogPdf.download')}
                </Button>
                <Button onClick={save} disabled={!setup || !!busy}>
                  {busy === 'save' ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} {t('catalogPdf.save')}
                </Button>
              </div>
            </div>
          </div>
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

type SetFn = <K extends keyof CatalogPdfConfig>(key: K, value: CatalogPdfConfig[K]) => void;
type PatchFn = <K extends keyof CatalogPdfConfig>(key: K, value: Partial<CatalogPdfConfig[K]>) => void;

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <div>
        <h3 className="text-foreground text-sm font-semibold">{title}</h3>
        {hint && <p className="text-muted-foreground text-xs">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

/** Segmented control. */
function Choice<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn('rounded-lg border px-3 py-1.5 text-sm', value === o.value ? 'border-primary bg-primary/10 text-foreground font-medium' : 'border-border text-muted-foreground hover:bg-muted')}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function ModeChoice({ value, onChange, label, none = true }: { value: Mode; onChange: (v: Mode) => void; label: string; none?: boolean }) {
  const { t } = useI18n();
  const modes: Mode[] = none ? ['auto', 'custom', 'none'] : ['auto', 'custom'];
  return <Choice label={label} value={value} onChange={onChange} options={modes.map((m) => ({ value: m, label: t(`catalogPdf.modes.${m}`) }))} />;
}

/** Upload an image to the catalog bucket and hand back its URL. */
function ImageUpload({ value, onChange, label }: { value: string; onChange: (url: string) => void; label: string }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  async function pick(file: File | undefined) {
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 8 * 1024 * 1024) return toast.error(t('catalogPdf.errors.image'));
    setBusy(true);
    try {
      const res = await uploadFile(CATALOG_BUCKET, file, { folder: 'catalog-pdf' });
      onChange(res.url);
    } catch {
      toast.error(t('catalogPdf.errors.upload'));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="flex items-center gap-3">
      {value ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={value} alt="" className="border-border size-16 rounded-md border object-contain" />
      ) : (
        <span className="border-border bg-muted flex size-16 items-center justify-center rounded-md border border-dashed">
          <ImagePlus className="text-muted-foreground size-5" aria-hidden />
        </span>
      )}
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" aria-label={label} onChange={(e) => void pick(e.target.files?.[0])} />
      <Button type="button" variant="outline" size="sm" onClick={() => input.current?.click()} disabled={busy}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" />} {value ? t('catalogPdf.changeImage') : label}
      </Button>
      {value && (
        <Button type="button" variant="ghost" size="sm" onClick={() => onChange('')} aria-label={t('catalogPdf.remove')}>
          <Trash2 className="size-4" />
        </Button>
      )}
    </div>
  );
}

function DesignTab({ cfg, set, patch, hasLogo }: { cfg: CatalogPdfConfig; set: SetFn; patch: PatchFn; hasLogo: boolean }) {
  const { t } = useI18n();
  return (
    <>
      <Section title={t('catalogPdf.design.title')}>
        <div className="grid grid-cols-3 gap-2">
          {PDF_DESIGNS.map((d) => {
            const s = DESIGN_SWATCH[d];
            const on = cfg.design === d;
            return (
              <button key={d} onClick={() => set('design', d)} aria-pressed={on} className={cn('rounded-xl border p-2 text-left', on ? 'border-primary ring-primary/30 ring-2' : 'border-border hover:bg-muted')}>
                <div className="aspect-[3/4] overflow-hidden rounded-md border p-1.5" style={{ background: s.page }}>
                  <div className="mb-1 h-1.5 rounded-sm" style={{ background: s.accent }} />
                  <div className="grid grid-cols-2 gap-1">
                    {[0, 1, 2, 3].map((i) => (
                      <div key={i} className="h-8 rounded-sm" style={{ background: s.card }} />
                    ))}
                  </div>
                </div>
                <p className={cn('mt-1.5 text-xs font-semibold', s.serif && 'font-serif italic')}>{t(`catalogPdf.design.names.${d}`)}</p>
                <p className="text-muted-foreground text-[11px] leading-tight">{t(`catalogPdf.design.descs.${d}`)}</p>
              </button>
            );
          })}
        </div>
      </Section>

      <Section title={t('catalogPdf.layout.title')} hint={t('catalogPdf.layout.hint')}>
        <Choice label={t('catalogPdf.layout.title')} value={cfg.layout} onChange={(v) => set('layout', v)} options={PDF_LAYOUTS.map((l) => ({ value: l, label: l === 'list' ? t('catalogPdf.layout.list') : l }))} />
      </Section>

      <Section title={t('catalogPdf.color.title')}>
        <div className="flex flex-wrap items-center gap-3">
          <ModeChoice label={t('catalogPdf.color.title')} value={cfg.color.mode} onChange={(m) => patch('color', { mode: m as 'auto' | 'custom' })} none={false} />
          {cfg.color.mode === 'custom' && <input type="color" value={cfg.color.value} onChange={(e) => patch('color', { value: e.target.value })} aria-label={t('catalogPdf.color.title')} className="border-border h-9 w-14 cursor-pointer rounded-md border" />}
        </div>
      </Section>

      <Section title={t('catalogPdf.logo.title')} hint={cfg.logo.mode === 'auto' && !hasLogo ? t('catalogPdf.logo.noLogo') : undefined}>
        <ModeChoice label={t('catalogPdf.logo.title')} value={cfg.logo.mode} onChange={(m) => patch('logo', { mode: m })} />
        {cfg.logo.mode === 'custom' && <ImageUpload label={t('catalogPdf.logo.upload')} value={cfg.logo.url} onChange={(url) => patch('logo', { url })} />}
      </Section>

      <Section title={t('catalogPdf.background.title')}>
        <Choice
          label={t('catalogPdf.background.title')}
          value={cfg.background.mode}
          onChange={(m) => patch('background', { mode: m })}
          options={(['design', 'color', 'image'] as const).map((m) => ({ value: m, label: t(`catalogPdf.background.${m}`) }))}
        />
        {cfg.background.mode === 'color' && <input type="color" value={cfg.background.color} onChange={(e) => patch('background', { color: e.target.value })} aria-label={t('catalogPdf.background.title')} className="border-border h-9 w-14 cursor-pointer rounded-md border" />}
        {cfg.background.mode === 'image' && (
          <>
            <ImageUpload label={t('catalogPdf.background.upload')} value={cfg.background.image} onChange={(image) => patch('background', { image })} />
            <p className="text-muted-foreground text-xs">{t('catalogPdf.background.imageHint')}</p>
          </>
        )}
      </Section>
    </>
  );
}

function ProductsTab({ cfg, setup, patch, setItem }: { cfg: CatalogPdfConfig; setup: Setup; patch: PatchFn; setItem: (id: string, v: Partial<ItemOptions>) => void }) {
  const { t } = useI18n();
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const p = cfg.products;
  const catName = useMemo(() => new Map(setup.categories.map((c) => [c.id, c.name])), [setup.categories]);
  const inScope = (x: PickProduct) => (p.scope === 'all' ? true : p.scope === 'categories' ? !!x.category_id && p.category_ids.includes(x.category_id) : p.ids.includes(x.id));
  const list = setup.products.filter((x) => !q.trim() || x.name.toLowerCase().includes(q.trim().toLowerCase()));
  const toggleId = (id: string) => patch('products', { ids: p.ids.includes(id) ? p.ids.filter((x) => x !== id) : [...p.ids, id] });
  const toggleCat = (id: string) => patch('products', { category_ids: p.category_ids.includes(id) ? p.category_ids.filter((x) => x !== id) : [...p.category_ids, id] });

  return (
    <>
      <Section title={t('catalogPdf.products.which')}>
        <Choice label={t('catalogPdf.products.which')} value={p.scope} onChange={(scope) => patch('products', { scope })} options={(['all', 'categories', 'selected'] as const).map((s) => ({ value: s, label: t(`catalogPdf.products.scope.${s}`) }))} />
        {p.scope === 'categories' && (
          <div className="flex flex-wrap gap-1.5">
            {setup.categories.length === 0 && <p className="text-muted-foreground text-xs">{t('catalogPdf.products.noCategories')}</p>}
            {setup.categories.map((c) => (
              <button key={c.id} onClick={() => toggleCat(c.id)} aria-pressed={p.category_ids.includes(c.id)} className={cn('rounded-full border px-3 py-1 text-xs', p.category_ids.includes(c.id) ? 'border-primary bg-primary/10' : 'border-border text-muted-foreground')}>
                {c.name}
              </button>
            ))}
          </div>
        )}
        <div className="space-y-2 pt-1">
          <label className="flex items-center justify-between gap-3 text-sm">
            {t('catalogPdf.products.onlyInStock')}
            <Switch checked={p.only_in_stock} onCheckedChange={(v) => patch('products', { only_in_stock: !!v })} />
          </label>
          {p.scope !== 'selected' && (
            <label className="flex items-center justify-between gap-3 text-sm">
              {t('catalogPdf.products.group')}
              <Switch checked={p.group_by_category} onCheckedChange={(v) => patch('products', { group_by_category: !!v })} />
            </label>
          )}
        </div>
      </Section>

      <Section title={t('catalogPdf.products.customize')} hint={p.scope === 'selected' ? t('catalogPdf.products.selectedHint') : t('catalogPdf.products.customizeHint')}>
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('catalogPdf.products.search')} aria-label={t('catalogPdf.products.search')} />
        <ul className="divide-border divide-y rounded-lg border">
          {list.length === 0 && <li className="text-muted-foreground p-3 text-sm">{t('catalogPdf.products.none')}</li>}
          {list.slice(0, 300).map((x) => {
            const item = cfg.items[x.id] ?? {};
            const main = item.image && x.images.includes(item.image) ? item.image : x.images[0];
            const open = editing === x.id;
            return (
              <li key={x.id} className={cn('p-2', !inScope(x) && 'opacity-50')}>
                <div className="flex items-center gap-2">
                  {p.scope === 'selected' && (
                    <input type="checkbox" checked={p.ids.includes(x.id)} onChange={() => toggleId(x.id)} aria-label={x.name} className="accent-primary size-4" />
                  )}
                  {main ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={main} alt="" className="size-10 shrink-0 rounded object-cover" />
                  ) : (
                    <span className="bg-muted size-10 shrink-0 rounded" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{x.name}</p>
                    <p className="text-muted-foreground truncate text-xs">
                      {x.category_id ? catName.get(x.category_id) : '—'}
                      {Object.keys(item).length > 0 && <span className="text-primary"> · {t('catalogPdf.products.customized')}</span>}
                    </p>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => setEditing(open ? null : x.id)} aria-expanded={open}>
                    {open ? t('catalogPdf.products.done') : t('catalogPdf.products.edit')}
                  </Button>
                </div>
                {open && <ItemEditor product={x} item={item} layout={cfg.layout} onChange={(v) => setItem(x.id, v)} />}
              </li>
            );
          })}
        </ul>
        {list.length > 300 && <p className="text-muted-foreground text-xs">{t('catalogPdf.products.more', { n: list.length - 300 })}</p>}
      </Section>
    </>
  );
}

/** One product's choices: main photo, extra photos, note and custom fields. */
function ItemEditor({ product, item, layout, onChange }: { product: PickProduct; item: ItemOptions; layout: CatalogPdfConfig['layout']; onChange: (v: Partial<ItemOptions>) => void }) {
  const { t } = useI18n();
  const main = item.image && product.images.includes(item.image) ? item.image : product.images[0];
  const gallery = item.gallery ?? [];
  const fields = item.fields ?? [];
  const extras = roomForExtras(layout);
  return (
    <div className="bg-muted/40 mt-2 space-y-4 rounded-lg p-3">
      {product.images.length > 1 && (
        <div className="space-y-1.5">
          <Label>{t('catalogPdf.item.mainImage')}</Label>
          <div className="flex flex-wrap gap-2">
            {product.images.map((u) => (
              <button key={u} onClick={() => onChange({ image: u, gallery: gallery.filter((g) => g !== u) })} aria-pressed={u === main} className={cn('relative size-14 overflow-hidden rounded-md border-2', u === main ? 'border-primary' : 'border-transparent')}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={u} alt="" className="size-full object-cover" />
                {u === main && <Check className="bg-primary text-primary-foreground absolute top-0.5 right-0.5 size-3.5 rounded-full p-0.5" aria-hidden />}
              </button>
            ))}
          </div>
        </div>
      )}
      {product.images.length > 1 && (
        <div className="space-y-1.5">
          <Label>{t('catalogPdf.item.gallery', { n: MAX_GALLERY })}</Label>
          {layout !== '1' && <p className="text-muted-foreground text-xs">{t('catalogPdf.item.galleryHint')}</p>}
          <div className="flex flex-wrap gap-2">
            {product.images
              .filter((u) => u !== main)
              .map((u) => {
                const on = gallery.includes(u);
                return (
                  <button
                    key={u}
                    disabled={!on && gallery.length >= MAX_GALLERY}
                    onClick={() => onChange({ gallery: on ? gallery.filter((g) => g !== u) : [...gallery, u] })}
                    aria-pressed={on}
                    className={cn('relative size-14 overflow-hidden rounded-md border-2 disabled:opacity-40', on ? 'border-primary' : 'border-transparent')}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={u} alt="" className="size-full object-cover" />
                    {on && <Check className="bg-primary text-primary-foreground absolute top-0.5 right-0.5 size-3.5 rounded-full p-0.5" aria-hidden />}
                  </button>
                );
              })}
          </div>
        </div>
      )}
      {!extras && <p className="text-muted-foreground text-xs">{t('catalogPdf.item.extrasHint')}</p>}
      <div className={cn('space-y-1.5', !extras && 'opacity-60')}>
        <Label htmlFor={`note-${product.id}`}>{t('catalogPdf.item.note')}</Label>
        <Textarea id={`note-${product.id}`} rows={2} maxLength={2000} value={item.note ?? ''} onChange={(e) => onChange({ note: e.target.value })} placeholder={t('catalogPdf.item.notePlaceholder')} />
      </div>
      <div className={cn('space-y-1.5', !extras && 'opacity-60')}>
        <Label>{t('catalogPdf.item.fields')}</Label>
        {fields.map((f, i) => (
          <div key={i} className="flex gap-2">
            <Input value={f.label} maxLength={60} placeholder={t('catalogPdf.item.fieldLabel')} aria-label={t('catalogPdf.item.fieldLabel')} onChange={(e) => onChange({ fields: fields.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} className="w-2/5" />
            <Input value={f.value} maxLength={300} placeholder={t('catalogPdf.item.fieldValue')} aria-label={t('catalogPdf.item.fieldValue')} onChange={(e) => onChange({ fields: fields.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)) })} />
            <Button variant="ghost" size="sm" onClick={() => onChange({ fields: fields.filter((_, j) => j !== i) })} aria-label={t('catalogPdf.remove')}>
              <Trash2 className="size-4" />
            </Button>
          </div>
        ))}
        {fields.length < MAX_FIELDS && (
          <Button variant="outline" size="sm" onClick={() => onChange({ fields: [...fields, { label: '', value: '' }] })}>
            <Plus className="size-4" /> {t('catalogPdf.item.addField')}
          </Button>
        )}
      </div>
    </div>
  );
}

function ContentTab({ cfg, patch }: { cfg: CatalogPdfConfig; patch: PatchFn }) {
  const { t } = useI18n();
  return (
    <Section title={t('catalogPdf.content.title')} hint={t('catalogPdf.content.hint')}>
      <div className="divide-border divide-y rounded-lg border">
        {SHOW_FIELDS.map((f) => (
          <label key={f} className={cn('flex items-center justify-between gap-3 px-3 py-2.5 text-sm', f === 'compare_at' && !cfg.show.price && 'opacity-50')}>
            {t(`catalogPdf.content.fields.${f}`)}
            <Switch checked={cfg.show[f]} disabled={f === 'compare_at' && !cfg.show.price} onCheckedChange={(v) => patch('show', { [f]: !!v } as Partial<CatalogPdfConfig['show']>)} />
          </label>
        ))}
      </div>
    </Section>
  );
}

function TextsTab({ cfg, set, patch }: { cfg: CatalogPdfConfig; set: SetFn; patch: PatchFn }) {
  const { t } = useI18n();
  return (
    <>
      <Section title={t('catalogPdf.texts.cover')} hint={t('catalogPdf.texts.coverHint')}>
        <ModeChoice label={t('catalogPdf.texts.cover')} value={cfg.cover.mode} onChange={(m) => patch('cover', { mode: m })} />
        {cfg.cover.mode === 'custom' && (
          <div className="space-y-2">
            <Input value={cfg.cover.title} maxLength={120} onChange={(e) => patch('cover', { title: e.target.value })} placeholder={t('catalogPdf.texts.coverTitle')} aria-label={t('catalogPdf.texts.coverTitle')} />
            <Input value={cfg.cover.subtitle} maxLength={300} onChange={(e) => patch('cover', { subtitle: e.target.value })} placeholder={t('catalogPdf.texts.coverSubtitle')} aria-label={t('catalogPdf.texts.coverSubtitle')} />
          </div>
        )}
      </Section>
      <Section title={t('catalogPdf.texts.header')} hint={t('catalogPdf.texts.headerHint')}>
        <ModeChoice label={t('catalogPdf.texts.header')} value={cfg.header.mode} onChange={(m) => patch('header', { mode: m })} />
        {cfg.header.mode === 'custom' && <Input value={cfg.header.text} maxLength={160} onChange={(e) => patch('header', { text: e.target.value })} aria-label={t('catalogPdf.texts.header')} />}
      </Section>
      <Section title={t('catalogPdf.texts.footer')} hint={t('catalogPdf.texts.footerHint')}>
        <ModeChoice label={t('catalogPdf.texts.footer')} value={cfg.footer.mode} onChange={(m) => patch('footer', { mode: m })} />
        {cfg.footer.mode === 'custom' && <Input value={cfg.footer.text} maxLength={300} onChange={(e) => patch('footer', { text: e.target.value })} aria-label={t('catalogPdf.texts.footer')} />}
        <label className="flex items-center justify-between gap-3 text-sm">
          {t('catalogPdf.texts.pageNumbers')}
          <Switch checked={cfg.footer.page_numbers} onCheckedChange={(v) => patch('footer', { page_numbers: !!v })} />
        </label>
      </Section>
      <Section title={t('catalogPdf.texts.intro')} hint={t('catalogPdf.texts.introHint')}>
        <Textarea rows={4} maxLength={2000} value={cfg.intro} onChange={(e) => set('intro', e.target.value)} aria-label={t('catalogPdf.texts.intro')} />
      </Section>
      <Section title={t('catalogPdf.texts.outro')} hint={t('catalogPdf.texts.outroHint')}>
        <Textarea rows={4} maxLength={2000} value={cfg.outro} onChange={(e) => set('outro', e.target.value)} aria-label={t('catalogPdf.texts.outro')} />
      </Section>
    </>
  );
}

/** Which PDF is the catalog (built or uploaded) and whether the AI agent sends it. */
function FileTab({ setup, onChanged }: { setup: Setup; onChanged: () => Promise<void> }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const f = setup.file;

  async function call(kind: string, init: RequestInit, ok?: string) {
    setBusy(kind);
    try {
      const res = await fetch('/api/catalog/pdf/file', init);
      if (!res.ok) {
        const code = ((await res.json().catch(() => ({}))) as { error?: string }).error;
        toast.error(t(code === 'pdf_only' ? 'catalogPdf.errors.pdfOnly' : code === 'file_too_large' ? 'catalogPdf.errors.pdfSize' : 'catalogPdf.errors.file'));
        return;
      }
      await onChanged();
      if (ok) toast.success(ok);
    } catch {
      toast.error(t('catalogPdf.errors.file'));
    } finally {
      setBusy(null);
    }
  }
  const patchFile = (body: Partial<Pick<FileInfo, 'source' | 'agent'>>) => call('patch', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  function pick(file: File | undefined) {
    if (input.current) input.current.value = '';
    if (!file) return;
    if (file.type && file.type !== 'application/pdf') return toast.error(t('catalogPdf.errors.pdfOnly'));
    if (file.size > MAX_PDF_MB * 1024 * 1024) return toast.error(t('catalogPdf.errors.pdfSize'));
    const form = new FormData();
    form.set('file', file);
    void call('upload', { method: 'POST', body: form }, t('catalogPdf.file.uploaded'));
  }

  return (
    <>
      <Section title={t('catalogPdf.file.source')} hint={t('catalogPdf.file.sourceHint')}>
        <Choice
          label={t('catalogPdf.file.source')}
          value={f.source}
          onChange={(source) => {
            if (source === 'upload' && !f.upload) return input.current?.click();
            void patchFile({ source });
          }}
          options={(['design', 'upload'] as const).map((v) => ({ value: v, label: t(`catalogPdf.file.${v}`) }))}
        />
      </Section>

      <Section title={t('catalogPdf.file.uploadTitle')} hint={t('catalogPdf.file.uploadHint')}>
        <input ref={input} type="file" accept="application/pdf,.pdf" className="hidden" aria-label={t('catalogPdf.file.uploadButton')} onChange={(e) => pick(e.target.files?.[0])} />
        {f.upload ? (
          <div className="border-border flex flex-wrap items-center gap-2 rounded-lg border p-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{f.upload.name}</p>
              <p className="text-muted-foreground text-xs">{(f.upload.size / 1024 / 1024).toFixed(1)} MB</p>
            </div>
            <Button variant="ghost" size="sm" render={<a href={f.upload.url} target="_blank" rel="noopener noreferrer" />}>
              <ExternalLink className="size-4" /> {t('catalogPdf.file.view')}
            </Button>
            <Button variant="outline" size="sm" onClick={() => input.current?.click()} disabled={!!busy}>
              {busy === 'upload' ? <Loader2 className="size-4 animate-spin" /> : <FileUp className="size-4" />} {t('catalogPdf.file.replace')}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => void call('delete', { method: 'DELETE' }, t('catalogPdf.file.deleted'))} disabled={!!busy} aria-label={t('catalogPdf.file.delete')}>
              {busy === 'delete' ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
            </Button>
          </div>
        ) : (
          <Button variant="outline" onClick={() => input.current?.click()} disabled={!!busy}>
            {busy === 'upload' ? <Loader2 className="size-4 animate-spin" /> : <FileUp className="size-4" />} {t('catalogPdf.file.uploadButton')}
          </Button>
        )}
      </Section>

      <Section title={t('catalogPdf.file.agentTitle')}>
        {setup.store.enabled ? (
          <p className="text-muted-foreground text-sm">{t('catalogPdf.file.agentStore', { url: setup.store.url })}</p>
        ) : (
          <>
            <label className="flex items-center justify-between gap-3 text-sm">
              {t('catalogPdf.file.agentSwitch')}
              <Switch checked={f.agent} disabled={!!busy} onCheckedChange={(v) => void patchFile({ agent: !!v })} />
            </label>
            <p className="text-muted-foreground text-xs">{t('catalogPdf.file.agentHint')}</p>
          </>
        )}
      </Section>
    </>
  );
}

function PaymentsTab({ cfg, patch, count }: { cfg: CatalogPdfConfig; patch: PatchFn; count: number }) {
  const { t } = useI18n();
  return (
    <Section title={t('catalogPdf.payments.title')} hint={cfg.payments.mode === 'auto' ? (count ? t('catalogPdf.payments.autoHint', { n: count }) : t('catalogPdf.payments.noneConfigured')) : undefined}>
      <ModeChoice label={t('catalogPdf.payments.title')} value={cfg.payments.mode} onChange={(m) => patch('payments', { mode: m })} />
      {cfg.payments.mode === 'auto' && (
        <label className="flex items-center justify-between gap-3 text-sm">
          {t('catalogPdf.payments.qr')}
          <Switch checked={cfg.payments.qr} onCheckedChange={(v) => patch('payments', { qr: !!v })} />
        </label>
      )}
      {cfg.payments.mode === 'custom' && <Textarea rows={5} maxLength={2000} value={cfg.payments.text} onChange={(e) => patch('payments', { text: e.target.value })} placeholder={t('catalogPdf.payments.placeholder')} aria-label={t('catalogPdf.payments.title')} />}
    </Section>
  );
}
