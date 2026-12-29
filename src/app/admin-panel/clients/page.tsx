"use client";

import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Users, Search, MoreVertical, Trash2, CheckCircle, XCircle, LogIn,
  X, Loader2, ChevronUp, ChevronDown, RefreshCw,
  WifiOff, MessageSquare, Radio, Zap, Phone,
  Building2, MapPin, ShieldCheck, ShieldOff, Calendar,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/i18n/client";
import { AdminShell } from "../admin-shell";
import { ChannelIcon } from "@/components/inbox/channel-badge";
import { CHANNEL_TYPE_LABELS } from "@/lib/channels/capabilities";
import type { ChannelType } from "@/lib/channels/types";
import type { PlanState } from "@/lib/billing/subscription-status";
import { MARKETS, type Market } from "@/lib/workspace/countries";

interface Client {
  id: string;
  /** Owner user id (the account "Entrar como cliente" opens). */
  owner_id: string | null;
  name: string;
  email: string;
  avatar_url: string | null;
  role: string;
  is_active: boolean;
  is_banned: boolean;
  banned_until: string | null;
  confirmed: boolean;
  provider: string;
  joined_at: string;
  last_sign_in: string | null;
  wa_connected: boolean;
  wa_status: string;
  wa_phone_id: string | null;
  wa_waba_id: string | null;
  wa_connected_at: string | null;
  /** Every channel of the workspace (WhatsApp, Messenger, Instagram, web chat…). */
  channels: ClientChannel[];
  /** Courtesy: unlimited accounts without the plan. */
  unlimited_accounts?: boolean;
  culqi_sandbox?: boolean;
  /** Peru (monthly plan, Culqi) or Venezuela (prepaid credits, Mispidi). */
  market: Market;
  /** Paid plan: subscribed, canceling at month end, past due, or free. */
  plan?: PlanState;
  plan_renews_at?: string | null;
  clinic_name: string | null;
  clinic_type: string | null;
  clinic_city: string | null;
  clinic_phone: string | null;
  contacts: number;
  conversations: number;
  open_conversations: number;
  broadcasts: number;
  automations: number;
}

interface ClientChannel {
  type: ChannelType;
  name: string;
  handle: string | null;
  status: string;
  status_detail: string | null;
  external_id: string;
  waba_id: string | null;
  connected_at: string;
}

/** Channel types shown first, in this order (the rest follow). */
const CHANNEL_ORDER: ChannelType[] = ["whatsapp", "messenger", "instagram", "telegram", "webchat", "tiktok"];
type ChannelFilter = "all" | "none" | ChannelType;

const CHANNEL_STATUS_CLS: Record<string, string> = {
  connected: "bg-emerald-500/10 border-emerald-500/20 text-emerald-400",
  error: "bg-red-500/10 border-red-500/20 text-red-400",
  disconnected: "bg-slate-500/10 border-slate-500/20 text-slate-400",
};

const connectedTypes = (c: Client) =>
  CHANNEL_ORDER.filter((type) => c.channels.some((ch) => ch.type === type && ch.status === "connected"));

type SortKey = "name" | "email" | "market" | "contacts" | "conversations" | "joined_at" | "last_sign_in";
type FilterStatus = "all" | "active" | "inactive" | "banned";
type PlanFilter = "all" | "paid" | PlanState;
const MARKET_CLS: Record<Market, string> = {
  PE: "bg-red-500/10 border-red-500/30 text-red-200",
  VE: "bg-amber-500/10 border-amber-500/30 text-amber-200",
};
const PLAN_CLS: Record<PlanState, string> = {
  subscribed: "bg-emerald-500/10 border-emerald-500/30 text-emerald-300",
  canceling: "bg-amber-500/10 border-amber-500/30 text-amber-300",
  past_due: "bg-red-500/10 border-red-500/30 text-red-300",
  free: "bg-slate-500/10 border-slate-500/20 text-slate-400",
};


function Avatar({ name, email }: { name: string; email: string }) {
  const ch = (name || email).charAt(0).toUpperCase();
  return (
    <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 text-sm font-bold shrink-0">
      {ch}
    </div>
  );
}

export default function AdminClientsPage() {
  const [clients,  setClients]  = useState<Client[]>([]);
  const [loading,  setLoading]  = useState(true);
  const [search,   setSearch]   = useState("");
  const [statusF,  setStatusF]  = useState<FilterStatus>("all");
  const [channelF, setChannelF] = useState<ChannelFilter>("all");
  const [planF, setPlanF] = useState<PlanFilter>("all");
  const [marketF, setMarketF] = useState<"all" | Market>("all");
  const [sortKey,  setSortKey]  = useState<SortKey>("joined_at");
  const [sortDir,  setSortDir]  = useState<"asc"|"desc">("desc");
  const [detail,   setDetail]   = useState<Client|null>(null);
  const [delId,    setDelId]    = useState<string|null>(null);
  const [delPass,  setDelPass]  = useState("");
  const [delErr,   setDelErr]   = useState<string|null>(null);
  const [delBusy,  setDelBusy]  = useState(false);
  const [openMenu, setOpenMenu] = useState<string|null>(null);
  const [menuPos,  setMenuPos]  = useState<{top:number;right:number}>({top:0,right:0});
  const [toggling, setToggling] = useState<string|null>(null);
  const [savingFlags, setSavingFlags] = useState(false);
  const [entering, setEntering] = useState<string|null>(null);
  const { t, locale } = useI18n();
  const fmt = (d: string | null) => {
    if (!d) return t("admin.clientsPage.never");
    return new Date(d).toLocaleDateString(locale === "en" ? "en-US" : "es-PE", { month: "short", day: "numeric", year: "numeric" });
  };
  const roleLabel = (r: string | null | undefined) => {
    if (!r) return "—";
    const key = `roles.${r}`;
    const v = t(key);
    return v === key ? r : v;
  };

  // "Entrar como cliente": opens the owner's account in this browser.
  const enterAs = useCallback(async (c: Client) => {
    if (!c.owner_id) return;
    setEntering(c.id);
    try {
      const res = await fetch("/api/auth/whasalia/impersonate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: c.owner_id }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        window.alert(t("admin.impersonation.failed", { reason: body?.message || body?.code || `HTTP ${res.status}` }));
        return;
      }
      window.location.href = "/dashboard";
    } finally {
      setEntering(null);
    }
  }, [t]);

  const load = useCallback(() => {
    setLoading(true);
    fetch("/api/admin/clients")
      .then(r => r.json())
      .then(d => setClients(d.clients ?? []))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    const r = clients.filter(c => {
      const q = search.toLowerCase();
      const matchQ = !q || c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q);
      const matchS =
        statusF === "all" ? true :
        statusF === "active"   ? c.is_active && !c.is_banned :
        statusF === "inactive" ? !c.is_active && !c.is_banned :
        statusF === "banned"   ? c.is_banned : true;
      const live = connectedTypes(c);
      const matchC = channelF === "all" ? true : channelF === "none" ? live.length === 0 : live.includes(channelF);
      const plan = c.plan ?? "free";
      const matchP = planF === "all" ? true : planF === "paid" ? plan !== "free" : plan === planF;
      const matchM = marketF === "all" || c.market === marketF;
      return matchQ && matchS && matchC && matchP && matchM;
    });
    return [...r].sort((a, b) => {
      const av = a[sortKey] ?? "", bv = b[sortKey] ?? "";
      const cmp = typeof av === "number" && typeof bv === "number"
        ? av - bv : String(av).localeCompare(String(bv));
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [clients, search, statusF, channelF, planF, marketF, sortKey, sortDir]);

  const toggleSort = (k: SortKey) => {
    if (sortKey === k) setSortDir(d => d === "asc" ? "desc" : "asc");
    else { setSortKey(k); setSortDir("desc"); }
  };
  const SI = ({ k }: { k: SortKey }) =>
    sortKey === k ? (sortDir === "asc" ? <ChevronUp className="size-3"/> : <ChevronDown className="size-3"/>) : null;

  const setUnlimited = async (c: Client, value: boolean) => {
    setSavingFlags(true);
    const res = await fetch("/api/admin/clients", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: c.id, action: "set_unlimited_accounts", value }),
    });
    setSavingFlags(false);
    if (!res.ok) return;
    setClients(p => p.map(x => x.id === c.id ? { ...x, unlimited_accounts: value } : x));
    setDetail(prev => prev && prev.id === c.id ? { ...prev, unlimited_accounts: value } : prev);
  };

  const setCulqiSandbox = async (c: Client, value: boolean) => {
    setSavingFlags(true);
    const res = await fetch("/api/admin/clients", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: c.id, action: "set_culqi_sandbox", value }),
    }).catch(() => null);
    setSavingFlags(false);
    if (!res?.ok) return;
    setClients(p => p.map(x => x.id === c.id ? { ...x, culqi_sandbox: value } : x));
    setDetail(prev => prev && prev.id === c.id ? { ...prev, culqi_sandbox: value } : prev);
  };

  const setMarket = async (c: Client, market: Market) => {
    setSavingFlags(true);
    const res = await fetch("/api/admin/clients", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: c.id, action: "set_market", value: market }),
    }).catch(() => null);
    setSavingFlags(false);
    if (!res?.ok) return alert(t("admin.clients.market.saveFailed"));
    setClients(p => p.map(x => x.id === c.id ? { ...x, market } : x));
    setDetail(prev => prev && prev.id === c.id ? { ...prev, market } : prev);
  };

  const toggleActive = async (c: Client) => {
    setToggling(c.id);
    const action = c.is_banned ? "activate" : "deactivate";
    await fetch("/api/admin/clients", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: c.id, action }),
    });
    setClients(p => p.map(x => x.id === c.id
      ? { ...x, is_banned: !c.is_banned, is_active: c.is_banned }
      : x
    ));
    if (detail?.id === c.id)
      setDetail(prev => prev ? { ...prev, is_banned: !c.is_banned, is_active: c.is_banned } : null);
    setToggling(null);
  };

  const closeDelete = () => {
    if (delBusy) return;
    setDelId(null);
    setDelPass("");
    setDelErr(null);
  };

  const handleDelete = async (id: string) => {
    if (!delPass) return setDelErr(t("admin.clients.errors.password_required"));
    setDelBusy(true);
    setDelErr(null);
    const res = await fetch(`/api/admin/clients?id=${id}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: delPass }),
    }).catch(() => null);
    setDelBusy(false);
    if (!res?.ok) {
      const body = (await res?.json().catch(() => null)) as { error?: string } | null;
      const key = `admin.clients.errors.${body?.error ?? ""}`;
      const known = t(key);
      setDelErr(known !== key ? known : t("admin.clients.deleteFailed", { reason: body?.error || `HTTP ${res?.status ?? "—"}` }));
      return;
    }
    setClients(p => p.filter(c => c.id !== id));
    setDelId(null);
    setDelPass("");
    if (detail?.id === id) setDetail(null);
  };

  const statusBadge = (c: Client) => {
    if (c.is_banned)   return { label: t("admin.clientsPage.banned"),    cls: "bg-red-500/10 border-red-500/20 text-red-400" };
    if (c.is_active)   return { label: t("admin.clientsPage.active"),    cls: "bg-emerald-500/10 border-emerald-500/20 text-emerald-400" };
    return               { label: t("admin.clientsPage.unconfirmed"), cls: "bg-slate-500/10 border-slate-500/20 text-slate-400" };
  };

  return (
    <AdminShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-2">
              <Users className="size-6 text-emerald-400"/> {t("admin.clientsPage.title")}
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              {t("admin.clientsPage.registered", { count: clients.length })} · {t("admin.clientsPage.activeCount", { count: clients.filter(c=>c.is_active&&!c.is_banned).length })} · {MARKETS.map((m) => `${clients.filter((c) => c.market === m).length} ${t(`admin.clients.market.${m}`)}`).join(" · ")} · {CHANNEL_ORDER.slice(0, 3).map((type) => `${clients.filter((c) => connectedTypes(c).includes(type)).length} ${CHANNEL_TYPE_LABELS[type]}`).join(" · ")}
            </p>
          </div>
          <button onClick={load} className="flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-700 text-slate-400 hover:text-white hover:bg-slate-800 text-xs font-semibold transition-colors">
            <RefreshCw className="size-3.5"/> {t("admin.clientsPage.refresh")}
          </button>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-slate-500"/>
            <input value={search} onChange={e=>setSearch(e.target.value)} placeholder={t("admin.clientsPage.searchPlaceholder")} aria-label={t("admin.clientsPage.searchPlaceholder")}
              className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-700 bg-slate-800 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500 transition-colors"/>
          </div>
          <select value={statusF} onChange={e=>setStatusF(e.target.value as FilterStatus)} aria-label={t("admin.clientsPage.statusFilter")}
            className="px-3 py-2.5 rounded-xl border border-slate-700 bg-slate-800 text-sm text-white focus:outline-none focus:border-emerald-500 transition-colors">
            <option value="all">{t("admin.clientsPage.allClients")}</option>
            <option value="active">{t("admin.clientsPage.active")}</option>
            <option value="inactive">{t("admin.clientsPage.unconfirmed")}</option>
            <option value="banned">{t("admin.clientsPage.banned")}</option>
          </select>
          <select value={channelF} onChange={e=>setChannelF(e.target.value as ChannelFilter)} aria-label={t("admin.clients.channelFilter")}
            className="px-3 py-2.5 rounded-xl border border-slate-700 bg-slate-800 text-sm text-white focus:outline-none focus:border-emerald-500 transition-colors">
            <option value="all">{t("admin.clients.allChannels")}</option>
            {CHANNEL_ORDER.map((type) => <option key={type} value={type}>{CHANNEL_TYPE_LABELS[type]}</option>)}
            <option value="none">{t("admin.clients.noChannels")}</option>
          </select>
          <select value={marketF} onChange={e=>setMarketF(e.target.value as "all" | Market)} aria-label={t("admin.clients.market.filter")}
            className="px-3 py-2.5 rounded-xl border border-slate-700 bg-slate-800 text-sm text-white focus:outline-none focus:border-emerald-500 transition-colors">
            <option value="all">{t("admin.clients.market.all")}</option>
            {MARKETS.map((m) => <option key={m} value={m}>{t(`admin.clients.market.${m}`)}</option>)}
          </select>
          <select value={planF} onChange={e=>setPlanF(e.target.value as PlanFilter)} aria-label={t("adminSubs.planBadge")}
            className="px-3 py-2.5 rounded-xl border border-slate-700 bg-slate-800 text-sm text-white focus:outline-none focus:border-emerald-500 transition-colors">
            <option value="all">{t("adminSubs.planBadge")}: {t("adminSubs.filters.all")}</option>
            <option value="paid">{t("adminSubs.planFilter.paid")}</option>
            {(["subscribed","canceling","past_due","free"] as const).map((p) => <option key={p} value={p}>{t(`adminSubs.state.${p}`)}</option>)}
          </select>
        </div>

        {/* Table */}
        <div className="rounded-xl border border-slate-800 bg-slate-900">
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="size-8 text-emerald-400 animate-spin"/>
            </div>
          ) : (
            <div className="overflow-x-auto overflow-y-visible">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-900/60">
                    {([
                      ["name",t("admin.clientsPage.colClient"),true],["market",t("admin.clients.market.label"),true],["email",t("admin.clientsPage.colEmail"),true],
                      ["status",t("admin.clientsPage.colStatus"),false],["plan",t("adminSubs.planBadge"),false],["channels",t("admin.clients.channels"),false],
                      ["contacts",t("admin.clientsPage.colContacts"),true],["conversations",t("admin.clientsPage.colConvos"),true],
                      ["joined_at",t("admin.clientsPage.colJoined"),true],["last_sign_in",t("admin.clientsPage.colLastLogin"),true],
                    ] as [SortKey|string,string,boolean][]).map(([k,label,sortable])=>(
                      <th key={k} className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide whitespace-nowrap">
                        {sortable
                          ? <button onClick={()=>toggleSort(k as SortKey)} className="flex items-center gap-1 hover:text-white transition-colors">{label}<SI k={k as SortKey}/></button>
                          : label}
                      </th>
                    ))}
                    <th className="px-4 py-3 w-10"/>
                  </tr>
                </thead>
                <tbody>
                  <AnimatePresence initial={false}>
                    {filtered.length === 0 ? (
                      <tr><td colSpan={11} className="px-4 py-12 text-center text-sm text-slate-500">{t("admin.clientsPage.noClients")}</td></tr>
                    ) : filtered.map((c, i) => {
                      const sb = statusBadge(c);
                      return (
                        <motion.tr key={c.id}
                          initial={{opacity:0,y:4}} animate={{opacity:1,y:0}} exit={{opacity:0}}
                          transition={{delay:i*0.02}}
                          className={cn("border-b border-slate-800/50 last:border-0 hover:bg-slate-800/30 transition-colors cursor-pointer", c.is_banned && "opacity-60")}
                          onClick={()=>setDetail(c)}
                        >
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <Avatar name={c.name} email={c.email}/>
                              <div>
                                <p className="font-semibold text-white">{c.name || "—"}</p>
                                {c.clinic_name && <p className="text-[10px] text-slate-500">{c.clinic_name}</p>}
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span className={cn("whitespace-nowrap text-[10px] font-bold px-2 py-0.5 rounded-full border", MARKET_CLS[c.market])}>{t(`admin.clients.market.${c.market}`)}</span>
                          </td>
                          <td className="px-4 py-3 text-slate-300 max-w-[160px] truncate">{c.email}</td>
                          <td className="px-4 py-3">
                            <span className={cn("text-[10px] font-bold px-2 py-0.5 rounded-full border", sb.cls)}>{sb.label}</span>
                          </td>
                          <td className="px-4 py-3">
                            <span className={cn("whitespace-nowrap text-[10px] font-bold px-2 py-0.5 rounded-full border", PLAN_CLS[c.plan ?? "free"])}>{t(`adminSubs.state.${c.plan ?? "free"}`)}</span>
                            {c.plan_renews_at && <p className="mt-1 whitespace-nowrap text-[10px] text-slate-500">{t("adminSubs.planFilter.renews", { date: new Intl.DateTimeFormat("es-PE", { dateStyle: "medium", timeZone: "America/Lima" }).format(new Date(c.plan_renews_at)) })}</p>}
                          </td>
                          <td className="px-4 py-3">
                            {c.channels.length === 0 ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border bg-slate-500/10 border-slate-500/20 text-slate-400"><WifiOff className="size-2.5"/>{t("admin.clients.none")}</span>
                            ) : (
                              <span className="flex items-center gap-1" aria-label={connectedTypes(c).map((type) => CHANNEL_TYPE_LABELS[type]).join(", ") || t("admin.clients.none")}>
                                {CHANNEL_ORDER.filter((type) => c.channels.some((ch) => ch.type === type)).map((type) => {
                                  const live = c.channels.some((ch) => ch.type === type && ch.status === "connected");
                                  return <ChannelIcon key={type} type={type} size={22} className={cn(!live && "opacity-30 grayscale")} />;
                                })}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-slate-400 tabular-nums">{c.contacts}</td>
                          <td className="px-4 py-3 text-slate-400 tabular-nums">{c.conversations}</td>
                          <td className="px-4 py-3 text-slate-400 whitespace-nowrap">{fmt(c.joined_at)}</td>
                          <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{fmt(c.last_sign_in)}</td>
                          <td className="px-4 py-3" onClick={e=>e.stopPropagation()}>
                            <button
                              onClick={(e) => {
                                const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                                setMenuPos({ top: rect.bottom + 6, right: window.innerWidth - rect.right });
                                setOpenMenu(openMenu === c.id ? null : c.id);
                              }}
                              aria-label={t("admin.clientsPage.actions")}
                              className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-700 hover:text-white transition-colors"
                            >
                              <MoreVertical className="size-4"/>
                            </button>
                          </td>
                        </motion.tr>
                      );
                    })}
                  </AnimatePresence>
                </tbody>
              </table>
            </div>
          )}
          <div className="px-4 py-3 border-t border-slate-800 bg-slate-900/60 rounded-b-xl flex items-center justify-between text-xs text-slate-500">
            <span>{t("admin.clientsPage.showing", { shown: filtered.length, total: clients.length })}</span>
            <button onClick={()=>{setSearch("");setStatusF("all");}} className="flex items-center gap-1 hover:text-white transition-colors">
              <RefreshCw className="size-3"/>{t("admin.clientsPage.reset")}
            </button>
          </div>
        </div>

        {/* Portal dropdown menu — renders at document.body to escape all overflow containers */}
        {openMenu && typeof document !== "undefined" && createPortal(
          <>
            {/* Backdrop to close */}
            <div className="fixed inset-0 z-[99]" onClick={() => setOpenMenu(null)} />
            <AnimatePresence>
              {(() => {
                const c = filtered.find(x => x.id === openMenu);
                if (!c) return null;
                return (
                  <motion.div
                    key="menu"
                    initial={{opacity:0,scale:0.95,y:-4}}
                    animate={{opacity:1,scale:1,y:0}}
                    exit={{opacity:0,scale:0.95}}
                    style={{ position:"fixed", top: menuPos.top, right: menuPos.right, zIndex: 100 }}
                    className="w-40 rounded-xl border border-slate-700 bg-slate-800 shadow-2xl overflow-hidden"
                    onClick={e => e.stopPropagation()}
                  >
                    {c.owner_id && (
                      <button
                        onClick={() => { void enterAs(c); setOpenMenu(null); }}
                        className="flex items-center gap-2 w-full px-3 py-2.5 text-xs font-semibold text-sky-400 hover:bg-sky-500/10 transition-colors"
                      >
                        <LogIn className="size-3.5"/> {t("admin.impersonation.enter")}
                      </button>
                    )}
                    <button
                      onClick={() => { toggleActive(c); setOpenMenu(null); }}
                      className={cn("flex items-center gap-2 w-full px-3 py-2.5 text-xs font-semibold transition-colors",
                        c.is_banned ? "text-emerald-400 hover:bg-emerald-500/10" : "text-amber-400 hover:bg-amber-500/10")}
                    >
                      {toggling === c.id ? <Loader2 className="size-3.5 animate-spin"/> : c.is_banned ? <ShieldCheck className="size-3.5"/> : <ShieldOff className="size-3.5"/>}
                      {c.is_banned ? t("admin.clientsPage.activate") : t("admin.clientsPage.deactivate")}
                    </button>
                    <button
                      onClick={() => { setDelId(c.id); setOpenMenu(null); }}
                      className="flex items-center gap-2 w-full px-3 py-2.5 text-xs font-semibold text-red-400 hover:bg-red-500/10 transition-colors"
                    >
                      <Trash2 className="size-3.5"/> {t("admin.clientsPage.delete")}
                    </button>
                  </motion.div>
                );
              })()}
            </AnimatePresence>
          </>,
          document.body
        )}

        {/* Detail drawer + delete confirm */}
        <AnimatePresence>
          {detail && (
            <div className="fixed inset-0 z-50 flex justify-end">
              <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}
                className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={()=>setDetail(null)}/>
              <motion.div initial={{x:"100%"}} animate={{x:0}} exit={{x:"100%"}}
                transition={{duration:0.2,ease:"easeInOut"}}
                className="relative w-full max-w-sm h-full overflow-y-auto bg-slate-900 border-l border-slate-800 shadow-2xl flex flex-col"
                onClick={e=>e.stopPropagation()}
              >
                <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 sticky top-0 bg-slate-900 z-10">
                  <h3 className="font-bold text-white">{t("admin.clientsPage.profileTitle")}</h3>
                  <button onClick={()=>setDetail(null)} aria-label={t("admin.clientsPage.close")} className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:bg-slate-800 transition-colors">
                    <X className="size-4"/>
                  </button>
                </div>

                <div className="p-5 space-y-5 flex-1">
                  {/* Avatar + name */}
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 text-2xl font-bold">
                      {(detail.name || detail.email).charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <h4 className="text-lg font-bold text-white">{detail.name || "—"}</h4>
                      <p className="text-sm text-slate-400">{detail.email}</p>
                      <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                        {(() => { const sb = statusBadge(detail); return (
                          <span className={cn("text-[10px] font-bold px-2 py-0.5 rounded-full border", sb.cls)}>{sb.label}</span>
                        ); })()}
                        {connectedTypes(detail).map((type) => (
                          <span key={type} className="text-[10px] font-bold px-2 py-0.5 rounded-full border bg-emerald-500/10 border-emerald-500/20 text-emerald-400">{CHANNEL_TYPE_LABELS[type]}</span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Stats grid */}
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { label:t("admin.clientsPage.statContacts"),    value:detail.contacts,      icon:Users },
                      { label:t("admin.clientsPage.statConvos"),      value:detail.conversations, icon:MessageSquare },
                      { label:t("admin.clientsPage.statBroadcasts"),  value:detail.broadcasts,    icon:Radio },
                      { label:t("admin.clientsPage.statAutomations"), value:detail.automations,   icon:Zap },
                      { label:t("admin.clientsPage.statOpenConvos"), value:detail.open_conversations, icon:MessageSquare },
                    ].map(m=>(
                      <div key={m.label} className="rounded-xl border border-slate-800 bg-slate-800/50 p-2.5 text-center">
                        <p className="text-[9px] text-slate-500 uppercase tracking-wide">{m.label}</p>
                        <p className="text-lg font-bold text-white mt-0.5">{m.value}</p>
                      </div>
                    ))}
                  </div>

                  {/* Account info */}
                  <div className="space-y-2.5">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">{t("admin.clientsPage.account")}</p>
                    {[
                      { label:t("admin.clientsPage.provider"),   value:detail.provider },
                      { label:t("admin.clientsPage.role"),       value:roleLabel(detail.role) },
                      { label:t("admin.clientsPage.confirmed"),  value:detail.confirmed ? t("admin.clientsPage.yes") : t("admin.clientsPage.no") },
                      { label:t("admin.clientsPage.joined"),     value:fmt(detail.joined_at) },
                      { label:t("admin.clientsPage.lastLogin"),  value:fmt(detail.last_sign_in) },
                    ].map(r=>(
                      <div key={r.label} className="flex items-center justify-between text-xs">
                        <span className="text-slate-400">{r.label}</span>
                        <span className="font-medium text-white">{r.value}</span>
                      </div>
                    ))}
                  </div>

                  {/* Channels */}
                  <div className="space-y-2.5">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">{t("admin.clients.channels")}</p>
                    {detail.channels.length === 0 ? (
                      <p className="text-xs text-slate-400">{t("admin.clients.noChannelsYet")}</p>
                    ) : (
                      <ul className="space-y-2">
                        {[...detail.channels]
                          .sort((a, b) => CHANNEL_ORDER.indexOf(a.type) - CHANNEL_ORDER.indexOf(b.type))
                          .map((ch) => (
                            <li key={`${ch.type}-${ch.external_id}`} className="rounded-xl border border-slate-800 bg-slate-800/50 p-2.5">
                              <div className="flex items-center gap-2">
                                <ChannelIcon type={ch.type} size={20} />
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate text-xs font-semibold text-white">{CHANNEL_TYPE_LABELS[ch.type]} · {ch.handle || ch.name}</span>
                                  <span className="block truncate text-[10px] text-slate-500">
                                    {ch.type === "whatsapp" && ch.waba_id ? `WABA ${ch.waba_id} · ` : ""}ID {ch.external_id} · {fmt(ch.connected_at)}
                                  </span>
                                </span>
                                <span className={cn("shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full border", CHANNEL_STATUS_CLS[ch.status] ?? CHANNEL_STATUS_CLS.disconnected)}>
                                  {t(`admin.clients.status.${ch.status in CHANNEL_STATUS_CLS ? ch.status : "disconnected"}`)}
                                </span>
                              </div>
                              {ch.status_detail && ch.status !== "connected" && <p className="mt-1.5 text-[10px] text-red-300">{ch.status_detail}</p>}
                            </li>
                          ))}
                      </ul>
                    )}
                  </div>

                  {/* Peru or Venezuela: how it pays */}
                  <div className="space-y-1.5">
                    <label htmlFor="client-market" className="text-[10px] font-bold uppercase tracking-widest text-slate-500">{t("admin.clients.market.label")}</label>
                    <select id="client-market" value={detail.market} disabled={savingFlags} onChange={(e) => void setMarket(detail, e.target.value as Market)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-sm text-white focus:outline-none focus:border-emerald-500">
                      {MARKETS.map((m) => <option key={m} value={m}>{t(`admin.clients.market.${m}`)}</option>)}
                    </select>
                    <p className="text-[10px] text-slate-500">{t("admin.clients.market.hint")}</p>
                  </div>

                  {/* Courtesy: unlimited accounts without the plan */}
                  <label className="flex items-start gap-2.5 text-sm text-slate-200">
                    <input
                      type="checkbox"
                      className="mt-0.5 size-4 accent-emerald-500"
                      checked={!!detail.unlimited_accounts}
                      disabled={savingFlags}
                      onChange={(e) => void setUnlimited(detail, e.target.checked)}
                    />
                    <span>
                      {t("admin.clients.unlimited.label")}
                      <span className="block text-[10px] text-slate-500">{t("admin.clients.unlimited.hint")}</span>
                    </span>
                  </label>

                  {/* Test business: Culqi charges it with the test keys */}
                  <label className="flex items-start gap-2.5 text-sm text-slate-200">
                    <input
                      type="checkbox"
                      className="mt-0.5 size-4 accent-amber-500"
                      checked={!!detail.culqi_sandbox}
                      disabled={savingFlags}
                      onChange={(e) => void setCulqiSandbox(detail, e.target.checked)}
                    />
                    <span>
                      {t("admin.clients.culqiSandbox.label")}
                      <span className="block text-[10px] text-slate-500">{t("admin.clients.culqiSandbox.hint")}</span>
                    </span>
                  </label>

                  {/* Business */}
                  {detail.clinic_name && (
                    <div className="space-y-2.5">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">{t("admin.clients.business")}</p>
                      {[
                        { label:t("admin.clientsPage.bizName"),  value:detail.clinic_name },
                        { label:t("admin.clientsPage.bizType"),  value:detail.clinic_type ?? "—" },
                        { label:t("admin.clientsPage.bizCity"),  value:detail.clinic_city ?? "—" },
                        { label:t("admin.clientsPage.bizPhone"), value:detail.clinic_phone ?? "—" },
                      ].map(r=>(
                        <div key={r.label} className="flex items-center justify-between text-xs">
                          <span className="text-slate-400">{r.label}</span>
                          <span className="font-medium text-white">{r.value}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Actions */}
                  <div className="space-y-2 pt-2">
                    {detail.owner_id && (
                      <button
                        onClick={() => void enterAs(detail)}
                        disabled={entering === detail.id}
                        className="w-full py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-colors bg-sky-500/10 border-sky-500/20 text-sky-400 hover:bg-sky-500/20 disabled:opacity-60"
                      >
                        {entering === detail.id ? <Loader2 className="size-3.5 animate-spin"/> : <LogIn className="size-3.5"/>}
                        {entering === detail.id ? t("admin.impersonation.entering") : t("admin.impersonation.enter")}
                      </button>
                    )}
                    <button
                      onClick={()=>toggleActive(detail)}
                      disabled={toggling===detail.id}
                      className={cn(
                        "w-full py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-colors",
                        detail.is_banned
                          ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400 hover:bg-emerald-500/20"
                          : "bg-amber-500/10 border-amber-500/20 text-amber-400 hover:bg-amber-500/20"
                      )}
                    >
                      {toggling===detail.id
                        ? <Loader2 className="size-3.5 animate-spin"/>
                        : detail.is_banned ? <ShieldCheck className="size-3.5"/> : <ShieldOff className="size-3.5"/>}
                      {detail.is_banned ? t("admin.clientsPage.activateClient") : t("admin.clientsPage.deactivateClient")}
                    </button>
                    <button onClick={()=>{setDelId(detail.id);setDetail(null);}}
                      className="w-full py-2.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs font-bold hover:bg-red-500/20 transition-colors flex items-center justify-center gap-2">
                      <Trash2 className="size-3.5"/>{t("admin.clientsPage.deleteClient")}
                    </button>
                  </div>
                </div>
              </motion.div>
            </div>
          )}

          {/* Delete confirm */}
          {delId && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}
                className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={closeDelete}/>
              <motion.div initial={{opacity:0,x:40}} animate={{opacity:1,x:0}} exit={{opacity:0,x:40}} transition={{duration:0.2,ease:"easeInOut"}}
                className="relative w-full max-w-sm rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center mx-auto">
                  <Trash2 className="size-6 text-red-400"/>
                </div>
                <div className="text-center">
                  <h3 className="font-bold text-white">{t("admin.clients.deleteTitle")}</h3>
                  {(() => {
                    const c = clients.find((x) => x.id === delId);
                    return c ? <p className="mt-1 text-sm font-semibold text-red-300">{c.clinic_name || c.name} · {c.email}</p> : null;
                  })()}
                  <p className="text-sm text-slate-400 mt-1">{t("admin.clients.deleteBody")}</p>
                </div>
                <form
                  className="space-y-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleDelete(delId);
                  }}
                >
                  <div>
                    <label htmlFor="delete-admin-password" className="mb-1.5 block text-xs font-semibold text-slate-300">
                      {t("admin.clients.passwordLabel")}
                    </label>
                    <input
                      id="delete-admin-password"
                      type="password"
                      autoComplete="current-password"
                      autoFocus
                      value={delPass}
                      onChange={(e) => setDelPass(e.target.value)}
                      aria-invalid={!!delErr}
                      aria-describedby={delErr ? "delete-admin-error" : undefined}
                      className="w-full rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-red-500 focus:outline-none"
                    />
                    {delErr && <p id="delete-admin-error" role="alert" className="mt-1.5 text-xs text-red-300">{delErr}</p>}
                  </div>
                  <div className="flex gap-3">
                    <button type="button" onClick={closeDelete} disabled={delBusy} className="flex-1 py-2.5 rounded-xl border border-slate-700 text-sm font-semibold text-slate-400 hover:bg-slate-800 transition-colors disabled:opacity-50">{t("admin.clients.cancel")}</button>
                    <button type="submit" disabled={delBusy || !delPass} className="flex flex-1 items-center justify-center gap-2 py-2.5 rounded-xl bg-red-500 text-white text-sm font-semibold hover:bg-red-400 transition-colors disabled:opacity-50">
                      {delBusy && <Loader2 className="size-4 animate-spin" />}
                      {t("admin.clients.deleteConfirm")}
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>
    </AdminShell>
  );
}
