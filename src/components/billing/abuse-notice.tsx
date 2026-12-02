"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { useWorkspace } from "@/hooks/use-workspace";
import { useI18n } from "@/i18n/client";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/**
 * Shown once to the owner/admins after the platform took the credits of this
 * free business for connecting channels already used in other businesses.
 */
export function AbuseNotice() {
  const { workspace, can } = useWorkspace();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const isAdmin = can("admin");
  const wsId = workspace?.id;

  useEffect(() => {
    if (!isAdmin || !wsId) return;
    let alive = true;
    fetch("/api/billing/abuse-notice", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { pending?: boolean } | null) => alive && d?.pending && setOpen(true))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [isAdmin, wsId]);

  const close = (next: boolean) => {
    if (next) return;
    setOpen(false);
    void fetch("/api/billing/abuse-notice", { method: "POST" }).catch(() => {});
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldAlert className="size-5 text-red-600 dark:text-red-400" aria-hidden /> {t("billing.abuse.title")}
          </DialogTitle>
          <DialogDescription>{t("billing.abuse.body")}</DialogDescription>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">{t("billing.abuse.next")}</p>
        <DialogFooter>
          <Button variant="outline" onClick={() => close(false)}>{t("billing.abuse.ok")}</Button>
          <Link href="/settings?tab=invoicing&plan=1" onClick={() => close(false)} className={buttonVariants()}>
            {t("billing.abuse.subscribe")}
          </Link>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
