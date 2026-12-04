# Marian: the in-panel AI assistant

## Intent

People who use Whasalia (owners, admins, agents) want to ask the panel in plain words how their business is doing and get things done, without opening five sections. «¿Cómo va mi día?» should return today's orders, income, new leads, bookings and conversations; an owner may ask for the day's report as a PDF. There are two kinds of assistant:

- **Administration**: owners and admins can ask about everything and do everything they can do in the panel.
- **Team**: agents and other members get help limited to what their role and inbox scope allow.

Both are the same assistant, **Marian**: friendly, charismatic, always willing to help. She introduces herself with «¡Hola! Soy Marian».

## Goals

- A button in the top bar (`src/components/layout/header.tsx`) with Marian's avatar opens a right-hand sidebar chat.
- Suggested questions, chosen by role, show what she can do.
- She answers from live data and can make changes, always as the person asking: same role, sections, modules and inbox scope as the panel.
- The model is DeepSeek.
- Billing: on the free plan each question costs credits. With any paid plan (active subscription, special plans included) it is free.

## Non-goals

- She is not available on WhatsApp or in the mobile app (later, if wanted).
- The chat history is not stored in the database. It lives in the browser session.
- She does not talk to customers on her own. Sending to a customer is a change that needs confirmation (below).

## Anti-goals

- Marian must never show or change anything the person couldn't see or change in the panel.
- She must never make a change without the person confirming it.
- She must never invent figures. Numbers come from tools, or she says she couldn't get them.

## Approaches

- **A. Marian uses the MCP connector's tools (picked).** DeepSeek gets the MCP tools as function calls and chooses which to run. Each tool runs in-process as the person asking (`runAsMcpActor`), so permissions, validation and credit charges are the panel's own. New MCP tools reach Marian automatically. Cost: tool calling has to be added to the DeepSeek client, and complex questions take 2–3 steps.
- **B. A fixed snapshot of the day.** Fast and cheap, but she can't do things or answer anything outside the snapshot. Rejected: it doesn't meet «decir y hacer todo».

## Design

**Engine** (`src/lib/assistant/`):
- **Tools:** build the person's `McpPrincipal` from the session (as `src/lib/mcp/auth.ts` does) and collect the tools that `registerReadTools`/`registerWriteTools` would register. Use a small collector that implements `registerTool`, so `toolAllowed` filters them by role, section and module. Convert zod input schemas to JSON Schema with `z.toJSONSchema`.
- **Model:** add `chatWithTools()` to `src/lib/ai/llm.ts` for the OpenAI-compatible protocol (DeepSeek first). It takes messages and tools, and returns either text or tool calls.
- **Loop:** at most 5 tool steps per question, then answer with what she has.
- **Prompt:** Marian's persona, the business's name, time zone, currency and today's date, the person's name and role, and the UI language (Spanish or English). She answers in that language with short, friendly sentences and short lists.

**Assistant-only tools:**
- `day_summary`: today in the business's time zone, compared with yesterday. Covers:
  - orders and income;
  - new contacts/leads and their origin;
  - bookings;
  - conversations opened, answered and unassigned;
  - open deals;
  - tasks due.

  For members limited by inbox scope or sections, it only counts what they can see.
- `day_report_pdf`: creates today's report PDF with the existing reports export (`src/lib/reports/exports.ts`) and returns a download link shown as a button. It is paid-plan only (exports are paid-only, a settled decision). On the free plan she says it's part of the paid plans and gives the summary as text.

**Confirmation of changes:**
- When the model calls a write tool, it doesn't run. The server returns a pending action: a one-line description and its arguments.
- The sidebar shows it with «Confirmar» / «Cancelar». Only «Confirmar» runs it, through a second request that re-checks the permission.
- Read tools run directly.

**API:**
- `POST /api/assistant/chat`, for any active member. It takes the message history (last ~20 turns) and returns her reply, any pending action and any links.
- `POST /api/assistant/confirm` runs a pending action.
- Rate limit: 20 questions per minute per person.

**Billing:**
- New billable action `assistant` (1 credit per question, editable in Superadmin).
- It is charged once per question, however many tool steps it takes, and only when the business has no active subscription.
- Without credits on the free plan she replies that the credits ran out and links to Facturación.
- Credits charged by the tools themselves stay (e.g. a message sent to a customer costs its `mcp_reply` credit).
- The costs table shows «Pregunta a Marian: gratis con plan», like the playground does today.

**UI:**
- **Top-bar button:** round avatar plus «Marian» (avatar only on mobile).
- **Sidebar:** opens on the right with the avatar header «Marian · Tu asistente» and the greeting «¡Hola, {nombre}! Soy Marian 😊 ¿En qué te ayudo hoy?».
- **Suggested questions as chips:**
  - Admins: «¿Cómo va mi día?», «¿Cuánto ingresó hoy?», «Pedidos de hoy», «Leads nuevos de hoy», «Reporte del día en PDF», «¿Qué conversaciones siguen sin responder?».
  - Agents: «¿Cómo va mi día?», «Mis conversaciones pendientes», «Mis tareas de hoy», «Mis citas de hoy».
  - Chips also appear after each answer as follow-ups.
- **States:** a typing indicator while she works. Errors are shown in her voice.
- **Language:** all texts are in i18n (es/en).

**Avatar:** an original illustrated SVG of a smiling young woman in Whasalia's emerald palette, stored at `public/images/marian.svg`.

## Constraints

- Next.js 16: read `node_modules/next/dist/docs` before writing route code.
- Tenant data only through `tenantDb` or the existing route handlers.
- No new tables (no migration needed).

## Left to the builder

- The exact DeepSeek model name (use the platform's configured default).
- How many history turns to send.
- Chip wording polish.
- The sidebar component (reuse the app's Sheet).
- Whether `day_summary` reuses `get_report` internals or queries directly.
