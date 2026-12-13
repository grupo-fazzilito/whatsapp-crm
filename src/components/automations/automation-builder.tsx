"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import {
  ArrowLeft,
  ChevronDown,
  Plus,
  Trash2,
  GripVertical,
  MessageSquare,
  FileText,
  Tag,
  TagIcon,
  UserCheck,
  PencilLine,
  Briefcase,
  Hourglass,
  GitBranch,
  Webhook,
  CircleSlash,
  Zap,
  Loader2,
  ArrowDown,
  ArrowUp,
  Sparkles,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import type {
  AutomationStepType,
  AutomationTriggerType,
  KeywordMatchTriggerConfig,
} from "@/types"
import { cn } from "@/lib/utils"
import { OriginTriggerConfig } from "@/components/origin/origin-trigger-config"
import { useT } from "@/i18n/client"
import type { Translator } from "@/i18n/translate"
import {
  AiFollowupEditor,
  BuilderDataProvider,
  FollowupReview,
  NoReplyConfig,
  issueText,
  noReplyDefaults,
  noReplySummary,
} from "./followup-config"
import {
  MemberSelect,
  PipelineSelect,
  SchedulePicker,
  StageSelect,
  TagSelect,
  TemplateSelect,
  WorkspaceListsProvider,
  scheduleSummary,
  selectCls,
} from "./workspace-pickers"
import { scheduleFormValues, scheduleTagId, scheduleToConfig } from "@/lib/automations/schedule"

// ------------------------------------------------------------
// Types (builder-local — mirror the flattened rows we POST)
// ------------------------------------------------------------

export interface BuilderStep {
  /** Client id; the API assigns real UUIDs server-side. */
  cid: string
  step_type: AutomationStepType
  step_config: Record<string, unknown>
  branches?: { yes: BuilderStep[]; no: BuilderStep[] }
}

export interface BuilderInitial {
  id?: string
  name: string
  description: string
  trigger_type: AutomationTriggerType
  trigger_config: Record<string, unknown>
  is_active: boolean
  steps: BuilderStep[]
}

// ------------------------------------------------------------
// Step metadata — one source of truth for icon + label + border color
// ------------------------------------------------------------

interface StepMeta {
  label: string
  icon: typeof Zap
  /** Left-border accent color per spec. */
  border: string
  /** Translation key (newer steps); preferred over `label`. */
  i18nKey?: string
}

const STEP_META: Record<AutomationStepType, StepMeta> = {
  send_message: { label: "Send Message", icon: MessageSquare, border: "border-l-primary", i18nKey: "automations.steps.send_message" },
  send_template: { label: "Send Template", icon: FileText, border: "border-l-primary", i18nKey: "automations.steps.send_template" },
  add_tag: { label: "Add Tag", icon: Tag, border: "border-l-primary", i18nKey: "automations.steps.add_tag" },
  remove_tag: { label: "Remove Tag", icon: TagIcon, border: "border-l-primary", i18nKey: "automations.steps.remove_tag" },
  assign_conversation: { label: "Assign Conversation", icon: UserCheck, border: "border-l-primary", i18nKey: "automations.steps.assign_conversation" },
  update_contact_field: { label: "Update Contact Field", icon: PencilLine, border: "border-l-primary", i18nKey: "automations.steps.update_contact_field" },
  create_deal: { label: "Create Deal", icon: Briefcase, border: "border-l-primary", i18nKey: "automations.steps.create_deal" },
  wait: { label: "Wait", icon: Hourglass, border: "border-l-slate-500", i18nKey: "automations.steps.wait" },
  condition: { label: "Condition (If/Else)", icon: GitBranch, border: "border-l-amber-500", i18nKey: "automations.steps.condition" },
  send_webhook: { label: "Send Webhook", icon: Webhook, border: "border-l-primary", i18nKey: "automations.steps.send_webhook" },
  close_conversation: { label: "Close Conversation", icon: CircleSlash, border: "border-l-primary", i18nKey: "automations.steps.close_conversation" },
  ai_followup: { label: "AI follow-up", icon: Sparkles, border: "border-l-violet-500", i18nKey: "followups.step.label" },
}

function stepLabel(type: AutomationStepType, t: Translator): string {
  const meta = STEP_META[type]
  return meta.i18nKey ? t(meta.i18nKey) : meta.label
}

const ADDABLE_STEPS: AutomationStepType[] = [
  "send_message",
  "ai_followup",
  "send_template",
  "add_tag",
  "remove_tag",
  "assign_conversation",
  "update_contact_field",
  "create_deal",
  "wait",
  "condition",
  "send_webhook",
  "close_conversation",
]

// English label/hint are fallbacks; the UI reads automations.triggers.<type>.*
const TRIGGER_OPTIONS: { value: AutomationTriggerType; label: string; hint: string }[] = [
  { value: "new_message_received", label: "New Message Received", hint: "Any incoming message" },
  {
    value: "first_inbound_message",
    label: "First Message from Contact",
    hint: "First time this contact ever messages you (works for manually-added contacts too)",
  },
  { value: "keyword_match", label: "Keyword Match", hint: "Message contains specific keyword(s)" },
  { value: "new_contact_created", label: "New Contact Created", hint: "When a contact is auto-created from an incoming message" },
  { value: "conversation_assigned", label: "Conversation Assigned", hint: "When assigned to an agent" },
  { value: "tag_added", label: "Tag Added", hint: "When a tag is added to a contact" },
  { value: "time_based", label: "Time-Based", hint: "On a recurring schedule" },
  // Label/hint come from i18n (followups.trigger.*).
  { value: "no_reply", label: "Customer didn't reply", hint: "" },
  // Label/hint come from i18n (origin.automation.*).
  { value: "origin_touch", label: "Arrives from an ad or link", hint: "" },
]

function triggerLabel(type: AutomationTriggerType, t: Translator): string {
  if (type === "no_reply") return t("followups.trigger.label")
  if (type === "origin_touch") return t("origin.automation.label")
  return translated(t, `automations.triggers.${type}.label`, TRIGGER_OPTIONS.find((o) => o.value === type)?.label ?? type)
}

function triggerHint(type: AutomationTriggerType, t: Translator): string {
  if (type === "no_reply") return t("followups.trigger.hint")
  if (type === "origin_touch") return t("origin.automation.hint")
  return translated(t, `automations.triggers.${type}.hint`, TRIGGER_OPTIONS.find((o) => o.value === type)?.hint ?? "")
}

/** `t(key)`, or `fallback` when the key has no translation. */
function translated(t: Translator, key: string, fallback: string): string {
  const out = t(key)
  return out === key ? fallback : out
}

function cid(): string {
  return (
    "c_" +
    (typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : Math.random().toString(36).slice(2) + Date.now().toString(36))
  )
}

function blankConfig(type: AutomationStepType): Record<string, unknown> {
  switch (type) {
    case "send_message":
      return { text: "" }
    case "send_template":
      return { template_name: "", language: "" }
    case "add_tag":
    case "remove_tag":
      return { tag_id: "" }
    case "assign_conversation":
      return { mode: "round_robin" }
    case "update_contact_field":
      return { field: "name", value: "" }
    case "create_deal":
      return { pipeline_id: "", stage_id: "", title: "", value: 0 }
    case "wait":
      return { amount: 1, unit: "hours" }
    case "condition":
      return { subject: "tag_presence", operand: "", value: "" }
    case "send_webhook":
      return { url: "", headers: {}, body_template: "" }
    case "close_conversation":
      return {}
    case "ai_followup":
      return { instructions: "" }
    default:
      return {}
  }
}

// ------------------------------------------------------------
// Main builder component
// ------------------------------------------------------------

export function AutomationBuilder({ initial }: { initial: BuilderInitial }) {
  const router = useRouter()
  const t = useT()
  const isEditing = !!initial.id
  const [state, setState] = useState<BuilderInitial>(initial)
  const [saving, setSaving] = useState(false)
  const [expandedId, setExpandedId] = useState<string | null>(null)

  function patchTop<K extends keyof BuilderInitial>(key: K, value: BuilderInitial[K]) {
    setState((s) => ({ ...s, [key]: value }))
  }

  // --- Step tree mutations (immutable) ---

  function updateStep(path: StepPath, updater: (s: BuilderStep) => BuilderStep) {
    setState((s) => ({ ...s, steps: mapAtPath(s.steps, path, updater) }))
  }

  function addStepAt(parent: ParentScope, index: number, type: AutomationStepType) {
    const node: BuilderStep = {
      cid: cid(),
      step_type: type,
      step_config: blankConfig(type),
      branches: type === "condition" ? { yes: [], no: [] } : undefined,
    }
    setState((s) => ({ ...s, steps: insertAt(s.steps, parent, index, node) }))
    setExpandedId(node.cid)
  }

  function deleteStepAt(path: StepPath) {
    setState((s) => ({ ...s, steps: removeAt(s.steps, path) }))
  }

  function moveStepAt(path: StepPath, direction: -1 | 1) {
    setState((s) => ({ ...s, steps: moveAt(s.steps, path, direction) }))
  }

  async function save() {
    setSaving(true)
    try {
      const payload = {
        name: state.name || t("automations.builder.untitled"),
        description: state.description || null,
        trigger_type: state.trigger_type,
        trigger_config: state.trigger_config,
        is_active: state.is_active,
        steps: toApiSteps(state.steps),
      }

      const res = isEditing
        ? await fetch(`/api/automations/${initial.id}`, {
            method: "PATCH",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(payload),
          })
        : await fetch(`/api/automations`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(payload),
          })

      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        // If the server blocked activation with validation issues,
        // surface the first concrete problem so the user can fix it
        // without opening DevTools for the full array.
        const firstIssue: { path?: string; message?: string; code?: string } | undefined =
          body?.issues?.[0]
        if (firstIssue?.message) {
          toast.error(issueText({ path: firstIssue.path ?? "", message: firstIssue.message, ...firstIssue }, t), {
            description: firstIssue.path ? t("automations.builder.issueAt", { path: firstIssue.path }) : undefined,
          })
        } else {
          toast.error(body?.error === "automation_limit" ? t("billing.automationLimit") : body?.error ?? t("automations.builder.saveFailed"))
        }
        return
      }
      const warnings: { path: string; message: string; code?: string }[] = body?.warnings ?? []
      if (warnings.length > 0) {
        toast.warning(t("followups.toast.savedWithWarnings"), {
          description: warnings.map((w) => issueText(w, t)).join(" "),
        })
      } else {
        toast.success(isEditing ? t("automations.builder.saved") : t("automations.builder.created"))
      }
      if (!isEditing && body?.automation?.id) {
        router.replace(`/automations/${body.automation.id}/edit`)
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <BuilderDataProvider>
      <WorkspaceListsProvider>
      <div className="fixed inset-0 flex flex-col bg-slate-950">
        {/* Top bar. At sub-sm widths the "Active" label is hidden and the
            switch moves to the right of the save button, so the name input
            gets maximum width. */}
        <header className="flex flex-shrink-0 items-center gap-2 border-b border-slate-800 bg-slate-900/80 px-3 py-3 sm:gap-3 sm:px-4">
          <button
            type="button"
            onClick={() => router.push("/automations")}
            className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
            aria-label={t("automations.builder.backAria")}
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <input
            value={state.name}
            onChange={(e) => patchTop("name", e.target.value)}
            placeholder={t("automations.builder.untitled")}
            className="min-w-0 flex-1 rounded-md bg-transparent px-2 py-1 text-sm font-semibold text-white placeholder:text-slate-500 focus:bg-slate-800 focus:outline-none sm:text-base"
          />
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span className="hidden sm:inline">{t("automations.builder.active")}</span>
            <Switch
              checked={state.is_active}
              onCheckedChange={(v) => patchTop("is_active", !!v)}
              aria-label={t("automations.builder.active")}
            />
          </div>
          <Button
            onClick={save}
            disabled={saving}
            className="bg-primary text-primary-foreground hover:bg-primary/90"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {isEditing ? t("automations.builder.save") : t("automations.builder.saveDraft")}
          </Button>
        </header>

        {/* Canvas */}
        <div className="relative flex-1 overflow-y-auto">
          <div className="absolute inset-0 bg-[radial-gradient(circle,#1e293b_1px,transparent_1px)] [background-size:20px_20px] pointer-events-none" />
          <div className="relative mx-auto flex max-w-2xl flex-col items-center gap-0 px-4 py-10">
            <TriggerCard
              type={state.trigger_type}
              config={state.trigger_config}
              onTypeChange={(type) => patchTop("trigger_type", type)}
              onConfigChange={(c) => patchTop("trigger_config", c)}
            />
            <FollowupReview
              triggerType={state.trigger_type}
              triggerConfig={state.trigger_config}
              steps={state.steps}
            />
            <StepList
              steps={state.steps}
              parentPath={[]}
              expandedId={expandedId}
              setExpandedId={setExpandedId}
              updateStep={updateStep}
              addStepAt={addStepAt}
              deleteStepAt={deleteStepAt}
              moveStepAt={moveStepAt}
            />
          </div>
        </div>
      </div>
      </WorkspaceListsProvider>
    </BuilderDataProvider>
  )
}

// ------------------------------------------------------------
// Trigger card
// ------------------------------------------------------------

function TriggerCard({
  type,
  config,
  onTypeChange,
  onConfigChange,
}: {
  type: AutomationTriggerType
  config: Record<string, unknown>
  onTypeChange: (t: AutomationTriggerType) => void
  onConfigChange: (c: Record<string, unknown>) => void
}) {
  const [open, setOpen] = useState(false)
  const t = useT()
  return (
    // Card width: full on mobile, fixed 320px on sm+. The canvas wrapper
    // (max-w-2xl + px-4) keeps this tidy on tablet/desktop.
    <div className="z-10 w-full max-w-[320px] sm:w-80">
      <div className="rounded-lg border border-slate-800 border-l-4 border-l-teal-500 bg-slate-900 shadow-lg">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex w-full items-center gap-3 px-4 py-3 text-left"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-teal-500/10 text-teal-400">
            <Zap className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] uppercase tracking-wide text-teal-300">{t("automations.builder.trigger")}</div>
            <div className="truncate text-sm font-medium text-white">
              {triggerLabel(type, t)}
            </div>
            {type === "no_reply" && (
              <div className="truncate text-[11px] text-slate-500">{noReplySummary(config, t)}</div>
            )}
            {type === "time_based" && (
              <div className="truncate text-[11px] text-slate-500">{scheduleSummary(config, t)}</div>
            )}
          </div>
          <ChevronDown
            className={cn("h-4 w-4 text-slate-400 transition-transform", open && "rotate-180")}
          />
        </button>
        {open && (
          <div className="space-y-3 border-t border-slate-800 px-4 py-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">
                {t("automations.builder.triggerType")}
              </label>
              <select
                value={type}
                onChange={(e) => {
                  const next = e.target.value as AutomationTriggerType
                  onTypeChange(next)
                  if (next === "no_reply") {
                    const defaults = noReplyDefaults(config)
                    if (defaults) onConfigChange(defaults)
                  } else if (next === "time_based") {
                    onConfigChange(scheduleToConfig(scheduleFormValues(config), scheduleTagId(config)))
                  }
                }}
                className="w-full rounded-md border border-slate-700 bg-slate-800 px-2 py-1.5 text-sm text-white focus:border-primary focus:outline-none"
              >
                {TRIGGER_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {triggerLabel(o.value, t)}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-slate-500">
                {triggerHint(type, t)}
              </p>
            </div>
            {type === "keyword_match" && (
              <KeywordMatchConfig
                config={config as unknown as KeywordMatchTriggerConfig}
                onChange={onConfigChange}
              />
            )}
            {type === "no_reply" && <NoReplyConfig config={config} onChange={onConfigChange} />}
            {type === "origin_touch" && <OriginTriggerConfig config={config} onChange={onConfigChange} />}
            {type === "tag_added" && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-400" htmlFor="trigger-tag">
                  {t("automations.pickers.tag")}
                </label>
                <TagSelect
                  id="trigger-tag"
                  value={(config.tag_id as string) ?? ""}
                  onChange={(v) => onConfigChange({ tag_id: v })}
                />
              </div>
            )}
            {type === "conversation_assigned" && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-400" htmlFor="trigger-member">
                  {t("automations.pickers.assignedTo")}
                </label>
                <MemberSelect
                  id="trigger-member"
                  value={(config.agent_id as string) ?? ""}
                  onChange={(v) => onConfigChange(v ? { agent_id: v } : {})}
                  emptyLabel={t("automations.pickers.anyMember")}
                />
              </div>
            )}
            {type === "time_based" && <SchedulePicker config={config} onChange={onConfigChange} />}
          </div>
        )}
      </div>
    </div>
  )
}

function KeywordMatchConfig({
  config,
  onChange,
}: {
  config: KeywordMatchTriggerConfig
  onChange: (c: Record<string, unknown>) => void
}) {
  const t = useT()
  const keywords = config?.keywords ?? []
  const [localValue, setLocalValue] = useState(keywords.join(", "))

  const joinedKeywords = keywords.join(", ")
  // Re-sync the text box when the keywords change from outside (adjusting
  // state during render instead of in an effect).
  const [syncedKeywords, setSyncedKeywords] = useState(joinedKeywords)
  if (syncedKeywords !== joinedKeywords) {
    setSyncedKeywords(joinedKeywords)
    const parsedLocal = localValue.split(",").map(s => s.trim()).filter(Boolean)
    const isDifferent = parsedLocal.length !== keywords.length ||
                        parsedLocal.some((val, idx) => val !== keywords[idx])
    if (isDifferent) {
      setLocalValue(joinedKeywords)
    }
  }

  return (
    <div className="space-y-2">
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-400">
          {t("automations.builder.keywords")}
        </label>
        <Input
          value={localValue}
          onChange={(e) => {
            const val = e.target.value
            setLocalValue(val)
            onChange({
              ...config,
              keywords: val
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean),
            })
          }}
          className="bg-slate-800 text-white"
        />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-400">
          {t("automations.builder.matchType")}
        </label>
        <select
          value={config?.match_type ?? "contains"}
          onChange={(e) => onChange({ ...config, match_type: e.target.value as "exact" | "contains" })}
          className="w-full rounded-md border border-slate-700 bg-slate-800 px-2 py-1.5 text-sm text-white focus:outline-none"
        >
          <option value="contains">{t("automations.builder.matchContains")}</option>
          <option value="exact">{t("automations.builder.matchExact")}</option>
        </select>
      </div>
    </div>
  )
}

// ------------------------------------------------------------
// Step list + card + connectors
// ------------------------------------------------------------

type ParentScope =
  | { kind: "root" }
  | { kind: "branch"; parentCid: string; branch: "yes" | "no" }

type StepPath = (
  | { kind: "root"; index: number }
  | { kind: "branch"; parentCid: string; branch: "yes" | "no"; index: number }
)[]

interface StepListProps {
  steps: BuilderStep[]
  parentPath: StepPath
  expandedId: string | null
  setExpandedId: (id: string | null) => void
  updateStep: (path: StepPath, updater: (s: BuilderStep) => BuilderStep) => void
  addStepAt: (parent: ParentScope, index: number, type: AutomationStepType) => void
  deleteStepAt: (path: StepPath) => void
  moveStepAt: (path: StepPath, direction: -1 | 1) => void
}

function StepList(props: StepListProps) {
  const { steps, parentPath, ...rest } = props
  const parentScope: ParentScope =
    parentPath.length === 0
      ? { kind: "root" }
      : (() => {
          const last = parentPath[parentPath.length - 1]
          if (last.kind !== "branch") return { kind: "root" } as const
          return { kind: "branch", parentCid: last.parentCid, branch: last.branch } as const
        })()

  return (
    <div className="flex flex-col items-center">
      <AddButton onPick={(t) => props.addStepAt(parentScope, 0, t)} />
      {steps.map((step, idx) => (
        <StepRenderer
          key={step.cid}
          step={step}
          index={idx}
          total={steps.length}
          parentScope={parentScope}
          parentPath={parentPath}
          {...rest}
        />
      ))}
    </div>
  )
}

function StepRenderer({
  step,
  index,
  total,
  parentScope,
  parentPath,
  ...props
}: {
  step: BuilderStep
  index: number
  total: number
  parentScope: ParentScope
  parentPath: StepPath
} & Omit<StepListProps, "steps" | "parentPath">) {
  const path: StepPath = [
    ...parentPath,
    parentScope.kind === "root"
      ? { kind: "root", index }
      : { kind: "branch", parentCid: parentScope.parentCid, branch: parentScope.branch, index },
  ]
  const t = useT()
  const meta = STEP_META[step.step_type]
  const Icon = meta.icon
  const expanded = props.expandedId === step.cid
  const isCondition = step.step_type === "condition"
  // Card widths on mobile fill the full canvas column (max-w-2xl px-4
  // still keeps them reasonable). On sm+ the original fixed widths
  // come back so the flow visual stays recognisable.
  const width = isCondition
    ? "w-full max-w-[400px] sm:w-[400px]"
    : "w-full max-w-[320px] sm:w-80"

  return (
    <>
      <div className={cn("z-10 flex flex-col", width)}>
        <div
          className={cn(
            "rounded-lg border border-slate-800 border-l-4 bg-slate-900 shadow-lg",
            meta.border,
          )}
        >
          <button
            type="button"
            onClick={() => props.setExpandedId(expanded ? null : step.cid)}
            className="flex w-full items-center gap-3 px-4 py-3 text-left"
          >
            <GripVertical className="h-4 w-4 flex-shrink-0 text-slate-600" aria-hidden />
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-slate-800 text-slate-300">
              <Icon className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] uppercase tracking-wide text-slate-400">
                {isCondition
                  ? t("automations.builder.kindCondition")
                  : step.step_type === "wait"
                  ? t("automations.builder.kindWait")
                  : t("automations.builder.kindAction")}
              </div>
              <div className="truncate text-sm font-medium text-white">{stepLabel(step.step_type, t)}</div>
              <div className="truncate text-[11px] text-slate-500">{previewFor(step, t)}</div>
            </div>
            <ChevronDown
              className={cn("h-4 w-4 text-slate-400 transition-transform", expanded && "rotate-180")}
            />
          </button>
          {expanded && (
            <div className="border-t border-slate-800 px-4 py-3">
              <StepEditor
                step={step}
                onChange={(next) => props.updateStep(path, () => next)}
              />
              <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-800 pt-3">
                <div className="flex gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={index === 0}
                    aria-label={t("automations.builder.moveUp")}
                    onClick={() => props.moveStepAt(path, -1)}
                  >
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={index === total - 1}
                    aria-label={t("automations.builder.moveDown")}
                    onClick={() => props.moveStepAt(path, 1)}
                  >
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                </div>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => props.deleteStepAt(path)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {t("automations.builder.delete")}
                </Button>
              </div>
            </div>
          )}
        </div>

        {isCondition && (
          <ConditionBranches step={step} parentPath={path} {...props} />
        )}
      </div>

      <AddButton
        onPick={(type) => props.addStepAt(parentScope, index + 1, type)}
      />
    </>
  )
}

function ConditionBranches({
  step,
  parentPath,
  ...props
}: {
  step: BuilderStep
  parentPath: StepPath
} & Omit<StepListProps, "steps" | "parentPath">) {
  const t = useT()
  const yes = step.branches?.yes ?? []
  const no = step.branches?.no ?? []
  // Build the child scope by appending a branch marker. The scope the
  // StepList uses is driven by the LAST element of parentPath, so the
  // tail's `index` doesn't matter — it's replaced per child during walks.
  const yesPath: StepPath = [
    ...parentPath,
    { kind: "branch", parentCid: step.cid, branch: "yes", index: 0 },
  ]
  const noPath: StepPath = [
    ...parentPath,
    { kind: "branch", parentCid: step.cid, branch: "no", index: 0 },
  ]
  return (
    // Stack Yes/No vertically on mobile — two columns at 375px would
    // cram each branch to ~170px which is too narrow for the nested
    // cards. Two-column grid returns on sm+.
    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
      <BranchColumn label={t("automations.builder.branchYes")} color="text-primary">
        <StepList {...props} steps={yes} parentPath={yesPath} />
      </BranchColumn>
      <BranchColumn label={t("automations.builder.branchNo")} color="text-rose-400">
        <StepList {...props} steps={no} parentPath={noPath} />
      </BranchColumn>
    </div>
  )
}

function BranchColumn({
  label,
  color,
  children,
}: {
  label: string
  color: string
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col items-center">
      <div className={cn("mb-2 text-[11px] font-semibold uppercase", color)}>{label}</div>
      {children}
    </div>
  )
}

function AddButton({ onPick }: { onPick: (t: AutomationStepType) => void }) {
  const t = useT()
  return (
    <div className="relative flex flex-col items-center">
      <div className="h-4 w-[2px] bg-slate-700" aria-hidden />
      <DropdownMenu>
        <DropdownMenuTrigger
          className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-dashed border-slate-700 bg-slate-950 text-slate-400 transition-colors hover:border-primary hover:bg-primary/10 hover:text-primary data-[popup-open]:border-primary data-[popup-open]:bg-primary/20 data-[popup-open]:text-primary"
          aria-label={t("automations.builder.addStep")}
        >
          <Plus className="h-4 w-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          className="max-h-80 min-w-56 overflow-y-auto border-slate-700 bg-slate-900"
        >
          {ADDABLE_STEPS.map((type) => {
            const Icon = STEP_META[type].icon
            return (
              <DropdownMenuItem key={type} onClick={() => onPick(type)}>
                <Icon className="h-4 w-4" />
                {stepLabel(type, t)}
              </DropdownMenuItem>
            )
          })}
        </DropdownMenuContent>
      </DropdownMenu>
      <div className="h-4 w-[2px] bg-slate-700" aria-hidden />
    </div>
  )
}

// ------------------------------------------------------------
// Per-step config editor
// ------------------------------------------------------------

function StepEditor({
  step,
  onChange,
}: {
  step: BuilderStep
  onChange: (s: BuilderStep) => void
}) {
  const t = useT()
  const cfg = step.step_config
  const set = (patch: Record<string, unknown>) =>
    onChange({ ...step, step_config: { ...cfg, ...patch } })

  switch (step.step_type) {
    case "send_message":
      return (
        <FieldBlock label={t("automations.builder.messageText")}>
          <Textarea
            value={(cfg.text as string) ?? ""}
            onChange={(e) => set({ text: e.target.value })}
            placeholder={t("automations.builder.messagePlaceholder")}
            className="min-h-24 bg-slate-800 text-white"
          />
        </FieldBlock>
      )
    case "send_template":
      return (
        <>
          <FieldBlock label={t("automations.pickers.template")}>
            <TemplateSelect
              name={(cfg.template_name as string) ?? ""}
              language={(cfg.language as string) ?? ""}
              onChange={(v) => set(v)}
            />
          </FieldBlock>
        </>
      )
    case "add_tag":
    case "remove_tag":
      return (
        <FieldBlock label={t("automations.pickers.tag")}>
          <TagSelect value={(cfg.tag_id as string) ?? ""} onChange={(v) => set({ tag_id: v })} />
        </FieldBlock>
      )
    case "assign_conversation":
      return (
        <>
          <FieldBlock label={t("automations.builder.mode")}>
            <select
              value={(cfg.mode as string) ?? "round_robin"}
              onChange={(e) => set({ mode: e.target.value })}
              className="w-full rounded-md border border-slate-700 bg-slate-800 px-2 py-1.5 text-sm text-white"
            >
              <option value="round_robin">{t("automations.builder.roundRobin")}</option>
              <option value="specific">{t("automations.builder.specificAgent")}</option>
            </select>
          </FieldBlock>
          {cfg.mode === "specific" && (
            <FieldBlock label={t("automations.pickers.member")}>
              <MemberSelect value={(cfg.agent_id as string) ?? ""} onChange={(v) => set({ agent_id: v })} />
            </FieldBlock>
          )}
        </>
      )
    case "update_contact_field":
      return (
        <>
          <FieldBlock label={t("automations.builder.field")}>
            <select
              value={(cfg.field as string) ?? "name"}
              onChange={(e) => set({ field: e.target.value })}
              className="w-full rounded-md border border-slate-700 bg-slate-800 px-2 py-1.5 text-sm text-white"
            >
              <option value="name">{t("automations.builder.fieldName")}</option>
              <option value="email">{t("automations.builder.fieldEmail")}</option>
              <option value="company">{t("automations.builder.fieldCompany")}</option>
            </select>
          </FieldBlock>
          <FieldBlock label={t("automations.builder.value")}>
            <Input
              value={(cfg.value as string) ?? ""}
              onChange={(e) => set({ value: e.target.value })}
              className="bg-slate-800 text-white"
            />
          </FieldBlock>
        </>
      )
    case "create_deal":
      return (
        <>
          <FieldBlock label={t("automations.pickers.pipeline")}>
            <PipelineSelect
              value={(cfg.pipeline_id as string) ?? ""}
              onChange={(v) => set({ pipeline_id: v, stage_id: "" })}
            />
          </FieldBlock>
          <FieldBlock label={t("automations.pickers.stage")}>
            <StageSelect
              pipelineId={(cfg.pipeline_id as string) ?? ""}
              value={(cfg.stage_id as string) ?? ""}
              onChange={(v) => set({ stage_id: v })}
            />
          </FieldBlock>
          <FieldBlock label={t("automations.builder.title")}>
            <Input
              value={(cfg.title as string) ?? ""}
              onChange={(e) => set({ title: e.target.value })}
              className="bg-slate-800 text-white"
            />
          </FieldBlock>
          <FieldBlock label={t("automations.builder.value")}>
            <Input
              type="number"
              value={(cfg.value as number) ?? 0}
              onChange={(e) => set({ value: Number(e.target.value) })}
              className="bg-slate-800 text-white"
            />
          </FieldBlock>
        </>
      )
    case "wait":
      return (
        <div className="grid grid-cols-2 gap-2">
          <FieldBlock label={t("automations.builder.amount")}>
            <Input
              type="number"
              min={1}
              value={(cfg.amount as number) ?? 1}
              onChange={(e) => set({ amount: Math.max(1, Number(e.target.value)) })}
              className="bg-slate-800 text-white"
            />
          </FieldBlock>
          <FieldBlock label={t("automations.builder.unit")}>
            <select
              value={(cfg.unit as string) ?? "hours"}
              onChange={(e) => set({ unit: e.target.value })}
              className="w-full rounded-md border border-slate-700 bg-slate-800 px-2 py-1.5 text-sm text-white"
            >
              <option value="minutes">{t("automations.builder.units.minutes")}</option>
              <option value="hours">{t("automations.builder.units.hours")}</option>
              <option value="days">{t("automations.builder.units.days")}</option>
            </select>
          </FieldBlock>
        </div>
      )
    case "condition":
      return (
        <>
          <FieldBlock label={t("automations.builder.subject")}>
            <select
              value={(cfg.subject as string) ?? "tag_presence"}
              onChange={(e) => set({ subject: e.target.value, operand: "", value: "" })}
              className="w-full rounded-md border border-slate-700 bg-slate-800 px-2 py-1.5 text-sm text-white"
            >
              <option value="tag_presence">{t("automations.builder.subjects.tag_presence")}</option>
              <option value="contact_field">{t("automations.builder.subjects.contact_field")}</option>
              <option value="message_content">{t("automations.builder.subjects.message_content")}</option>
              <option value="time_of_day">{t("automations.builder.subjects.time_of_day")}</option>
            </select>
          </FieldBlock>
          <ConditionOperand cfg={cfg} set={set} />
          {(cfg.subject === "contact_field" || cfg.subject === "message_content") && (
            <FieldBlock label={t("automations.builder.value")}>
              <Input
                value={(cfg.value as string) ?? ""}
                onChange={(e) => set({ value: e.target.value })}
                className="bg-slate-800 text-white"
              />
            </FieldBlock>
          )}
        </>
      )
    case "send_webhook":
      return (
        <>
          <FieldBlock label={t("automations.builder.url")}>
            <Input
              value={(cfg.url as string) ?? ""}
              onChange={(e) => set({ url: e.target.value })}
              className="bg-slate-800 text-white"
            />
          </FieldBlock>
          <FieldBlock label={t("automations.builder.bodyTemplate")}>
            <Textarea
              value={(cfg.body_template as string) ?? ""}
              onChange={(e) => set({ body_template: e.target.value })}
              placeholder={t("automations.builder.bodyTemplatePlaceholder")}
              className="min-h-20 bg-slate-800 font-mono text-xs text-white"
            />
            <p className="mt-1 text-[11px] text-slate-500">{t("automations.builder.bodyTemplateHint")}</p>
          </FieldBlock>
        </>
      )
    case "ai_followup":
      return <AiFollowupEditor config={cfg} onChange={set} />
    case "close_conversation":
      return (
        <p className="text-xs text-slate-400">
          {t("automations.builder.closeHelp")}
        </p>
      )
    default:
      return null
  }
}

/** What a condition compares, by subject: a tag, a contact field or a time window. */
function ConditionOperand({
  cfg,
  set,
}: {
  cfg: Record<string, unknown>
  set: (patch: Record<string, unknown>) => void
}) {
  const t = useT()
  const subject = (cfg.subject as string) ?? "tag_presence"
  const operand = (cfg.operand as string) ?? ""
  if (subject === "tag_presence") {
    return (
      <FieldBlock label={t("automations.pickers.tag")}>
        <TagSelect value={operand} onChange={(v) => set({ operand: v })} />
      </FieldBlock>
    )
  }
  if (subject === "contact_field") {
    const fields = ["name", "phone", "email", "company"]
    return (
      <FieldBlock label={t("automations.builder.field")}>
        <select value={operand} onChange={(e) => set({ operand: e.target.value })} className={selectCls}>
          <option value="">{t("automations.pickers.pickField")}</option>
          {operand && !fields.includes(operand) && <option value={operand}>{operand}</option>}
          {fields.map((f) => (
            <option key={f} value={f}>
              {t(`automations.pickers.fields.${f}`)}
            </option>
          ))}
        </select>
      </FieldBlock>
    )
  }
  if (subject === "time_of_day") {
    const [from = "", to = ""] = operand.split("-")
    const write = (f: string, tt: string) => set({ operand: f || tt ? `${f}-${tt}` : "" })
    return (
      <div className="grid grid-cols-2 gap-2">
        <FieldBlock label={t("automations.pickers.from")}>
          <Input type="time" value={from} onChange={(e) => write(e.target.value, to)} className="bg-slate-800 text-white" />
        </FieldBlock>
        <FieldBlock label={t("automations.pickers.to")}>
          <Input type="time" value={to} onChange={(e) => write(from, e.target.value)} className="bg-slate-800 text-white" />
        </FieldBlock>
      </div>
    )
  }
  // message_content compares the message with «Valor».
  return null
}

function FieldBlock({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="mb-2 last:mb-0">
      <label className="mb-1 block text-xs font-medium text-slate-400">{label}</label>
      {children}
    </div>
  )
}

function previewFor(step: BuilderStep, t: Translator): string {
  switch (step.step_type) {
    case "ai_followup":
      return (step.step_config.instructions as string) || t("followups.step.previewDefault")
    case "send_message":
      return (step.step_config.text as string) || t("automations.builder.previewNoText")
    case "send_template":
      return (step.step_config.template_name as string) || t("automations.builder.previewPickTemplate")
    case "wait": {
      const unit = step.step_config.unit as string | undefined
      const unitLabel = unit ? translated(t, `automations.builder.units.${unit}`, unit).toLowerCase() : ""
      return `${step.step_config.amount ?? "?"} ${unitLabel}`
    }
    case "condition": {
      const subject = step.step_config.subject as string | undefined
      return t("automations.builder.previewWhen", {
        subject: subject ? translated(t, `automations.builder.subjects.${subject}`, subject).toLowerCase() : "?",
      })
    }
    case "send_webhook":
      return (step.step_config.url as string) || t("automations.builder.previewNoUrl")
    default:
      return ""
  }
}

// ------------------------------------------------------------
// Tree mutation helpers
// ------------------------------------------------------------

function insertAt(
  steps: BuilderStep[],
  parent: ParentScope,
  index: number,
  node: BuilderStep,
): BuilderStep[] {
  if (parent.kind === "root") {
    const copy = [...steps]
    copy.splice(index, 0, node)
    return copy
  }
  return steps.map((s) => {
    if (s.cid !== parent.parentCid || !s.branches) return s
    const list = [...s.branches[parent.branch]]
    list.splice(index, 0, node)
    return { ...s, branches: { ...s.branches, [parent.branch]: list } }
  })
}

function mapAtPath(
  steps: BuilderStep[],
  path: StepPath,
  updater: (s: BuilderStep) => BuilderStep,
): BuilderStep[] {
  if (path.length === 0) return steps
  const head = path[0]
  const rest = path.slice(1)

  if (head.kind === "root") {
    return steps.map((s, i) => {
      if (i !== head.index) return s
      return rest.length === 0
        ? updater(s)
        : { ...s, branches: walkBranches(s.branches, rest, updater) }
    })
  }
  return steps.map((s) => {
    if (s.cid !== head.parentCid || !s.branches) return s
    const bucket = s.branches[head.branch]
    const updated = bucket.map((child, i) => {
      if (i !== head.index) return child
      return rest.length === 0
        ? updater(child)
        : { ...child, branches: walkBranches(child.branches, rest, updater) }
    })
    return { ...s, branches: { ...s.branches, [head.branch]: updated } }
  })
}

function walkBranches(
  branches: BuilderStep["branches"],
  path: StepPath,
  updater: (s: BuilderStep) => BuilderStep,
): BuilderStep["branches"] {
  if (!branches) return branches
  const head = path[0]
  if (head.kind !== "branch") return branches
  const bucket = branches[head.branch]
  const rest = path.slice(1)
  const updated = bucket.map((child, i) => {
    if (i !== head.index) return child
    return rest.length === 0
      ? updater(child)
      : { ...child, branches: walkBranches(child.branches, rest, updater) }
  })
  return { ...branches, [head.branch]: updated }
}

function removeAt(steps: BuilderStep[], path: StepPath): BuilderStep[] {
  if (path.length === 0) return steps
  const head = path[0]
  const rest = path.slice(1)
  if (head.kind === "root") {
    if (rest.length === 0) return steps.filter((_, i) => i !== head.index)
    return steps.map((s, i) =>
      i !== head.index ? s : { ...s, branches: removeFromBranches(s.branches, rest) },
    )
  }
  return steps.map((s) => {
    if (s.cid !== head.parentCid || !s.branches) return s
    const bucket = s.branches[head.branch]
    const next =
      rest.length === 0
        ? bucket.filter((_, i) => i !== head.index)
        : bucket.map((child, i) =>
            i !== head.index
              ? child
              : { ...child, branches: removeFromBranches(child.branches, rest) },
          )
    return { ...s, branches: { ...s.branches, [head.branch]: next } }
  })
}

function removeFromBranches(
  branches: BuilderStep["branches"],
  path: StepPath,
): BuilderStep["branches"] {
  if (!branches) return branches
  const head = path[0]
  if (head.kind !== "branch") return branches
  const rest = path.slice(1)
  const bucket = branches[head.branch]
  const next =
    rest.length === 0
      ? bucket.filter((_, i) => i !== head.index)
      : bucket.map((child, i) =>
          i !== head.index
            ? child
            : { ...child, branches: removeFromBranches(child.branches, rest) },
        )
  return { ...branches, [head.branch]: next }
}

function moveAt(
  steps: BuilderStep[],
  path: StepPath,
  direction: -1 | 1,
): BuilderStep[] {
  if (path.length === 0) return steps
  const head = path[0]
  const rest = path.slice(1)
  const swap = <T,>(arr: T[], i: number) => {
    const j = i + direction
    if (j < 0 || j >= arr.length) return arr
    const copy = [...arr]
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
    return copy
  }
  if (head.kind === "root") {
    if (rest.length === 0) return swap(steps, head.index)
    return steps.map((s, i) =>
      i !== head.index ? s : { ...s, branches: moveInBranches(s.branches, rest, direction) },
    )
  }
  return steps.map((s) => {
    if (s.cid !== head.parentCid || !s.branches) return s
    const bucket = s.branches[head.branch]
    const next = rest.length === 0 ? swap(bucket, head.index) : bucket
    return { ...s, branches: { ...s.branches, [head.branch]: next } }
  })
}

function moveInBranches(
  branches: BuilderStep["branches"],
  path: StepPath,
  direction: -1 | 1,
): BuilderStep["branches"] {
  if (!branches) return branches
  const head = path[0]
  if (head.kind !== "branch") return branches
  const rest = path.slice(1)
  const bucket = branches[head.branch]
  const swap = <T,>(arr: T[], i: number) => {
    const j = i + direction
    if (j < 0 || j >= arr.length) return arr
    const copy = [...arr]
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
    return copy
  }
  const next = rest.length === 0 ? swap(bucket, head.index) : bucket
  return { ...branches, [head.branch]: next }
}

// ------------------------------------------------------------
// Serialize builder tree → API payload (flattened shape)
// ------------------------------------------------------------

interface ApiStep {
  step_type: string
  step_config: Record<string, unknown>
  branches?: { yes?: ApiStep[]; no?: ApiStep[] }
}

export function toApiSteps(steps: BuilderStep[]): ApiStep[] {
  return steps.map((s) => ({
    step_type: s.step_type,
    step_config: s.step_config,
    branches: s.branches
      ? { yes: toApiSteps(s.branches.yes), no: toApiSteps(s.branches.no) }
      : undefined,
  }))
}

/**
 * Convert server-returned step tree (from loadStepsTree) into the
 * builder-local shape with client ids.
 */
export interface ServerStepNode {
  id: string
  step_type: string
  step_config: Record<string, unknown>
  branches: { yes: ServerStepNode[]; no: ServerStepNode[] }
}

export function fromServerSteps(nodes: ServerStepNode[]): BuilderStep[] {
  return nodes.map((n) => ({
    cid: cid(),
    step_type: n.step_type as AutomationStepType,
    step_config: n.step_config ?? {},
    branches:
      n.step_type === "condition"
        ? {
            yes: fromServerSteps(n.branches?.yes ?? []),
            no: fromServerSteps(n.branches?.no ?? []),
          }
        : undefined,
  }))
}
