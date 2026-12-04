"use client";

import { format } from "date-fns";
import {
  ArrowRightLeft,
  CheckCircle2,
  ExternalLink,
  Flag,
  GitMerge,
  Hand,
  Megaphone,
  Phone,
  PhoneMissed,
  RotateCcw,
  Sparkles,
  Tag as TagIcon,
  UserCheck,
  UserMinus,
  AlarmClock,
  BellRing,
  Star,
} from "lucide-react";
import { useI18n } from "@/i18n/client";
import type { ConversationEvent } from "@/lib/inbox/types";
import { priorityOf } from "@/lib/inbox/priority";
import { formatDuration } from "@/lib/calls/model";
import { CHANNEL_TYPE_LABELS } from "@/lib/channels/capabilities";
import type { ChannelType } from "@/lib/channels/types";
import { safeUrl, type OriginEventData } from "@/lib/origin/model";

type T = ReturnType<typeof useI18n>["t"];

const ICONS = {
  assigned: UserCheck,
  unassigned: UserMinus,
  transferred: ArrowRightLeft,
  resolved: CheckCircle2,
  reopened: RotateCcw,
  priority: Flag,
  tag_added: TagIcon,
  tag_removed: TagIcon,
  call: Phone,
  ai_handover: Hand,
  ai_crm: Sparkles,
  contact_merged: GitMerge,
  snoozed: AlarmClock,
  unsnoozed: BellRing,
  csat: Star,
} as const;

/** Sentence for a timeline event, e.g. "Ana transfirió a Luis: motivo…". */
export function describeEvent(e: ConversationEvent, t: T, nameOf: (userId: string | null) => string, teamName: (id: string | null) => string): string {
  const actor = e.from_user ? nameOf(e.from_user) : t("inboxpro.events.system");
  const to = nameOf(e.to_user);
  const data = (e.data ?? {}) as Record<string, unknown>;
  let text: string;
  switch (e.type) {
    case "assigned":
      if (data.auto) text = t("inboxpro.events.autoAssigned", { to });
      else if (e.from_user && e.from_user === e.to_user) text = t("inboxpro.events.assignedSelf", { actor });
      else text = t("inboxpro.events.assigned", { actor, to });
      break;
    case "unassigned":
      text = t("inboxpro.events.unassigned", { actor });
      break;
    case "transferred":
      text = e.to_user
        ? e.team_id
          ? t("inboxpro.events.transferredTeamMember", { actor, to, team: teamName(e.team_id) })
          : t("inboxpro.events.transferred", { actor, to })
        : t("inboxpro.events.transferredTeam", { actor, team: teamName(e.team_id) });
      break;
    case "resolved":
      text = data.auto ? t("inboxpro.events.autoClosed", { hours: String(data.hours ?? "") }) : t("inboxpro.events.resolved", { actor });
      break;
    case "reopened":
      text = data.by === "customer" ? t("inboxpro.events.reopenedByCustomer") : t("inboxpro.events.reopened", { actor });
      break;
    case "priority":
      text = t("inboxpro.events.priority", { actor, priority: t(`inboxpro.priority.${priorityOf(data.to)}`) });
      break;
    case "tag_added":
      text = t("inboxpro.events.tagAdded", { actor, tag: String(data.tag_name ?? "—") });
      break;
    case "tag_removed":
      text = t("inboxpro.events.tagRemoved", { actor, tag: String(data.tag_name ?? "—") });
      break;
    case "ai_crm": {
      if (data.auto) {
        const first = (Array.isArray(data.actions) ? data.actions[0] : null) as { kind?: string; stage?: string } | null;
        const fact = typeof data.fact === "string" ? data.fact : "";
        text = t(first?.kind === "deal_created" ? "inboxpro.events.crmAutoCreated" : "inboxpro.events.crmAutoMoved", {
          stage: String(first?.stage ?? "—"),
          fact: fact ? t(`crm.pipelines.ai.fact.${fact}`).toLocaleLowerCase() : "—",
        });
      } else text = t("inboxpro.events.aiCrm");
      break;
    }
    case "ai_handover":
      text = e.to_user ? t("inboxpro.events.aiHandoverTo", { to }) : t("inboxpro.events.aiHandover");
      break;
    case "call":
      text =
        data.status === "completed"
          ? data.ai_agent_id
            ? t("inboxpro.events.callAi", { agent: String(data.ai_agent_name ?? "IA"), duration: formatDuration(Number(data.duration ?? 0)) })
            : e.from_user
            ? t("inboxpro.events.callAnswered", { actor, duration: formatDuration(Number(data.duration ?? 0)) })
            : t("inboxpro.events.callCompleted", { duration: formatDuration(Number(data.duration ?? 0)) })
          : data.status === "rejected"
            ? t("inboxpro.events.callRejected")
            : t("inboxpro.events.callMissed");
      break;
    case "snoozed":
      text = t("inboxpro.events.snoozed", { actor, when: typeof data.until === "string" ? format(new Date(data.until), "d MMM, HH:mm") : "—" });
      break;
    case "unsnoozed":
      text =
        data.by === "customer"
          ? t("inboxpro.events.unsnoozedCustomer")
          : data.by === "time"
            ? t("inboxpro.events.unsnoozedTime")
            : t("inboxpro.events.unsnoozedMember", { actor });
      break;
    case "csat":
      text = t("inboxpro.events.csat", { rating: String(data.rating ?? "—") });
      break;
    case "contact_merged":
      text = t("crm.contactMerge.event", { actor, name: String(data.source_name ?? "—") });
      break;
    case "origin":
      text = originSentence(data as unknown as OriginEventData, t);
      break;
    default:
      text = actor;
  }
  return e.note ? `${text}: ${e.note}` : text;
}

/** "Llegó desde el anuncio «Promo 2x1» · Instagram". */
export function originSentence(d: OriginEventData, t: T): string {
  const channel = CHANNEL_TYPE_LABELS[d.channel_type as ChannelType] ?? d.channel_type;
  if (d.source_type === "link") {
    return d.link_name ? t("origin.event.link", { title: d.link_name, channel }) : t("origin.event.linkDeleted", { channel });
  }
  const title = d.headline || d.body?.slice(0, 80) || (d.source_type === "other" ? d.ref : null);
  const kind = d.source_type === "ad" || d.source_type === "post" ? d.source_type : "other";
  return title ? t(`origin.event.${kind}`, { title, channel }) : t(`origin.event.${kind}NoTitle`, { channel });
}

/** Timeline card of an arrival: sentence, the ad's image and text, and a link to it. */
function OriginEvent({ event }: { event: ConversationEvent }) {
  const { t } = useI18n();
  const d = (event.data ?? {}) as unknown as OriginEventData;
  const text = originSentence(d, t);
  const time = format(new Date(event.created_at), "HH:mm");
  const image = safeUrl(d.media_url);
  const href = safeUrl(d.source_url);
  const body = d.body && d.body !== d.headline ? d.body : null;
  const rich = !!(image || body || href || (d.source_type === "ad" && d.source_id));
  return (
    <div className="flex justify-center py-1" role="note" aria-label={`${text} (${time})`}>
      <div className="w-full max-w-[85%] rounded-xl border border-sky-500/30 bg-sky-500/5 px-3 py-2 text-[11px] text-slate-300 sm:max-w-md">
        <div className="flex items-start gap-1.5">
          <Megaphone className="mt-0.5 h-3 w-3 shrink-0 text-sky-400" aria-hidden="true" />
          <span className="min-w-0 flex-1 break-words font-medium text-slate-200">{text}</span>
          <span className="shrink-0 text-[10px] text-slate-400" aria-hidden="true">{time}</span>
        </div>
        {rich && (
          <div className="mt-2 flex gap-2">
            {image && (
              // Meta's CDN image (may expire); hidden when it no longer loads.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={image}
                alt={t("origin.event.imageAlt")}
                referrerPolicy="no-referrer"
                loading="lazy"
                className="h-14 w-14 shrink-0 rounded-md object-cover"
                onError={(e) => (e.currentTarget.style.display = "none")}
              />
            )}
            <div className="min-w-0 flex-1 space-y-1">
              {body && <p className="line-clamp-3 whitespace-pre-wrap text-slate-400">{body}</p>}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-400">
                {href && (
                  <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sky-300 hover:underline">
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    {t("origin.event.open")}
                  </a>
                )}
                {(d.source_type === "ad" || d.source_type === "post") && d.source_id && <span>{t("origin.event.adId", { id: d.source_id })}</span>}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

interface EventDividerProps {
  event: ConversationEvent;
  nameOf: (userId: string | null) => string;
  teamName: (id: string | null) => string;
}

/** Small centred divider in the thread for an ownership / state change. */
export function EventDivider({ event, nameOf, teamName }: EventDividerProps) {
  const { t } = useI18n();
  if (event.type === "origin") return <OriginEvent event={event} />;
  const missedCall = event.type === "call" && (event.data as Record<string, unknown> | null)?.status !== "completed";
  const Icon = missedCall ? PhoneMissed : ICONS[event.type as keyof typeof ICONS] ?? ArrowRightLeft;
  const text = describeEvent(event, t, nameOf, teamName);
  const time = format(new Date(event.created_at), "HH:mm");
  return (
    <div className="flex items-center gap-2 py-0.5" role="note" aria-label={`${text} (${time})`}>
      <span className="h-px flex-1 bg-slate-700/60" aria-hidden="true" />
      <span className="inline-flex max-w-[85%] items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900/90 px-2.5 py-0.5 text-[11px] text-slate-300">
        <Icon className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
        <span className="min-w-0 break-words">{text}</span>
        <span className="shrink-0 text-[10px] text-slate-400" aria-hidden="true">{time}</span>
      </span>
      <span className="h-px flex-1 bg-slate-700/60" aria-hidden="true" />
    </div>
  );
}
