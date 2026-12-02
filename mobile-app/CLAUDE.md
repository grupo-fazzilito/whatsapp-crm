# Whasalia Mobile (Expo)

@AGENTS.md

Native app (iOS and Android) of **Whasalia**, the omnichannel CRM for selling on WhatsApp, Instagram, Messenger, TikTok, Telegram and web chat (Grupo Fazzilito). The web app and the whole backend live in the parent folder (`../`, Next.js 16 + Prisma + PostgreSQL on Railway). This app **only consumes the existing API**; when it needs something new from the server, that change goes in the web app, on its own branch.

## How to work in this session

- Always answer the user (Toño) in **Spanish**. Code, comments and commits in English.
- **Tell first, then code**: before writing a new feature, give a short plan and wait for the OK.
- Git: create a branch, commit, push, then give the compare URL (`https://github.com/grupo-fazzilito/whatsapp-crm/compare/main...<branch>?expand=1`). The user merges; never merge, never force-push. Commit trailer: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Never commit secrets (`.env*`, keystores, `google-services.json` with keys, EAS credentials). Do not ask the user to paste secrets in the chat.
- Never touch the data of tom@tom.com, admin@victoria.com or the Fazzil workspace.
- Do not start or stop the user's web server on :3001 unless asked.
- Pending work goes in `../docs/PENDIENTES.md` (the launch checklist); "pendiente" never becomes a "Próximamente" in the UI.
- Peru first: soles (S/), Culqi, prices with IGV. Spanish UI, English as second language.

## Repository layout

- This folder is a **separate Expo project** with its own `package.json` and `node_modules`. Do not install its packages from the root, and do not add React Native packages to the root `package.json`. The web uses React 19.2 and Next 16, and Expo pins its own React / React Native versions.
- The web's TypeScript and ESLint already ignore `mobile-app/`. Railway builds only the web from the root.
- Suggested stack: Expo SDK (latest stable), Expo Router, TypeScript, TanStack Query for the API, Expo Notifications, Expo SecureStore, EAS Build / Submit. Check the current Expo docs before choosing versions.

## Running and checks

- Stack in use: Expo SDK 58, Expo Router (`src/app/`), TypeScript, TanStack Query, Better Auth Expo client (session in SecureStore), `react-native-sse` for `/api/realtime`, Inter font, Ionicons.
- `npm start` runs Metro through an Expo tunnel → scan the QR with Expo Go. The app talks to **production** (`https://whasalia.com`) by default, in development too: sign in only with test accounts, never with real customers' businesses. Production trusts the `exp://` origin of Expo Go (`trustedOrigins` in `../src/lib/auth/server.ts`).
- Local web server instead: `EXPO_PUBLIC_API_URL=http://<LAN IP>:3001` in `mobile-app/.env.local` (gitignored) and `npm run start:lan` on the same Wi-Fi (or a public tunnel of port 3001 with `npm start`).
- Requests send the cookie header by hand (`src/lib/api.ts`): Better Auth session + `ws_id` of the business chosen in the app. `credentials: 'omit'`, never the native cookie jar.
- Push notifications (`src/lib/push.ts`): every in-app notification of the web (bell) plus new customer messages no AI answered (assigned person, else team, else everyone active) — server side in `../src/lib/push/`. Expo Go cannot receive push: use a development build (`npx eas-cli@latest build --profile development --platform ios|android`, profiles in `eas.json`), then `npx expo start --dev-client`.
- Checks: `npm run typecheck`, `npm run lint`, `npm test` (node:test on pure helpers), `npx expo-doctor`.
- Local test account (local database only, not in production): `app-movil@whasalia.invalid`, business «Tienda Prueba Móvil».

## First version (proposed, confirm with the user)

1. Sign in: email + password, Google. Choose the business when the user belongs to several.
2. **Inbox**: conversation list (unread, needs a human), the thread, reply with text, image and document, quick replies, mark as read, assign or transfer, take over from the AI agent.
3. **Push notifications** for new messages and for conversations that need a human.
4. Contact card: details, tags, notes, last orders.
5. Orders: list, details, change status, mark as paid.
6. AI agents: turn each one on or off.

Heavy setup stays on the web: catalog and catalog PDF, store, billing, channels, automations.

## Payments inside the app (important)

Apple and Google require their own in-app purchase for digital subscriptions sold inside an app. **The app does not sell the plan.** Businesses subscribe on the web (whasalia.com, Culqi). The app does not show prices, does not have "Subscribe" buttons, and does not link to the payment page. Keep it like that unless the user decides otherwise.

## Backend: what already exists

Base URL: production `https://whasalia.com`; local web server `http://localhost:3001`. Every `/api/*` route checks the session and the active workspace on each request (`requireWorkspace(minRole)` in `../src/lib/workspace/context.ts`). Roles: `owner` > `admin` > `agent`.

### Session (Better Auth 1.7)

- Config: `../src/lib/auth/server.ts`. Routes: `/api/auth/*` (Better Auth), cookie prefix `cnx`, sessions of 30 days.
- Email sign-up does **not** go through Better Auth: `POST /api/auth/register-otp` (sends and verifies an email code, creates the user and the business). Sign-in: `POST /api/auth/sign-in/email`.
- Social accounts: Google and Facebook, linked by verified email. A new social user has no business yet: the web sends them to `/welcome`, which calls `POST /api/workspaces`.
- **To do on the server for the app**: add the official `@better-auth/expo` plugin (and `expo` origin / scheme in `trustedOrigins`), so the app keeps the session in SecureStore and sends it as a cookie header. Read the Better Auth Expo docs for the exact version first.
- Active business: cookie `ws_id` (`WORKSPACE_COOKIE`); list with `GET /api/workspaces`, change with `POST /api/workspaces/switch`.
- `GET /api/me` → `{ user, profile, impersonating }` (401 when signed out).

### Inbox

| Method and route | What it does |
|---|---|
| `GET /api/inbox/conversations[?id=]` | Conversation list (or one) |
| `GET /api/inbox/unread` | `{ conversations: [{id, unread_count, status, needs_human_since}] }` |
| `GET /api/inbox/conversations/[id]/messages` | Messages, oldest first (`?files=1`: media only) |
| `GET /api/inbox/conversations/[id]/events` | Timeline (assignments, transfers…) |
| `GET /api/inbox/conversations/[id]/reactions` | Reactions |
| `POST /api/inbox/conversations/[id]/read` | Unread count to 0 |
| `POST /api/whatsapp/send` | **Send a reply on any channel** (the path says whatsapp but it is channel-agnostic). Body: `{ conversation_id, message_type: 'text'|'template'|'image'|'video'|'audio'|'document', content_text?, media_url?, template_name?, template_params?, template_language?, reply_to_message_id? }`. A human reply silences the AI agent for 12 h |
| `POST /api/whatsapp/react` | React to a message |
| `PATCH /api/conversations/[id]` | Status, assignment, etc. |
| `POST /api/conversations/[id]/transfer` | Transfer to a person or an agent |
| `POST /api/conversations/[id]/notes` | Internal note `{ text, mentions? }` |
| `POST`/`DELETE /api/conversations/[id]/tags` | Tags |
| `GET /api/inbox/templates[?channel_id=]` | Approved WhatsApp templates (needed after the 24 h window) |
| `GET /api/inbox/directory` | Channels, AI agents and members |
| `GET /api/quick-replies` | Quick replies |
| `POST /api/files/upload` (multipart: `file`, `bucket=attachments`, `folder`) | Upload an attachment → `{ path, url }` (signed URL for attachments) |
| `GET /api/media/[channelId]/[mediaId]` | Media received from a channel |

Realtime: `GET /api/realtime` is **Server-Sent Events** (`event: change` + JSON `RealtimeChange`, pings every 25 s) with row changes of the active workspace (messages, conversations, notifications, orders, tasks). React Native has no native `EventSource`: use a library (for example `react-native-sse`) while the app is in the foreground, and push notifications when it is in the background.

### Contacts, orders, agents, notifications

- Contacts: `GET /api/contacts`, `DELETE /api/contacts/[id]`, `/api/contacts/[id]/tags`; card in the inbox: `GET /api/inbox/contacts/[id]` (deals, notes, tags, identities), `GET /api/inbox/contacts/[id]/orders`, `POST /api/inbox/contacts/[id]/notes`.
- Orders: `GET/POST /api/orders`, `GET /api/orders/[id]`, `POST /api/orders/[id]/status`, `POST /api/orders/[id]/paid`, `GET /api/orders/pending-count`.
- AI agents: `GET /api/agents`, `GET/PATCH /api/agents/[id]` (turn on or off: `enabled`; PATCH is admins only).
- In-app notifications: `GET/PATCH /api/notifications`.
- Read each route's header comment before using it; the shapes above are a summary.

There is also a public API with keys (`/api/v1/*`, see `../src/lib/public-api/` and the docs at `/api-docs`). It is meant for integrations, not for a signed-in person. The app uses the session.

### Server work the app will need (do it in the web app, own branch, tell first)

1. Better Auth Expo plugin + trusted origin / scheme for the app.
2. **Push tokens**: a table of device tokens per user (Expo push token, platform, last seen), routes to register and remove a token, and sending through the Expo Push API when a message arrives, when a conversation needs a human, or when an order comes in. Respect who can see each conversation (assignments and teams).
3. CORS is not needed for native requests; avoid adding it unless a web build of the app is planned.

## Brand

- Name: **Whasalia**. Logos in `../public/images/logo/` (`whasalia-icon-512.png`, `whasalia-logo.png`, `whasalia-logo-light.png`).
- Main color emerald (`#10b981`, dark `#059669`), dark slate backgrounds (`#0f172a`), white cards in light mode. Support light and dark mode.
- Tone: short, clear Spanish, "tú".

## Checks before saying something is done

- `npx tsc --noEmit`, lint and tests of this project pass.
- Tried on a simulator or Expo Go against the local server or a test account (never real customer data).
- Report what was not verified.
