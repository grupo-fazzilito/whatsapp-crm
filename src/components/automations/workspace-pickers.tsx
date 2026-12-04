"use client"

import { createContext, useContext, useEffect, useState, type ReactNode } from "react"

import { Input } from "@/components/ui/input"
import { useT } from "@/i18n/client"
import { cn } from "@/lib/utils"
import { normalizeSchedule, scheduleFormValues, scheduleTagId, scheduleToConfig, type Schedule } from "@/lib/automations/schedule"

// ------------------------------------------------------------
// Selects the automation builder fills from the workspace's own lists
// (tags, team members, pipelines and stages, approved WhatsApp templates)
// so nobody has to paste an id, plus the «Programada» schedule picker.
// ------------------------------------------------------------

export interface PickTag {
  id: string
  name: string
}
export interface PickMember {
  user_id: string
  name: string
}
export interface PickPipeline {
  id: string
  name: string
}
export interface PickTemplate {
  id: string
  name: string
  language: string
}

interface Lists {
  tags: PickTag[]
  members: PickMember[]
  pipelines: PickPipeline[]
  templates: PickTemplate[]
  loaded: boolean
}

const EMPTY: Lists = { tags: [], members: [], pipelines: [], templates: [], loaded: false }
const ListsContext = createContext<Lists>(EMPTY)

async function getList<T>(url: string, key: string): Promise<T[]> {
  try {
    const res = await fetch(url, { cache: "no-store" })
    if (!res.ok) return []
    const body = (await res.json()) as Record<string, unknown>
    return Array.isArray(body[key]) ? (body[key] as T[]) : []
  } catch {
    return []
  }
}

/** Loads the workspace lists once for the whole builder. */
export function WorkspaceListsProvider({ children }: { children: ReactNode }) {
  const [lists, setLists] = useState<Lists>(EMPTY)
  useEffect(() => {
    let alive = true
    Promise.all([
      getList<{ id: string; name: string }>("/api/tags", "tags"),
      getList<{ user_id: string; status?: string; profile?: { full_name?: string | null; email?: string | null } | null }>(
        "/api/workspaces/members",
        "members",
      ),
      getList<{ id: string; name: string }>("/api/pipelines", "pipelines"),
      getList<{ id: string; name: string; language?: string | null; status?: string | null }>("/api/whatsapp/templates", "templates"),
    ]).then(([tags, members, pipelines, templates]) => {
      if (!alive) return
      setLists({
        tags: tags.map((t) => ({ id: t.id, name: t.name })).sort((a, b) => a.name.localeCompare(b.name)),
        members: members
          .filter((m) => !m.status || m.status === "active")
          .map((m) => ({ user_id: m.user_id, name: m.profile?.full_name || m.profile?.email || m.user_id })),
        pipelines: pipelines.map((p) => ({ id: p.id, name: p.name })),
        templates: templates
          .filter((t) => t.status === "Approved")
          .map((t) => ({ id: t.id, name: t.name, language: t.language || "es" })),
        loaded: true,
      })
    })
    return () => {
      alive = false
    }
  }, [])
  return <ListsContext.Provider value={lists}>{children}</ListsContext.Provider>
}

export function useWorkspaceLists(): Lists {
  return useContext(ListsContext)
}

export const selectCls =
  "w-full rounded-md border border-slate-700 bg-slate-800 px-2 py-1.5 text-sm text-white focus:border-primary focus:outline-none disabled:opacity-60"

/** Keeps a saved value that isn't in the list (deleted, or not loaded yet) visible instead of dropping it. */
function MissingOption({ value, known, loaded }: { value: string; known: boolean; loaded: boolean }) {
  const t = useT()
  if (!value || known) return null
  return <option value={value}>{loaded ? t("automations.pickers.missing") : t("automations.pickers.loading")}</option>
}

function EmptyHint({ show, text }: { show: boolean; text: string }) {
  if (!show) return null
  return <p className="mt-1 text-[11px] text-amber-300/90">{text}</p>
}

export function TagSelect({
  value,
  onChange,
  emptyLabel,
  id,
}: {
  value: string
  onChange: (v: string) => void
  /** Label of the empty choice; defaults to «Elige una etiqueta…». */
  emptyLabel?: string
  id?: string
}) {
  const t = useT()
  const { tags, loaded } = useWorkspaceLists()
  return (
    <>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={selectCls}>
        <option value="">{emptyLabel ?? t("automations.pickers.pickTag")}</option>
        <MissingOption value={value} known={tags.some((x) => x.id === value)} loaded={loaded} />
        {tags.map((tag) => (
          <option key={tag.id} value={tag.id}>
            {tag.name}
          </option>
        ))}
      </select>
      <EmptyHint show={loaded && tags.length === 0} text={t("automations.pickers.noTags")} />
    </>
  )
}

export function MemberSelect({
  value,
  onChange,
  emptyLabel,
  id,
}: {
  value: string
  onChange: (v: string) => void
  emptyLabel?: string
  id?: string
}) {
  const t = useT()
  const { members, loaded } = useWorkspaceLists()
  return (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={selectCls}>
      <option value="">{emptyLabel ?? t("automations.pickers.pickMember")}</option>
      <MissingOption value={value} known={members.some((m) => m.user_id === value)} loaded={loaded} />
      {members.map((m) => (
        <option key={m.user_id} value={m.user_id}>
          {m.name}
        </option>
      ))}
    </select>
  )
}

export function PipelineSelect({ value, onChange, id }: { value: string; onChange: (v: string) => void; id?: string }) {
  const t = useT()
  const { pipelines, loaded } = useWorkspaceLists()
  return (
    <>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={selectCls}>
        <option value="">{t("automations.pickers.pickPipeline")}</option>
        <MissingOption value={value} known={pipelines.some((p) => p.id === value)} loaded={loaded} />
        {pipelines.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
      <EmptyHint show={loaded && pipelines.length === 0} text={t("automations.pickers.noPipelines")} />
    </>
  )
}

/** Stages of one pipeline, loaded when the pipeline changes. */
export function StageSelect({
  pipelineId,
  value,
  onChange,
  id,
}: {
  pipelineId: string
  value: string
  onChange: (v: string) => void
  id?: string
}) {
  const t = useT()
  const [state, setState] = useState<{ pipelineId: string; stages: { id: string; name: string }[] } | null>(null)
  useEffect(() => {
    if (!pipelineId) return
    let alive = true
    getList<{ id: string; name: string }>(`/api/pipelines/${pipelineId}/stages`, "stages").then((stages) => {
      if (alive) setState({ pipelineId, stages: stages.map((s) => ({ id: s.id, name: s.name })) })
    })
    return () => {
      alive = false
    }
  }, [pipelineId])
  const loaded = !!pipelineId && state?.pipelineId === pipelineId
  const stages = loaded ? state!.stages : []
  return (
    <select
      id={id}
      value={value}
      disabled={!pipelineId}
      onChange={(e) => onChange(e.target.value)}
      className={selectCls}
    >
      <option value="">{pipelineId ? t("automations.pickers.pickStage") : t("automations.pickers.pickPipelineFirst")}</option>
      <MissingOption value={value} known={stages.some((s) => s.id === value)} loaded={loaded} />
      {stages.map((s) => (
        <option key={s.id} value={s.id}>
          {s.name}
        </option>
      ))}
    </select>
  )
}

/** Approved WhatsApp templates; choosing one sets its name and language. */
export function TemplateSelect({
  name,
  language,
  onChange,
  id,
}: {
  name: string
  language: string
  onChange: (v: { template_name: string; language: string }) => void
  id?: string
}) {
  const t = useT()
  const { templates, loaded } = useWorkspaceLists()
  const key = name ? `${name}::${language}` : ""
  const known = templates.some((x) => `${x.name}::${x.language}` === key)
  return (
    <>
      <select
        id={id}
        value={key}
        onChange={(e) => {
          const tpl = templates.find((x) => `${x.name}::${x.language}` === e.target.value)
          onChange(tpl ? { template_name: tpl.name, language: tpl.language } : { template_name: "", language })
        }}
        className={selectCls}
      >
        <option value="">{t("automations.pickers.pickTemplate")}</option>
        {key && !known && (
          <option value={key}>
            {loaded ? t("automations.pickers.templateNotApproved", { name }) : t("automations.pickers.loading")}
          </option>
        )}
        {templates.map((x) => (
          <option key={x.id} value={`${x.name}::${x.language}`}>
            {x.name} ({x.language})
          </option>
        ))}
      </select>
      <EmptyHint show={loaded && templates.length === 0} text={t("automations.pickers.noTemplates")} />
    </>
  )
}

// ------------------------------------------------------------
// «Programada»: when it runs and for whom
// ------------------------------------------------------------

/** Monday first, as people read a week here. 0 = Sunday. */
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]

export function SchedulePicker({
  config,
  onChange,
}: {
  config: Record<string, unknown>
  onChange: (c: Record<string, unknown>) => void
}) {
  const t = useT()
  const schedule = scheduleFormValues(config)
  const tagId = scheduleTagId(config) ?? ""
  const legacy = typeof config.schedule === "string" && config.schedule.trim() && !config.time ? config.schedule.trim() : null
  const unreadable = legacy !== null && normalizeSchedule(config) === null

  const set = (patch: Partial<Schedule>, nextTag: string = tagId) => onChange(scheduleToConfig({ ...schedule, ...patch }, nextTag))
  const toggleDay = (d: number) => {
    const all = schedule.days.length === 0 ? [...WEEK_ORDER] : schedule.days
    const next = all.includes(d) ? all.filter((x) => x !== d) : [...all, d]
    if (next.length === 0) return // at least one day
    set({ days: next.length === 7 ? [] : next.sort((a, b) => a - b) })
  }

  return (
    <div className="space-y-3">
      {unreadable && <p className="text-[11px] text-amber-300/90">{t("automations.schedule.legacyUnreadable", { value: legacy })}</p>}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-400" htmlFor="schedule-repeat">
            {t("automations.schedule.repeat")}
          </label>
          <select
            id="schedule-repeat"
            value={schedule.repeat}
            onChange={(e) => set({ repeat: e.target.value === "once" ? "once" : "weekly" })}
            className={selectCls}
          >
            <option value="weekly">{t("automations.schedule.weekly")}</option>
            <option value="once">{t("automations.schedule.once")}</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-400" htmlFor="schedule-time">
            {t("automations.schedule.time")}
          </label>
          <Input
            id="schedule-time"
            type="time"
            value={schedule.time}
            onChange={(e) => e.target.value && set({ time: e.target.value })}
            className="bg-slate-800 text-white"
          />
        </div>
      </div>

      {schedule.repeat === "weekly" ? (
        <div>
          <span className="mb-1 block text-xs font-medium text-slate-400">{t("automations.schedule.days")}</span>
          <div className="flex flex-wrap gap-1" role="group" aria-label={t("automations.schedule.days")}>
            {WEEK_ORDER.map((d) => {
              const on = schedule.days.length === 0 || schedule.days.includes(d)
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={on}
                  title={t(`automations.schedule.dayNames.${d}`)}
                  onClick={() => toggleDay(d)}
                  className={cn(
                    "h-8 w-8 rounded-full border text-xs font-medium transition-colors",
                    on ? "border-primary bg-primary/20 text-primary" : "border-slate-700 bg-slate-800 text-slate-400 hover:text-white",
                  )}
                >
                  {t(`automations.schedule.dayShort.${d}`)}
                </button>
              )
            })}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            {schedule.days.length === 0 ? t("automations.schedule.everyDay") : t("automations.schedule.someDays")}
          </p>
        </div>
      ) : (
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-400" htmlFor="schedule-date">
            {t("automations.schedule.date")}
          </label>
          <Input
            id="schedule-date"
            type="date"
            value={schedule.date ?? ""}
            onChange={(e) => set({ date: e.target.value || null })}
            className="bg-slate-800 text-white"
          />
        </div>
      )}
      <p className="text-[11px] text-slate-500">{t("automations.schedule.timeZoneHint")}</p>

      <div>
        <label className="mb-1 block text-xs font-medium text-slate-400" htmlFor="schedule-audience">
          {t("automations.schedule.audience")}
        </label>
        <TagSelect
          id="schedule-audience"
          value={tagId}
          onChange={(v) => set({}, v)}
          emptyLabel={t("automations.schedule.noAudience")}
        />
        <p className="mt-1 text-[11px] text-slate-500">
          {tagId ? t("automations.schedule.audienceHint") : t("automations.schedule.noAudienceHint")}
        </p>
      </div>
    </div>
  )
}

/** Short text for the trigger card: «Lun, Mié, Vie · 09:00». */
export function scheduleSummary(config: Record<string, unknown>, t: (k: string, p?: Record<string, string | number>) => string): string {
  const s = normalizeSchedule(config)
  if (!s) return t("automations.schedule.notSet")
  if (s.repeat === "once") return t("automations.schedule.summaryOnce", { date: s.date ?? "?", time: s.time })
  const days = s.days.length === 0 ? t("automations.schedule.everyDay") : WEEK_ORDER.filter((d) => s.days.includes(d)).map((d) => t(`automations.schedule.dayNames.${d}`)).join(", ")
  return `${days} · ${s.time}`
}
