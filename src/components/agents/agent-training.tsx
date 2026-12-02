'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import Link from 'next/link';
import { CheckCircle2, CircleDashed, EyeOff, Lightbulb, Loader2, Save } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import { useWorkspace } from '@/hooks/use-workspace';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import type { AiAgent } from './types';

export const MAX_TRAINING = 5000;

/** Business data the agent already reads from the system (GET /api/agents/[id]). */
export interface AgentKnowledge {
  profile: boolean;
  hours: number;
  services: number;
  staff: number;
  products: number;
  faqs: number;
}

interface KnowledgeRow {
  key: keyof AgentKnowledge;
  label: string;
  count: number | boolean;
  href: string;
  /** Skill the agent needs to read it (else it always does). */
  skill?: 'faq' | 'catalog';
}

/** Training context of an agent (≤ 5,000 characters). */
export function AgentTraining({
  agent,
  readOnly,
  placeholder,
  knowledge,
  onSaved,
}: {
  agent: AiAgent;
  readOnly: boolean;
  placeholder?: string;
  knowledge?: AgentKnowledge | null;
  onSaved: (agent: AiAgent) => void;
}) {
  const { t, locale } = useI18n();
  const { modules, label } = useWorkspace();
  const [activating, setActivating] = useState<string | null>(null);
  const initial = agent.training_context ?? '';
  const [value, setValue] = useState(initial);
  const [saving, setSaving] = useState(false);
  const nf = new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'es-PE');
  const over = value.length > MAX_TRAINING;
  const dirty = value !== initial;

  const save = async () => {
    if (over || readOnly) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/agents/${agent.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ training_context: value.trim() ? value : null }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ?? `HTTP ${res.status}`);
      onSaved(body.agent as AiAgent);
      toast.success(t('agents.training.saved'));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setSaving(false);
    }
  };

  // Turns on the skill the agent needs to read FAQs or the catalog.
  const activate = async (skill: 'faq' | 'catalog') => {
    setActivating(skill);
    try {
      const res = await fetch(`/api/agents/${agent.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ skills: [...agent.skills, skill] }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ?? `HTTP ${res.status}`);
      onSaved(body.agent as AiAgent);
      toast.success(t('agents.training.kActivated'));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setActivating(null);
    }
  };

  const rows: KnowledgeRow[] = knowledge
    ? [
        { key: 'profile', label: t('agents.training.k.profile'), count: knowledge.profile, href: '/business/setup?tab=profile' },
        { key: 'hours', label: t('agents.training.k.hours'), count: knowledge.hours, href: '/business/setup?tab=hours' },
        ...(modules.services ? [{ key: 'services' as const, label: label('servicePlural'), count: knowledge.services, href: '/business/services' }] : []),
        ...(modules.staff ? [{ key: 'staff' as const, label: label('staffPlural'), count: knowledge.staff, href: '/business/staff' }] : []),
        ...(modules.products ? [{ key: 'products' as const, label: label('productPlural'), count: knowledge.products, href: '/catalog', skill: 'catalog' as const }] : []),
        { key: 'faqs', label: t('agents.training.k.faqs'), count: knowledge.faqs, href: '/business/faqs', skill: 'faq' },
      ]
    : [];
  // Orders also read the catalog.
  const sees = (skill?: 'faq' | 'catalog') =>
    !skill || agent.skills.includes(skill) || (skill === 'catalog' && agent.skills.includes('orders'));

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="flex flex-col gap-3">
        <div>
          <label htmlFor="agent-training" className="text-base font-semibold text-foreground">
            {t('agents.training.title')}{' '}
            <span className="text-sm font-normal text-muted-foreground">({t('agents.training.optional')})</span>
          </label>
          <p id="agent-training-help" className="mt-1 text-sm text-muted-foreground">
            {t('agents.training.description')}
          </p>
        </div>
        <Textarea
          id="agent-training"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={placeholder || t('agents.training.placeholder')}
          readOnly={readOnly}
          rows={18}
          aria-describedby="agent-training-help agent-training-count"
          aria-invalid={over}
          className={cn('min-h-[380px] resize-y font-[inherit] leading-relaxed', over && 'border-destructive focus-visible:ring-destructive')}
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p id="agent-training-count" className={cn('text-xs tabular-nums', over ? 'font-semibold text-destructive' : 'text-muted-foreground')} aria-live="polite">
            {over ? t('agents.training.tooLong', { max: nf.format(MAX_TRAINING) }) : t('agents.training.counter', { n: nf.format(value.length), max: nf.format(MAX_TRAINING) })}
          </p>
          {!readOnly && (
            <div className="flex items-center gap-3">
              {dirty && <span className="text-xs text-muted-foreground">{t('agents.training.unsaved')}</span>}
              <Button onClick={save} disabled={saving || over || !dirty}>
                {saving ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />}
                {t('agents.training.save')}
              </Button>
            </div>
          )}
        </div>
      </div>
      <div className="flex flex-col gap-4">
      {rows.length > 0 && (
        <section aria-labelledby="agent-knowledge" className="flex flex-col gap-3 rounded-xl border border-border p-4 text-sm">
          <div>
            <h3 id="agent-knowledge" className="font-semibold text-foreground">{t('agents.training.fromSystem')}</h3>
            <p className="mt-1 text-xs text-muted-foreground">{t('agents.training.fromSystemHint')}</p>
          </div>
          <ul className="grid gap-2.5">
            {rows.map((r) => {
              const filled = typeof r.count === 'boolean' ? r.count : r.count > 0;
              const visible = sees(r.skill);
              return (
                <li key={r.key} className="flex items-start gap-2">
                  {!visible ? (
                    <EyeOff className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden />
                  ) : filled ? (
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden />
                  ) : (
                    <CircleDashed className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-foreground">{r.label}</p>
                    <p className="text-xs text-muted-foreground">
                      {!visible
                        ? t('agents.training.kHidden')
                        : typeof r.count === 'boolean'
                          ? r.count ? t('agents.training.kDone') : t('agents.training.kEmpty')
                          : r.count > 0 ? t('agents.training.kCount', { n: nf.format(r.count) }) : t('agents.training.kEmpty')}
                    </p>
                  </div>
                  {!visible && r.skill && !readOnly ? (
                    <Button size="sm" variant="outline" disabled={activating !== null} onClick={() => activate(r.skill!)}>
                      {activating === r.skill && <Loader2 className="size-3.5 animate-spin" aria-hidden />}
                      {t('agents.training.kActivate')}
                    </Button>
                  ) : (
                    !filled && !readOnly && (
                      <Link href={r.href} className="text-xs font-medium text-primary hover:underline">
                        {t('agents.training.kOpen')}
                      </Link>
                    )
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <aside className="flex flex-col gap-3 rounded-xl border border-border bg-muted/30 p-4 text-sm">
        <p className="flex items-center gap-2 font-semibold text-foreground">
          <Lightbulb className="size-4 text-primary" aria-hidden /> {t('agents.training.tips')}
        </p>
        <ul className="grid list-disc gap-2 pl-5 text-muted-foreground">
          <li>{t('agents.training.tip1')}</li>
          <li>{t('agents.training.tip2')}</li>
          <li>{t('agents.training.tip3')}</li>
        </ul>
        <p className="border-t border-border pt-3 text-xs text-muted-foreground">{t('agents.training.alsoUses')}</p>
      </aside>
      </div>
    </div>
  );
}
