'use client';

import { useEffect, useRef } from 'react';
import { useWorkspace } from '@/hooks/use-workspace';
import { useT } from '@/i18n/client';
import { MANAGE_SECTIONS, SECTION_GROUPS, availableSections, type SectionGroup, type SectionKey } from '@/lib/workspace/sections';
import { cn } from '@/lib/utils';

/** A checkbox that can show "some ticked" (indeterminate). */
function TriCheckbox({ checked, mixed, onChange, label, strong }: { checked: boolean; mixed?: boolean; onChange: (v: boolean) => void; label: string; strong?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = !!mixed && !checked;
  }, [mixed, checked]);
  return (
    <label className={cn('flex cursor-pointer items-center gap-2 text-sm', strong ? 'font-medium text-foreground' : 'text-foreground/90')}>
      <input
        ref={ref}
        type="checkbox"
        className="size-4 accent-primary"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      {label}
    </label>
  );
}

/**
 * The panel sections an agent may open, grouped by module, with "Everything"
 * and a select-all per group. Only the sections this business has are shown.
 */
export function SectionPicker({ value, onChange }: { value: Set<SectionKey>; onChange: (next: Set<SectionKey>) => void }) {
  const t = useT();
  const { modules, label } = useWorkspace();
  const available = availableSections(modules);

  const name = (s: SectionKey) =>
    s === 'bookings' ? label('bookingPlural') : s === 'catalog' ? label(modules.products ? 'productPlural' : 'servicePlural') : t(`team.sections.${s}`);

  const allOn = available.every((s) => value.has(s));
  const set = (keys: readonly SectionKey[], on: boolean) => {
    const next = new Set(value);
    for (const k of keys) if (on) next.add(k); else next.delete(k);
    onChange(next);
  };

  return (
    <div className="space-y-3">
      <TriCheckbox strong label={t('team.all')} checked={allOn} mixed={value.size > 0} onChange={(on) => set(available, on)} />
      <div className="grid gap-3 sm:grid-cols-2">
        {(Object.keys(SECTION_GROUPS) as SectionGroup[]).map((g) => {
          const keys = SECTION_GROUPS[g].filter((s) => available.includes(s));
          if (keys.length === 0) return null;
          const on = keys.filter((k) => value.has(k)).length;
          return (
            <fieldset key={g} className="space-y-2 rounded-md border border-border p-3">
              <legend className="sr-only">{t(`team.groups.${g}`)}</legend>
              <TriCheckbox strong label={t(`team.groups.${g}`)} checked={on === keys.length} mixed={on > 0} onChange={(v) => set(keys, v)} />
              {g === 'settings' && <p className="text-xs text-muted-foreground">{t('team.settingsHint')}</p>}
              <div className="space-y-1.5 ps-6">
                {keys.map((k) => (
                  <TriCheckbox key={k} label={name(k)} checked={value.has(k)} onChange={(v) => set([k], v)} />
                ))}
              </div>
            </fieldset>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground">{t('team.accessAlways')}</p>
    </div>
  );
}

const isManage = (s: SectionKey) => MANAGE_SECTIONS.includes(s);

/**
 * What to send: null when every section this business has is ticked and no
 * setting (= see everything, future sections too; settings are never implied).
 */
export function sectionsPayload(value: Set<SectionKey>, modules: Partial<Record<string, boolean>>): SectionKey[] | null {
  const available = availableSections(modules);
  const views = available.filter((s) => !isManage(s));
  if (views.every((s) => value.has(s)) && !MANAGE_SECTIONS.some((s) => value.has(s))) return null;
  return available.filter((s) => value.has(s));
}

/** The picker's starting state for a stored list (null = every section, no settings). */
export function initialSections(stored: SectionKey[] | null | undefined, modules: Partial<Record<string, boolean>>): Set<SectionKey> {
  return new Set(stored ?? availableSections(modules).filter((s) => !isManage(s)));
}
