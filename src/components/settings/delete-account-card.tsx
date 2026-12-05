'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Loader2, Trash2, TriangleAlert } from 'lucide-react';

import { authClient } from '@/lib/auth/client';
import { useI18n } from '@/i18n/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';

interface Business {
  id: string;
  name: string;
}

interface Preview {
  deleted: Business[];
  left: Business[];
  has_password: boolean;
}

/** Ajustes → Perfil → Zona de peligro: delete the account (2 days to change your mind). */
export function DeleteAccountCard() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ date: string; emailed: boolean } | null>(null);

  const word = t('deleteAccount.confirmWord');
  const valid = !!preview && typed.trim().toUpperCase() === word && (!preview.has_password || password.length > 0);

  const openModal = async () => {
    setOpen(true);
    setPreview(null);
    setLoadError(null);
    setPassword('');
    setTyped('');
    setDone(null);
    try {
      const res = await fetch('/api/me/delete-account');
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setLoadError(body?.error ?? t('deleteAccount.loadFailed'));
        return;
      }
      setPreview(body as Preview);
    } catch {
      setLoadError(t('deleteAccount.loadFailed'));
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    try {
      const res = await fetch('/api/me/delete-account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: preview?.has_password ? password : undefined, confirm: typed.trim() }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(body?.error ?? t('deleteAccount.failed'));
        return;
      }
      const date = new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'es-PE', { dateStyle: 'long', timeStyle: 'short', timeZone: 'America/Lima' }).format(new Date(body.delete_after));
      setDone({ date, emailed: !!body.emailed });
    } catch {
      toast.error(t('deleteAccount.failed'));
    } finally {
      setBusy(false);
    }
  };

  // Every session already ended on the server; this clears this browser too.
  const finish = async () => {
    await authClient.signOut().catch(() => {});
    router.replace('/login');
    router.refresh();
  };

  return (
    <>
      <Card className="border-red-500/30 bg-red-500/5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-red-500">
            <TriangleAlert className="size-4" />
            {t('deleteAccount.zoneTitle')}
          </CardTitle>
          <CardDescription className="text-slate-400">{t('deleteAccount.zoneDescription')}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button type="button" className="bg-red-600 text-white hover:bg-red-700" onClick={openModal}>
            <Trash2 className="size-4" />
            {t('deleteAccount.button')}
          </Button>
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={(next) => {
        if (!done) setOpen(next);
      }}>
        <DialogContent showCloseButton={!done}>
          {done ? (
            <>
              <DialogHeader>
                <DialogTitle>{t('deleteAccount.doneTitle', { date: done.date })}</DialogTitle>
                <DialogDescription>
                  {t('deleteAccount.doneBody')} {done.emailed ? t('deleteAccount.doneEmailed') : ''}
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button type="button" onClick={finish}>
                  {t('deleteAccount.doneButton')}
                </Button>
              </DialogFooter>
            </>
          ) : (
            <form onSubmit={submit}>
              <DialogHeader>
                <DialogTitle>{t('deleteAccount.title')}</DialogTitle>
                <DialogDescription>{t('deleteAccount.intro')}</DialogDescription>
              </DialogHeader>

              <div className="mt-4 flex flex-1 flex-col gap-4">
                <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
                  <li>{t('deleteAccount.pointAccount')}</li>
                  <li>{t('deleteAccount.pointSessions')}</li>
                  <li>{t('deleteAccount.pointGrace')}</li>
                </ul>

                {loadError && (
                  <p role="alert" className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-500">
                    {loadError}
                  </p>
                )}
                {!preview && !loadError && (
                  <p className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="size-4 animate-spin" />
                    {t('deleteAccount.loading')}
                  </p>
                )}

                {preview && preview.deleted.length > 0 && (
                  <div className="rounded-lg border border-red-500/30 bg-red-500/5 p-3 text-sm">
                    <p className="font-semibold text-red-500">{t('deleteAccount.deletedTitle')}</p>
                    <ul className="mt-1.5 list-disc pl-5">
                      {preview.deleted.map((w) => (
                        <li key={w.id}>{w.name}</li>
                      ))}
                    </ul>
                    <p className="mt-2 text-xs text-muted-foreground">{t('deleteAccount.deletedHint')}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{t('deleteAccount.planHint')}</p>
                  </div>
                )}
                {preview && preview.left.length > 0 && (
                  <div className="rounded-lg border p-3 text-sm">
                    <p className="font-semibold">{t('deleteAccount.leftTitle')}</p>
                    <ul className="mt-1.5 list-disc pl-5">
                      {preview.left.map((w) => (
                        <li key={w.id}>{w.name}</li>
                      ))}
                    </ul>
                    <p className="mt-2 text-xs text-muted-foreground">{t('deleteAccount.leftHint')}</p>
                  </div>
                )}

                {preview?.has_password && (
                  <div className="space-y-2">
                    <Label htmlFor="delete-account-password">{t('deleteAccount.password')}</Label>
                    <Input
                      id="delete-account-password"
                      type="password"
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      disabled={busy}
                    />
                  </div>
                )}
                {preview && (
                  <div className="space-y-2">
                    <Label htmlFor="delete-account-confirm">{t('deleteAccount.confirmLabel', { word })}</Label>
                    <Input
                      id="delete-account-confirm"
                      value={typed}
                      onChange={(e) => setTyped(e.target.value)}
                      autoComplete="off"
                      spellCheck={false}
                      disabled={busy}
                    />
                  </div>
                )}
              </div>

              <DialogFooter className="mt-6">
                <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={busy}>
                  {t('deleteAccount.cancel')}
                </Button>
                <Button type="submit" className="bg-red-600 text-white hover:bg-red-700" disabled={!valid || busy}>
                  {busy ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      {t('deleteAccount.deleting')}
                    </>
                  ) : (
                    t('deleteAccount.confirm')
                  )}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
