"use client";

import { useEffect, useRef, useState } from "react";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { DEFAULT_PLAN_IMAGES } from "@/lib/billing/plan-image-defaults";

type Key = "free" | "paid";
type Images = Record<Key, string | null>;
const KEYS: Key[] = ["free", "paid"];

/** Platform admin: the picture of each plan on the pricing page. */
export function PlanImagesCard() {
  const { t } = useI18n();
  const [images, setImages] = useState<Images | null>(null);
  const [busy, setBusy] = useState<Key | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inputs = useRef<Record<Key, HTMLInputElement | null>>({ free: null, paid: null });

  useEffect(() => {
    let alive = true;
    void fetch("/api/admin/settings/plan-images", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { images: Images } | null) => {
        if (!alive) return;
        if (d) setImages(d.images);
        else setError(t("common.error"));
      });
    return () => {
      alive = false;
    };
  }, [t]);

  async function send(key: Key, init: RequestInit, url = "/api/admin/settings/plan-images") {
    setBusy(key);
    setError(null);
    const res = await fetch(url, init).catch(() => null);
    setBusy(null);
    const body = (await res?.json().catch(() => null)) as { images?: Images; error?: string } | null;
    if (!res?.ok || !body?.images) {
      setError(body?.error === "images_only" ? t("adminPlanImages.imagesOnly") : body?.error === "file_too_large" ? t("adminPlanImages.tooLarge") : t("common.error"));
      return;
    }
    setImages(body.images);
  }

  function pick(key: Key, file: File | undefined) {
    const input = inputs.current[key];
    if (input) input.value = "";
    if (!file) return;
    const form = new FormData();
    form.set("plan", key);
    form.set("file", file);
    void send(key, { method: "POST", body: form });
  }

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900 p-6 space-y-4" aria-labelledby="plan-images-title">
      <div>
        <h2 id="plan-images-title" className="text-sm font-bold text-white flex items-center gap-2">
          <ImagePlus className="size-4 text-emerald-400" aria-hidden /> {t("adminPlanImages.title")}
        </h2>
        <p className="mt-1 text-xs text-slate-400">{t("adminPlanImages.hint")}</p>
      </div>
      {error && (
        <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          {error}
        </p>
      )}
      {!images ? (
        !error && <Loader2 className="size-5 animate-spin text-slate-400" aria-label={t("common.loading")} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {KEYS.map((key) => {
            const url = images[key];
            return (
              <div key={key} className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-300">{t(`adminPlanImages.plans.${key}`)}</p>
                <div className="aspect-[16/9] overflow-hidden rounded-lg border border-slate-700 bg-slate-800">
                  {/* eslint-disable-next-line @next/next/no-img-element -- image from storage or the app's default */}
                  <img src={url ?? DEFAULT_PLAN_IMAGES[key]} alt="" className="size-full object-cover" />
                </div>
                {!url && <p className="text-xs text-slate-400">{t("adminPlanImages.none")}</p>}
                <input
                  ref={(el) => {
                    inputs.current[key] = el;
                  }}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  aria-label={t("adminPlanImages.upload")}
                  onChange={(e) => pick(key, e.target.files?.[0])}
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => inputs.current[key]?.click()}
                    disabled={!!busy}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-60"
                  >
                    {busy === key ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <ImagePlus className="size-3.5" aria-hidden />}
                    {url ? t("adminPlanImages.change") : t("adminPlanImages.upload")}
                  </button>
                  {url && (
                    <button
                      type="button"
                      onClick={() => void send(key, { method: "DELETE" }, `/api/admin/settings/plan-images?plan=${key}`)}
                      disabled={!!busy}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 disabled:opacity-60"
                    >
                      <Trash2 className="size-3.5" aria-hidden /> {t("adminPlanImages.remove")}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
