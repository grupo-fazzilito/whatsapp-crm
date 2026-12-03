'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, CheckCircle2, Download, FileUp, Loader2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/i18n/client';
import {
  buildCsvAudience,
  CSV_EXAMPLE,
  CSV_MAX_BYTES,
  CSV_MAX_ROWS,
  type CsvAudienceResult,
  type CsvRecipient,
} from '@/lib/broadcasts/audience-model';

interface Props {
  rows: CsvRecipient[] | undefined;
  onChange: (rows: CsvRecipient[] | undefined, columns: string[] | undefined) => void;
  /** Free plan: recipients left this month (null: no limit / unknown). */
  remaining: number | null;
}

/** Reads a file as UTF-8, falling back to Windows-1252 (Excel's "CSV" on Windows). */
async function readText(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buf);
  } catch {
    return new TextDecoder('windows-1252').decode(buf);
  }
}

/** Step 2, «Subir CSV»: pick a file or paste numbers, see what's valid, keep the recipients. */
export function CsvAudiencePanel({ rows, onChange, remaining }: Props) {
  const { t, locale } = useI18n();
  const nf = new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'es-PE');
  const fileRef = useRef<HTMLInputElement>(null);
  const pasteId = useId();
  const [fileName, setFileName] = useState<string | null>(null);
  const [paste, setPaste] = useState('');
  const [result, setResult] = useState<CsvAudienceResult | null>(null);
  const [reading, setReading] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  function apply(text: string) {
    const r = buildCsvAudience(text, { country: 'PE', maxRows: CSV_MAX_ROWS });
    setResult(r);
    onChange(r.error || !r.rows.length ? undefined : r.rows, r.error ? undefined : r.columns);
  }

  async function pickFile(files: FileList | null) {
    const f = files?.[0];
    if (fileRef.current) fileRef.current.value = '';
    if (!f) return;
    setFileError(null);
    if (f.size > CSV_MAX_BYTES) {
      setFileError(t('bc.csv.tooBig', { mb: CSV_MAX_BYTES / 1024 / 1024 }));
      return;
    }
    setReading(true);
    try {
      const text = await readText(f);
      setFileName(f.name);
      setPaste('');
      apply(text);
    } catch {
      setFileError(t('bc.csv.readError'));
    } finally {
      setReading(false);
    }
  }

  // Pasted text is parsed as the user types (debounced).
  useEffect(() => {
    if (fileName || !paste.trim()) return;
    const id = setTimeout(() => apply(paste), 300);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- apply only depends on the text
  }, [paste, fileName]);

  function clear() {
    setFileName(null);
    setPaste('');
    setResult(null);
    setFileError(null);
    onChange(undefined, undefined);
  }

  function downloadExample() {
    const url = URL.createObjectURL(new Blob(['﻿' + CSV_EXAMPLE], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = t('bc.csv.exampleFile');
    a.click();
    URL.revokeObjectURL(url);
  }

  const valid = rows?.length ?? 0;
  const overQuota = remaining !== null && valid > remaining;

  return (
    <div className="space-y-4 rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-foreground">{t('bc.csv.title')}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{t('bc.csv.help', { max: nf.format(CSV_MAX_ROWS) })}</p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={downloadExample}>
          <Download className="size-4" aria-hidden /> {t('bc.csv.example')}
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" size="sm" disabled={reading} onClick={() => fileRef.current?.click()}>
          {reading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <FileUp className="size-4" aria-hidden />}
          {t('bc.csv.pick')}
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept=".csv,.txt,text/csv,text/plain"
          className="hidden"
          aria-label={t('bc.csv.pick')}
          onChange={(e) => void pickFile(e.target.files)}
        />
        {fileName && (
          <span className="inline-flex items-center gap-1 rounded-full border border-border bg-muted px-2.5 py-1 text-xs text-foreground">
            {fileName}
          </span>
        )}
        {(fileName || paste || result) && (
          <Button type="button" variant="ghost" size="sm" onClick={clear}>
            <X className="size-4" aria-hidden /> {t('bc.csv.clear')}
          </Button>
        )}
      </div>
      {fileError && <p className="text-xs text-red-600 dark:text-red-400">{fileError}</p>}

      {!fileName && (
        <div className="space-y-1">
          <label htmlFor={pasteId} className="block text-xs font-medium text-muted-foreground">
            {t('bc.csv.pasteLabel')}
          </label>
          <textarea
            id={pasteId}
            rows={4}
            value={paste}
            onChange={(e) => {
              setPaste(e.target.value);
              if (!e.target.value.trim()) {
                setResult(null);
                onChange(undefined, undefined);
              }
            }}
            placeholder={t('bc.csv.pastePlaceholder')}
            className="w-full rounded-lg border border-border bg-muted px-2.5 py-2 font-mono text-xs text-foreground outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary"
          />
        </div>
      )}

      <p className="text-xs text-muted-foreground">{t('bc.csv.consent')}</p>

      {!result && valid > 0 && (
        <p className="flex items-center gap-1.5 text-sm text-foreground">
          <CheckCircle2 className="size-4 text-primary" aria-hidden /> {t('bc.csv.loaded', { n: nf.format(valid) })}
        </p>
      )}

      {result?.error === 'too_many' && (
        <p className="flex items-center gap-2 text-sm text-red-600 dark:text-red-400">
          <AlertTriangle className="size-4 shrink-0" aria-hidden />
          {t('bc.csv.tooMany', { n: nf.format(result.total), max: nf.format(CSV_MAX_ROWS) })}
        </p>
      )}
      {result?.error === 'empty' && <p className="text-sm text-muted-foreground">{t('bc.csv.empty')}</p>}

      {result && !result.error && (
        <div className="space-y-3" aria-live="polite">
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 font-medium text-primary">
              <CheckCircle2 className="size-3.5" aria-hidden /> {t('bc.csv.valid', { n: nf.format(result.rows.length) })}
            </span>
            {result.invalid.length > 0 && (
              <span className="rounded-full bg-red-500/10 px-2.5 py-1 font-medium text-red-700 dark:text-red-300">
                {t('bc.csv.invalid', { n: nf.format(result.invalid.length) })}
              </span>
            )}
            {result.duplicates > 0 && (
              <span className="rounded-full bg-muted px-2.5 py-1 font-medium text-muted-foreground">
                {t('bc.csv.duplicates', { n: nf.format(result.duplicates) })}
              </span>
            )}
          </div>

          {result.rows.length > 0 && (
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full text-left text-xs">
                <caption className="sr-only">{t('bc.csv.previewCaption')}</caption>
                <thead className="bg-muted text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-2.5 py-1.5 font-medium">{t('bc.csv.phone')}</th>
                    <th scope="col" className="px-2.5 py-1.5 font-medium">{t('bc.csv.name')}</th>
                    {result.columns.map((c) => (
                      <th key={c} scope="col" className="px-2.5 py-1.5 font-medium">{c}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {result.rows.slice(0, 5).map((r) => (
                    <tr key={r.phone} className="border-t border-border">
                      <td className="px-2.5 py-1.5 font-mono text-foreground">{r.phone}</td>
                      <td className="px-2.5 py-1.5 text-foreground">{r.name || '—'}</td>
                      {result.columns.map((c) => (
                        <td key={c} className="px-2.5 py-1.5 text-foreground">{r.fields?.[c] || '—'}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              {result.rows.length > 5 && (
                <p className="border-t border-border px-2.5 py-1.5 text-xs text-muted-foreground">
                  {t('bc.csv.more', { n: nf.format(result.rows.length - 5) })}
                </p>
              )}
            </div>
          )}

          {result.columns.length > 0 && (
            <p className="text-xs text-muted-foreground">{t('bc.csv.columnsHint', { list: result.columns.join(', ') })}</p>
          )}

          {result.invalid.length > 0 && (
            <details className="rounded-lg border border-border p-2.5 text-xs">
              <summary className="cursor-pointer font-medium text-foreground">{t('bc.csv.invalidTitle')}</summary>
              <ul className="mt-2 space-y-0.5 text-muted-foreground">
                {result.invalid.slice(0, 50).map((r) => (
                  <li key={r.line}>
                    {t('bc.csv.line', { n: r.line })}: {r.value ? <span className="font-mono">{r.value}</span> : null}{' '}
                    — {t(`bc.csv.reason.${r.reason}`)}
                  </li>
                ))}
                {result.invalid.length > 50 && <li>{t('bc.csv.more', { n: nf.format(result.invalid.length - 50) })}</li>}
              </ul>
            </details>
          )}

          {overQuota && (
            <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs text-foreground">
              {t('bc.csv.overQuota', { n: nf.format(valid), remaining: nf.format(remaining ?? 0) })}{' '}
              <Link href="/settings?tab=invoicing&plan=1" className="font-medium text-primary hover:underline">
                {t('bc.limit.upgrade')}
              </Link>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
