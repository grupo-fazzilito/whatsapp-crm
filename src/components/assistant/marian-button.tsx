"use client";

import { useState } from "react";
import { useT } from "@/i18n/client";
import { MarianAvatar, MarianPanel } from "./marian-panel";

/** Top-bar button that opens Marian, the assistant. */
export function MarianButton() {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t("assistant.open")}
        title={t("assistant.open")}
        className="flex h-9 items-center gap-2 rounded-full border border-emerald-300/70 bg-emerald-50 py-0.5 pl-0.5 pr-0.5 text-sm font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 sm:pr-3 dark:border-emerald-700/60 dark:bg-emerald-950/40 dark:text-emerald-200 dark:hover:bg-emerald-900/50"
      >
        <MarianAvatar size={30} />
        <span className="hidden sm:inline">{t("assistant.name")}</span>
      </button>
      <MarianPanel open={open} onOpenChange={setOpen} />
    </>
  );
}
