"use client";

import { useState } from "react";
import { ArrowRightLeft, CheckCheck, ChevronDown, CircleDot, MailOpen, MailWarning, Tag as TagIcon, UserCheck, X } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/utils";
import type { Profile, Tag } from "@/types";
import type { Team } from "@/lib/inbox/types";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

// Bulk actions on the selected conversations of the inbox list: assign,
// transfer to a team, tag, change status. Each conversation goes through the
// same route a single change uses, so the timeline events, notifications and
// the inbox scope apply exactly as they do one by one.

type Action =
  | { kind: "assign"; userId: string | null }
  | { kind: "team"; teamId: string }
  | { kind: "tag"; tagId: string }
  | { kind: "status"; status: "open" | "pending" | "closed" }
  | { kind: "read"; unread: boolean };

const CONCURRENCY = 4;

function request(id: string, action: Action): Promise<Response> {
  const json = (url: string, method: string, body: unknown) =>
    fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  switch (action.kind) {
    case "assign":
      return json(`/api/conversations/${id}`, "PATCH", { assigned_agent_id: action.userId });
    case "status":
      return json(`/api/conversations/${id}`, "PATCH", { status: action.status });
    case "team":
      return json(`/api/conversations/${id}/transfer`, "POST", { team_id: action.teamId });
    case "tag":
      return json(`/api/conversations/${id}/tags`, "POST", { tag_id: action.tagId });
    case "read":
      return json(`/api/inbox/conversations/${id}/read`, "POST", { unread: action.unread });
  }
}

/** Runs `action` on every id, a few at a time. → how many succeeded. */
export async function runBulk(ids: string[], action: Action, send = request): Promise<number> {
  let ok = 0;
  let next = 0;
  const worker = async () => {
    while (next < ids.length) {
      const id = ids[next++];
      const res = await send(id, action).catch(() => null);
      // A tag already on the conversation is not a failure.
      if (res && (res.ok || (action.kind === "tag" && res.status === 409))) ok++;
    }
  };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, ids.length) }, worker));
  return ok;
}

const triggerClass =
  "inline-flex h-7 items-center gap-1 rounded-md border border-slate-700 px-2 text-xs text-slate-200 hover:bg-slate-800 disabled:opacity-50";

export function BulkActionsBar({
  selectedIds,
  total,
  onSelectAll,
  onDone,
  members,
  teams,
  tags,
}: {
  selectedIds: string[];
  /** Conversations visible in the list (for "select all"). */
  total: number;
  onSelectAll: () => void;
  /** Leaves selection mode. */
  onDone: () => void;
  members: Profile[];
  teams: Team[];
  tags: Tag[];
}) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const n = selectedIds.length;

  const run = async (action: Action) => {
    if (!n || busy) return;
    setBusy(true);
    const ok = await runBulk(selectedIds, action);
    setBusy(false);
    if (ok === n) {
      toast.success(t("inboxpro.bulk.done", { n: String(ok) }));
      onDone();
    } else {
      toast.error(t("inboxpro.bulk.partial", { ok: String(ok), n: String(n) }));
    }
  };

  const itemClass = "text-sm text-slate-200";
  return (
    <div className="flex flex-wrap items-center gap-1.5 border-b border-primary/30 bg-primary/10 px-3 py-2" role="toolbar" aria-label={t("inboxpro.bulk.toolbar")}>
      <span className="mr-1 text-xs font-medium text-white" aria-live="polite">
        {t("inboxpro.bulk.selected", { n: String(n) })}
      </span>
      {n < total && (
        <button type="button" onClick={onSelectAll} className="text-xs text-primary hover:underline">
          {t("inboxpro.bulk.selectAll", { n: String(total) })}
        </button>
      )}
      <div className="flex w-full flex-wrap items-center gap-1">
        <DropdownMenu>
          <DropdownMenuTrigger className={triggerClass} disabled={!n || busy}>
            <UserCheck className="h-3 w-3" aria-hidden="true" />
            {t("inboxpro.bulk.assign")}
            <ChevronDown className="h-3 w-3" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="max-h-72 w-56 border-slate-700 bg-slate-800">
            {members.map((m) => (
              <DropdownMenuItem key={m.user_id} className={itemClass} onClick={() => void run({ kind: "assign", userId: m.user_id })}>
                <span className="truncate">{m.full_name || m.email}</span>
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator className="bg-slate-700" />
            <DropdownMenuItem className="text-sm text-slate-400" onClick={() => void run({ kind: "assign", userId: null })}>
              {t("inboxpro.bulk.unassign")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {teams.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger className={triggerClass} disabled={!n || busy}>
              <ArrowRightLeft className="h-3 w-3" aria-hidden="true" />
              {t("inboxpro.bulk.transfer")}
              <ChevronDown className="h-3 w-3" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="max-h-72 w-56 border-slate-700 bg-slate-800">
              {teams.map((team) => (
                <DropdownMenuItem key={team.id} className={itemClass} onClick={() => void run({ kind: "team", teamId: team.id })}>
                  <span className="truncate">{team.name}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}

        {tags.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger className={triggerClass} disabled={!n || busy}>
              <TagIcon className="h-3 w-3" aria-hidden="true" />
              {t("inboxpro.bulk.tag")}
              <ChevronDown className="h-3 w-3" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="max-h-72 w-56 border-slate-700 bg-slate-800">
              {tags.map((tag) => (
                <DropdownMenuItem key={tag.id} className={cn(itemClass, "gap-2")} onClick={() => void run({ kind: "tag", tagId: tag.id })}>
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: tag.color }} aria-hidden="true" />
                  <span className="truncate">{tag.name}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}

        <DropdownMenu>
          <DropdownMenuTrigger className={triggerClass} disabled={!n || busy}>
            <CircleDot className="h-3 w-3" aria-hidden="true" />
            {t("inboxpro.bulk.status")}
            <ChevronDown className="h-3 w-3" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-48 border-slate-700 bg-slate-800">
            {(["open", "pending", "closed"] as const).map((s) => (
              <DropdownMenuItem key={s} className={itemClass} onClick={() => void run({ kind: "status", status: s })}>
                {t(`inboxpro.status.${s}`)}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <button type="button" className={triggerClass} disabled={!n || busy} onClick={() => void run({ kind: "read", unread: true })}>
          <MailWarning className="h-3 w-3" aria-hidden="true" />
          {t("inboxpro.bulk.unread")}
        </button>
        <button type="button" className={triggerClass} disabled={!n || busy} onClick={() => void run({ kind: "read", unread: false })}>
          <MailOpen className="h-3 w-3" aria-hidden="true" />
          {t("inboxpro.bulk.read")}
        </button>

        <button type="button" className={triggerClass} disabled={!n || busy} onClick={() => void run({ kind: "status", status: "closed" })}>
          <CheckCheck className="h-3 w-3" aria-hidden="true" />
          {t("inboxpro.bulk.close")}
        </button>

        <button
          type="button"
          onClick={onDone}
          className="ml-auto inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs text-slate-300 hover:bg-slate-800 hover:text-white"
        >
          <X className="h-3 w-3" aria-hidden="true" />
          {t("inboxpro.bulk.cancel")}
        </button>
      </div>
    </div>
  );
}
