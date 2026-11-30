'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Copy, ExternalLink, HelpCircle, Loader2, PlugZap, Undo2, Unplug } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import { api } from '@/components/business/api';

interface Connection {
  id: string;
  client_name: string;
  created_at: string;
  last_used_at: string | null;
  user: { name: string; email: string } | null;
}

interface Activity {
  id: string;
  client_name: string;
  tool: string;
  summary: string;
  undoable: boolean;
  undone_at: string | null;
  created_at: string;
}

/** Settings → Integrations: the MCP connector (URL, connected apps, change log with undo). */
export function McpCard() {
  const { t, locale } = useI18n();
  const [url, setUrl] = useState('');
  const [connections, setConnections] = useState<Connection[] | null>(null);
  const [activity, setActivity] = useState<Activity[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [help, setHelp] = useState(false);
  const [revoking, setRevoking] = useState<Connection | null>(null);
  const [undoing, setUndoing] = useState<string | null>(null);
  const fmt = new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'es-PE', { dateStyle: 'medium', timeStyle: 'short' });

  const load = useCallback(async () => {
    try {
      const [c, a] = await Promise.all([
        api<{ mcp_url: string; connections: Connection[] }>('/api/integrations/mcp/connections'),
        api<{ activity: Activity[] }>('/api/integrations/mcp/activity'),
      ]);
      setUrl(c.mcp_url);
      setConnections(c.connections);
      setActivity(a.activity);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    void load();
  }, [load]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      toast.success(t('mcp.card.copied'));
    } catch {
      toast.error(t('integrations.common.error'));
    }
  }

  async function revoke(c: Connection) {
    try {
      await api(`/api/integrations/mcp/connections/${c.id}`, { method: 'DELETE' });
      toast.success(t('mcp.card.revoked', { app: c.client_name }));
      await load();
    } catch {
      toast.error(t('integrations.common.error'));
    }
  }

  async function undo(a: Activity) {
    setUndoing(a.id);
    try {
      await api(`/api/integrations/mcp/activity/${a.id}/undo`, { method: 'POST' });
      toast.success(t('mcp.card.undone'));
      await load();
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      toast.error(code === 'gone' ? t('mcp.card.undoGone') : t('integrations.common.error'));
    } finally {
      setUndoing(null);
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <CardTitle className="flex items-center gap-2">
            <PlugZap className="size-5 text-primary" aria-hidden />
            {t('mcp.card.title')}
          </CardTitle>
          <CardDescription>{t('mcp.card.description')}</CardDescription>
        </div>
        <Button variant="outline" className="shrink-0" onClick={() => setHelp(true)}>
          <HelpCircle className="size-4" aria-hidden />
          {t('mcp.card.howTo')}
        </Button>
      </CardHeader>
      <CardContent className="space-y-6">
        {failed && <p role="alert" className="text-sm text-destructive">{t('integrations.common.error')}</p>}

        <div className="space-y-1.5">
          <p className="text-sm font-medium text-foreground">{t('mcp.card.urlLabel')}</p>
          <div className="flex gap-2">
            <code className="min-w-0 flex-1 truncate rounded-md border border-border bg-muted px-3 py-2 font-mono text-xs text-foreground">{url || '…'}</code>
            <Button variant="outline" size="sm" onClick={copy} disabled={!url} aria-label={t('mcp.card.copy')}>
              <Copy className="size-4" aria-hidden />
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">{t('mcp.card.costs')}</p>
        </div>

        <section className="space-y-2">
          <h3 className="text-sm font-medium text-foreground">{t('mcp.card.connected')}</h3>
          {!connections ? (
            <Loader2 className="size-5 animate-spin text-muted-foreground" aria-label={t('integrations.common.loading')} />
          ) : connections.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted-foreground">{t('mcp.card.noConnections')}</p>
          ) : (
            <ul className="divide-y divide-border rounded-lg border border-border">
              {connections.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center gap-3 p-3 sm:flex-nowrap">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-foreground">{c.client_name}</p>
                    <p className="text-xs text-muted-foreground">
                      {t('mcp.card.connectedBy', { who: c.user?.name || c.user?.email || '—', date: fmt.format(new Date(c.created_at)) })}
                      {' · '}
                      {t('mcp.card.lastUsed', { date: c.last_used_at ? fmt.format(new Date(c.last_used_at)) : t('integrations.common.never') })}
                    </p>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => setRevoking(c)}>
                    <Unplug className="size-4" aria-hidden />
                    {t('mcp.card.revoke')}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="space-y-2">
          <h3 className="text-sm font-medium text-foreground">{t('mcp.card.activity')}</h3>
          {!activity ? null : activity.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted-foreground">{t('mcp.card.noActivity')}</p>
          ) : (
            <ul className="max-h-96 divide-y divide-border overflow-y-auto rounded-lg border border-border">
              {activity.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center gap-3 p-3 sm:flex-nowrap">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-foreground">{a.summary}</p>
                    <p className="text-xs text-muted-foreground">
                      {a.client_name} · {fmt.format(new Date(a.created_at))}
                    </p>
                  </div>
                  {a.undone_at ? (
                    <Badge variant="outline">{t('mcp.card.undoneBadge')}</Badge>
                  ) : a.undoable ? (
                    <Button variant="outline" size="sm" onClick={() => undo(a)} disabled={undoing === a.id}>
                      {undoing === a.id ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Undo2 className="size-4" aria-hidden />}
                      {t('mcp.card.undo')}
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      </CardContent>

      <Dialog open={help} onOpenChange={setHelp}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t('mcp.help.title')}</DialogTitle>
            <DialogDescription>{t('mcp.help.intro')}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 text-sm text-muted-foreground">
            {(['claude', 'chatgpt', 'code', 'other'] as const).map((k) => (
              <div key={k} className="space-y-1">
                <p className="font-medium text-foreground">{t(`mcp.help.${k}.title`)}</p>
                <p>{t(`mcp.help.${k}.steps`)}</p>
                {k === 'code' && <code className="block break-all rounded-md bg-muted px-3 py-2 font-mono text-xs text-foreground">{`claude mcp add --transport http whasalia ${url}`}</code>}
              </div>
            ))}
            <div className="space-y-1 rounded-lg border border-border p-3">
              <p className="font-medium text-foreground">{t('mcp.help.safetyTitle')}</p>
              <p>{t('mcp.help.safety')}</p>
            </div>
            <a href={`/${locale === 'en' ? 'en' : 'es'}/api-docs#mcp`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-primary hover:underline">
              {t('mcp.help.docs')}
              <ExternalLink className="size-3.5" aria-hidden />
            </a>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmationDialog
        isOpen={!!revoking}
        onOpenChange={(o) => !o && setRevoking(null)}
        title={t('mcp.card.revokeTitle', { app: revoking?.client_name ?? '' })}
        description={t('mcp.card.revokeBody')}
        confirmText={t('mcp.card.revoke')}
        cancelText={t('mcp.card.cancel')}
        variant="destructive"
        onConfirm={async () => {
          if (revoking) await revoke(revoking);
          setRevoking(null);
        }}
      />
    </Card>
  );
}
