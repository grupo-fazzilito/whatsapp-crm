"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, LogOut, TriangleAlert } from "lucide-react";
import { authClient } from "@/lib/auth/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AuthLogo } from "@/components/auth/auth-logo";
import { useI18n } from "@/i18n/client";
import type { AccessBlock } from "@/lib/workspace/context";

export function AccountDeletionNotice({ block, canCancel }: { block: AccessBlock; canCancel: boolean }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [busy, setBusy] = useState<"cancel" | "signout" | null>(null);
  const date = new Intl.DateTimeFormat(locale === "en" ? "en-US" : "es-PE", { dateStyle: "long", timeStyle: "short", timeZone: "America/Lima" }).format(new Date(block.until));
  const own = block.kind === "account_deletion";

  const cancel = async () => {
    setBusy("cancel");
    try {
      const res = await fetch("/api/me/delete-account", { method: "DELETE" });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        toast.error(body.error ?? t("accountDeletion.cancelFailed"));
        return;
      }
      toast.success(t("accountDeletion.cancelled"));
      router.replace("/dashboard");
      router.refresh();
    } catch {
      toast.error(t("accountDeletion.cancelFailed"));
    } finally {
      setBusy(null);
    }
  };

  const signOut = async () => {
    setBusy("signout");
    await authClient.signOut().catch(() => {});
    router.replace("/login");
    router.refresh();
  };

  return (
    <div className="relative flex w-full flex-1 flex-col items-center justify-center gap-6 px-4 py-12 min-h-[calc(100dvh-4rem)]">
      <AuthLogo />
      <Card className="w-full max-w-md border-[var(--m-border-primary)] bg-[var(--m-bg-glass)] shadow-[var(--m-shadow-card)] backdrop-blur-xl relative z-10 p-2">
        <CardHeader className="items-center text-center pb-3 pt-6">
          <TriangleAlert className="mx-auto mb-2 size-8 text-red-400" aria-hidden />
          <CardTitle className="text-xl font-bold tracking-tight text-[var(--m-text-heading)]">
            {own ? t("accountDeletion.title", { date }) : t("accountDeletion.workspaceTitle", { name: block.kind === "workspace_deletion" ? block.workspaceName : "", date })}
          </CardTitle>
          <CardDescription className="mt-1 text-sm text-[var(--m-text-tertiary)]">
            {own ? t("accountDeletion.body") : t("accountDeletion.workspaceBody")}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 px-6 pb-6 pt-2">
          {own && canCancel && (
            <Button type="button" onClick={cancel} disabled={busy !== null}>
              {busy === "cancel" && <Loader2 className="size-4 animate-spin" />}
              {t("accountDeletion.cancel")}
            </Button>
          )}
          {own && !canCancel && <p className="text-center text-xs text-[var(--m-text-tertiary)]">{t("accountDeletion.impersonated")}</p>}
          <Button type="button" variant="outline" onClick={signOut} disabled={busy !== null}>
            {busy === "signout" ? <Loader2 className="size-4 animate-spin" /> : <LogOut className="size-4" />}
            {t("accountDeletion.signOut")}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
