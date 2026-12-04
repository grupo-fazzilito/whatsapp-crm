"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useI18n } from "@/i18n/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { MAX_QUESTION_LENGTH, type CsatSettings } from "@/lib/inbox/csat-rules";

// Settings card body: turn the satisfaction survey on or off and edit its
// question. Server: /api/inbox/csat. Rules: lib/inbox/csat-rules.ts.

export function CsatSettingsEditor({ canEdit }: { canEdit: boolean }) {
  const { t } = useI18n();
  const [csat, setCsat] = useState<CsatSettings | null>(null);
  const [fallback, setFallback] = useState("");
  const [question, setQuestion] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    void fetch("/api/inbox/csat", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { csat?: CsatSettings; defaultQuestion?: string } | null) => {
        if (!alive || !d?.csat) return;
        setCsat(d.csat);
        setQuestion(d.csat.question);
        setFallback(d.defaultQuestion ?? "");
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const save = async (patch: Partial<CsatSettings>) => {
    if (!csat) return;
    const before = csat;
    setCsat({ ...csat, ...patch });
    setSaving(true);
    try {
      const res = await fetch("/api/inbox/csat", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = (await res.json().catch(() => null)) as { csat?: CsatSettings } | null;
      if (!res.ok || !data?.csat) throw new Error();
      setCsat(data.csat);
      setQuestion(data.csat.question);
      toast.success(t("inboxpro.csat.saved"));
    } catch {
      setCsat(before);
      toast.error(t("inboxpro.csat.failed"));
    } finally {
      setSaving(false);
    }
  };

  if (!csat) return <p className="text-sm text-muted-foreground">{t("inboxpro.csat.loading")}</p>;

  return (
    <div className="grid gap-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <Label htmlFor="csat-enabled">{t("inboxpro.csat.enabled")}</Label>
          <p className="mt-1 text-xs text-muted-foreground">{t("inboxpro.csat.enabledHelp")}</p>
        </div>
        <Switch id="csat-enabled" checked={csat.enabled} disabled={!canEdit || saving} onCheckedChange={(v) => void save({ enabled: v === true })} />
      </div>
      {csat.enabled && (
        <form
          className="grid gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void save({ question });
          }}
        >
          <Label htmlFor="csat-question">{t("inboxpro.csat.question")}</Label>
          <Textarea
            id="csat-question"
            value={question}
            maxLength={MAX_QUESTION_LENGTH}
            rows={2}
            disabled={!canEdit}
            placeholder={fallback}
            onChange={(e) => setQuestion(e.target.value)}
          />
          <p className="text-xs text-muted-foreground">{t("inboxpro.csat.questionHelp")}</p>
          {canEdit && (
            <div>
              <Button type="submit" variant="outline" disabled={saving || question.trim() === csat.question}>
                {t("inboxpro.csat.save")}
              </Button>
            </div>
          )}
        </form>
      )}
      <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
        <li>{t("inboxpro.csat.ruleWindow")}</li>
        <li>{t("inboxpro.csat.ruleHuman")}</li>
        <li>{t("inboxpro.csat.ruleFree")}</li>
      </ul>
    </div>
  );
}
