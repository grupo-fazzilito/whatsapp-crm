"use client";

import { Check, Sun, Moon } from "lucide-react";

import { useTheme } from "@/hooks/use-theme";
import { THEMES, type ThemeId } from "@/lib/themes";
import { cn } from "@/lib/utils";
import { useI18n } from "@/i18n/client";

/**
 * Appearance panel — color-theme and theme mode pickers.
 */
export function AppearancePanel() {
  const { theme, setTheme, mode, setMode } = useTheme();
  const { t } = useI18n();
  return (
    <section className="space-y-8">
      {/* Theme Mode Selection */}
      <div className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground">{t("appearancePanel.modeTitle")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("appearancePanel.modeDescription")}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {/* Light Mode Card */}
          <button
            type="button"
            onClick={() => setMode("light")}
            aria-pressed={mode === "light"}
            className={cn(
              "flex items-center gap-4 rounded-lg border bg-card p-4 text-left transition-all",
              mode === "light"
                ? "border-primary/60 ring-2 ring-primary/40"
                : "border-border hover:border-slate-400 hover:bg-slate-50 dark:hover:border-slate-700 dark:hover:bg-slate-800/40",
            )}
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-orange-500/10 text-orange-500">
              <Sun className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-semibold text-foreground">{t("appearancePanel.light")}</div>
              <div className="mt-0.5 text-xs text-muted-foreground">{t("appearancePanel.lightHint")}</div>
            </div>
            {mode === "light" && (
              <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-medium text-primary">
                <Check className="h-3 w-3" />
                {t("appearancePanel.active")}
              </span>
            )}
          </button>

          {/* Dark Mode Card */}
          <button
            type="button"
            onClick={() => setMode("dark")}
            aria-pressed={mode === "dark"}
            className={cn(
              "flex items-center gap-4 rounded-lg border bg-card p-4 text-left transition-all",
              mode === "dark"
                ? "border-primary/60 ring-2 ring-primary/40"
                : "border-border hover:border-slate-400 hover:bg-slate-50 dark:hover:border-slate-700 dark:hover:bg-slate-800/40",
            )}
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400">
              <Moon className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-semibold text-foreground">{t("appearancePanel.dark")}</div>
              <div className="mt-0.5 text-xs text-muted-foreground">{t("appearancePanel.darkHint")}</div>
            </div>
            {mode === "dark" && (
              <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-medium text-primary">
                <Check className="h-3 w-3" />
                {t("appearancePanel.active")}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Accent Theme Selection */}
      <div className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground">{t("appearancePanel.accentTitle")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("appearancePanel.accentDescription")}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {THEMES.map((th) => (
            <ThemeCard
              key={th.id}
              id={th.id}
              name={t(`appearancePanel.themes.${th.id}.name`)}
              tagline={t(`appearancePanel.themes.${th.id}.tagline`)}
              swatch={th.swatch}
              isActive={th.id === theme}
              onPick={() => setTheme(th.id)}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

function ThemeCard({
  id,
  name,
  tagline,
  swatch,
  isActive,
  onPick,
}: {
  id: ThemeId;
  name: string;
  tagline: string;
  swatch: string;
  isActive: boolean;
  onPick: () => void;
}) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      onClick={onPick}
      aria-pressed={isActive}
      aria-label={t("appearancePanel.useTheme", { name })}
      className={cn(
        "flex flex-col gap-3 rounded-lg border bg-card p-4 text-left transition-colors",
        isActive
          ? "border-primary/60 ring-2 ring-primary/40"
          : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/40",
      )}
    >
      <div className="flex items-center justify-between">
        <span
          aria-hidden
          className="h-8 w-8 shrink-0 rounded-full"
          style={{
            background: swatch,
            boxShadow: "inset 0 0 0 1px oklch(1 0 0 / 0.15)",
          }}
        />
        {isActive && (
          <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-medium text-primary">
            <Check className="h-3 w-3" />
            {t("appearancePanel.active")}
          </span>
        )}
      </div>
      <div>
        <div className="text-sm font-semibold text-slate-900 dark:text-white">{name}</div>
        <div className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          {tagline}
        </div>
      </div>
      <div
        className="mt-1 flex h-2 overflow-hidden rounded-full"
        aria-hidden
      >
        <span className="flex-1" style={{ background: swatch }} />
        <span className="w-3 bg-slate-700" />
        <span className="w-3 bg-slate-800" />
        <span className="w-3 bg-slate-900" />
      </div>
      <span className="sr-only">{t("appearancePanel.themeId", { id })}</span>
    </button>
  );
}
