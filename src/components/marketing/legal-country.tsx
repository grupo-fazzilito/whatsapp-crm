"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { isOpenMarket } from "@/lib/workspace/countries";

/** ?pais=venezuela on a legal page shows its Venezuelan version (Peru otherwise). */
export const LEGAL_VE_PARAM = "venezuela";

/** Perú | Venezuela switch at the top of each legal page. */
export function LegalCountrySwitch({ ve }: { ve: boolean }) {
  const { t } = useI18n();
  const pathname = usePathname();
  // Venezuela paused: no switch, but ?pais=venezuela still shows its version
  // (for businesses that signed up there).
  if (!isOpenMarket("VE") && !ve) return null;
  const tab = (active: boolean) =>
    cn(
      "rounded-full px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60",
      active ? "bg-emerald-500 text-white" : "text-[var(--m-text-secondary)] hover:text-[var(--m-text-heading)]",
    );
  return (
    <nav aria-label={t("mktLegalCountry.label")} className="inline-flex items-center gap-1 rounded-full border border-[var(--m-border-primary)] p-1">
      <Link href={pathname} className={tab(!ve)} aria-current={!ve ? "page" : undefined}>
        {t("mktLegalCountry.PE")}
      </Link>
      <Link href={`${pathname}?pais=${LEGAL_VE_PARAM}`} className={tab(ve)} aria-current={ve ? "page" : undefined}>
        {t("mktLegalCountry.VE")}
      </Link>
    </nav>
  );
}
