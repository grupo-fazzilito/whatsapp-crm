import type { GlossaryText, HelpText } from './types'

export const GLOSSARY_EN: Record<string, GlossaryText> = {
  // Channels
  "whatsapp-business-api": {
    term: "WhatsApp Business API",
    short: "Meta's official connection that lets a business run WhatsApp from software, with several people and with automation.",
    body: [
      "The WhatsApp Business API is Meta's official way to connect a WhatsApp number to software. Unlike the phone app, it lets several people answer the same number, lets an AI reply, and lets you send approved templates.",
      "Whasalia connects only through Meta's official API (Cloud API), using Meta's embedded signup inside the dashboard. It doesn't use WhatsApp Web or unofficial apps, so the number isn't at risk of being blocked for that reason.",
      "For a business, it means answering as a team without sharing a phone, keeping the whole history in the CRM and measuring response times.",
    ],
  },
  "cloud-api": {
    term: "Cloud API",
    short: "The version of the WhatsApp Business API hosted by Meta; it is what Whasalia uses to connect your number.",
    body: [
      "The Cloud API is the WhatsApp Business API hosted by Meta. The business installs no servers: Meta receives and delivers the messages, and the software (here, Whasalia) shows and answers them.",
      "In Whasalia every WhatsApp number connects through the Cloud API, either in coexistence with the WhatsApp Business app or as an API-only number. On the connection screen the option is called “WhatsApp API only (Cloud API)”.",
      "Because it is the official route, you get the API features (templates, broadcasts, buttons) and Meta's rules, such as the 24-hour window.",
    ],
  },
  coexistencia: {
    term: "Coexistence",
    short: "Using the same WhatsApp number at once in the WhatsApp Business phone app and in Whasalia.",
    body: [
      "Coexistence is an official Meta mode: the number you already use in the WhatsApp Business app keeps working on the phone and is also connected to the API. While connecting, Meta asks you to scan a QR code from the WhatsApp Business app.",
      "In Whasalia you choose it in Channels → Connect channel → WhatsApp → “Coexistence: WhatsApp Business app + Whasalia”. What you send from the phone shows in the inbox as “Sent from the phone”, and the AI agent pauses in that chat so it doesn't interrupt you. You can bring your contacts and chat history (up to 6 months).",
      "Meta sets some limits: you need WhatsApp Business app 2.24.17 or later, you must open the app on the phone at least once every 14 days, and WhatsApp calls keep ringing on the phone, not in Whasalia. It's ideal if you don't want to change numbers.",
    ],
  },
  "registro-integrado": {
    term: "Embedded Signup",
    short: "Meta's official window that connects your WhatsApp number to Whasalia in minutes, with no technical setup.",
    body: [
      "Embedded Signup is Meta's process for a business to connect its number to an API provider from the provider's website. You sign in with Facebook, choose or create your WhatsApp Business account and confirm the number.",
      "In Whasalia it starts with the “Connect WhatsApp” button: a Meta window opens and, when you finish, the number shows in Channels. It works for both coexistence and an API-only number.",
      "It avoids copying technical keys or setting up webhooks by hand. A manual setup exists for advanced cases, but most businesses don't need it.",
    ],
  },
  "numero-solo-api": {
    term: "API-only number",
    short: "A WhatsApp number that works only through Whasalia, without the phone app, verified with a code by SMS or call.",
    body: [
      "An API-only number is registered directly on the WhatsApp API. It isn't used in the phone app: the whole team and the AI work from the system.",
      "In Whasalia you choose it as “WhatsApp API only (Cloud API)”. You need to receive an SMS or a call on that number to verify it. If the number is already on WhatsApp, you must first delete that account in the app, and the phone's history isn't brought over.",
      "In return, you receive and answer WhatsApp calls from the inbox, you get more sending capacity and you don't depend on a phone. It's the recommended option for teams or a new number.",
    ],
  },
  "ventana-de-24-horas": {
    term: "24-hour window",
    short: "The time in which you can send free-form messages to a customer: up to 24 hours after their last message.",
    body: [
      "WhatsApp, Instagram and Messenger only allow free-form messages up to 24 hours after the customer's last message. After that, on WhatsApp you can only write with a template approved by Meta.",
      "Whasalia tells you in the conversation when the window has expired (“Window expired: use a template”) and lets you pick a template with “Send template”. Automatic follow-ups can be timed to write before the window closes.",
      "Knowing the window avoids messages that aren't delivered and helps you plan your follow-ups.",
    ],
  },
  "chat-web": {
    term: "Web chat",
    short: "A floating chat you add to your website; its messages reach the same inbox as WhatsApp and Instagram.",
    body: [
      "Web chat (or a chat widget) is a bubble in the corner of your page where visitors write to you without leaving the site.",
      "In Whasalia you create it in Channels → Connect channel → Web chat. You choose the title, color, welcome message, position, allowed websites and what to ask before chatting (name, email, phone). At the end you copy a code and paste it before </body> on your site.",
      "Web chat conversations reach the shared inbox, and an AI agent can answer them just like on the other channels.",
    ],
  },
  "instagram-y-messenger": {
    term: "Instagram and Messenger",
    short: "Direct messages from your professional Instagram account and your Facebook page, connected together with Facebook and answered in the Whasalia inbox.",
    body: [
      "Instagram Direct and Messenger are the private messages of Instagram and of Facebook pages. Both connect through Meta's official API.",
      "In Whasalia both connect with the same button, “Continue with Facebook”: in “Choose what to connect” you tick the pages (Messenger) and the Instagram accounts linked to them, and press “Connect selected”. Each page and each Instagram account becomes its own channel, with its own AI agent.",
      "This way you answer Instagram and Facebook next to WhatsApp and Telegram, with the same team, the same AI agents and automatic comment replies.",
    ],
  },
  "instagram-direct": {
    term: "Instagram Direct",
    short: "The direct messages of your professional Instagram account, answered in the Whasalia inbox.",
    body: [
      "Instagram Direct is Instagram's private message inbox. A business can connect it to a system through Meta's official API, as long as the account is professional and linked to a Facebook page.",
      "In Whasalia you connect it in Channels → Connect channel → Instagram, with “Continue with Facebook”. First, in the Instagram app, turn on “Allow access to messages”. You receive text, photos, videos, audio and reactions, and answer from the inbox with your team or an AI agent.",
      "You can send free-form replies up to 24 hours after the customer's last message. Instagram has no templates: after that, you have to wait for the customer to write again.",
    ],
  },
  messenger: {
    term: "Messenger",
    short: "The private messages of your Facebook page, answered in the Whasalia inbox.",
    body: [
      "Messenger is Facebook's chat. When someone writes to your page, the message arrives through Messenger. It connects to a system through Meta's official API.",
      "In Whasalia you connect it in Channels → Connect channel → Messenger, with “Continue with Facebook”: you pick the pages you manage and press “Connect selected”. Each page is a channel with its own AI agent.",
      "As on Instagram, you can send free-form replies up to 24 hours after the customer's last message. You can also answer the comments on your Facebook posts automatically and message the person who commented privately.",
    ],
  },
  "bot-de-telegram": {
    term: "Telegram bot",
    short: "Your business's Telegram bot connected to Whasalia to receive and answer messages from the inbox.",
    body: [
      "Telegram lets you create bots for free with @BotFather. Each bot has a link (t.me/…) your customers open to write to you.",
      "In Whasalia you connect it in Channels → Connect channel → Telegram: you create the bot in @BotFather, copy the token it gives you, paste it in “Bot token” and press “Connect”. You receive text, photos, audio, documents and more, and answer from the inbox with your team or an AI agent. With Telegram Premium you can also answer your personal account's chats through the bot (Telegram Business).",
      "It's a channel with no approvals, no cost per message and no 24-hour window. One catch: a bot can't write first, so the customer has to open the bot and message it.",
    ],
  },
  "tiktok": {
    term: "TikTok",
    short: "The official connection of your TikTok Business account with Whasalia to read and reply to the comments on your videos.",
    body: [
      "Whasalia connects through TikTok's official API. You connect your account in Channels → Connect channel → TikTok → “Continue with TikTok”, sign in to TikTok and authorize Whasalia. Only Business accounts can be connected.",
      "Once connected, you see the comments on your videos in Automations → Comments → “Comments on your posts”, reply as your account, hide them and create rules that reply on their own: free with fixed text, or with AI using credits.",
      "TikTok direct messages depend on TikTok enabling its messaging API for Whasalia; for now it works with comments.",
    ],
  },
  "telegram-business": {
    term: "Telegram Business",
    short: "The Telegram Premium feature that lets your bot answer the chats of your personal Telegram account.",
    body: [
      "Telegram Business is part of Telegram Premium. It lets you connect a bot to your personal account so it handles your chats on your behalf.",
      "In Whasalia you turn on Business Mode in @BotFather and then, in Telegram, go to Settings → Telegram Business → Chatbots and add your bot. Your chats reach the inbox as a separate channel called “Personal account” and replies go out with your name. What you type on your phone also shows in the inbox and pauses the AI in that chat.",
      "The personal account counts as a second Telegram account, so you need the monthly plan. The bot only sees new messages, not earlier chats.",
    ],
  },
  "menu-de-bienvenida": {
    term: "Welcome menu",
    short: "The options a customer gets when they first write to a channel, so the right AI agent or person handles them.",
    body: [
      "A welcome menu asks customers what they need (for example Products, Support or Appointments) before anyone answers. That way each case reaches the right place.",
      "In Whasalia it is set per channel: in Channels, on the channel card, press “Configure” under “Welcome menu”. You write the question and up to 10 options, and choose who handles each one: an AI agent or your human team. On WhatsApp, up to 3 options go as buttons and 4 to 10 as a list. On Telegram they go as buttons. On Instagram, Messenger and the web chat it adapts to quick replies or a numbered menu.",
      "When it's on, the menu takes priority over the channel's agent in new conversations.",
    ],
  },
  // Inbox
  "bandeja-compartida": {
    term: "Shared inbox",
    short: "One inbox where your whole team answers messages from WhatsApp, Instagram, Messenger, Telegram and web chat.",
    body: [
      "A shared inbox brings the conversations of several channels into one place and lets several people answer them without sharing phones or passwords.",
      "In Whasalia it is the Inbox section. It has views (All, Mine, Unassigned, Attention, Snoozed, Resolved), filters by tag and priority, assignment, transfers, internal notes, mentions, quick replies and live notices of who is viewing or typing in each chat.",
      "With a shared inbox no customer goes unanswered, everyone knows who handles each case and the team's work can be measured.",
    ],
  },
  conversacion: {
    term: "Conversation",
    short: "The chat with a customer on one channel; in Whasalia it can be open, pending or resolved, and also snoozed.",
    body: [
      "A conversation is the thread of messages between your business and a customer on a channel. Besides the messages, it keeps who handles it, its tags and its event history.",
      "In Whasalia it has three statuses: Open (being handled), Pending (open but on hold) and Resolved. When resolving it you can pick a close reason. If the customer writes again, it reopens by itself. You can also snooze it until a date or mark it as unread.",
      "Statuses organize the day's work and feed the reports: how many were resolved, why and how fast.",
    ],
  },
  asignacion: {
    term: "Assignment",
    short: "Setting which team member handles a conversation.",
    body: [
      "Assigning a conversation gives it an owner. It prevents two people from answering the same thing, or nobody answering.",
      "In Whasalia you can assign by hand, take a chat yourself, assign several at once with bulk actions, or turn on round-robin auto-assignment. When a chat is assigned to someone else, others must ask for access to write.",
      "Assignment also defines what an agent sees if their inbox scope is “Only those assigned to them”.",
    ],
  },
  transferencia: {
    term: "Transfer",
    short: "Passing a conversation to another person or to an inbox group, with an optional reason.",
    body: [
      "Transferring hands a case to whoever can solve it best, for example from sales to support.",
      "In Whasalia you use the conversation's “Transfer” button, choose “Person” or “Team” and can write a reason. If you transfer to a group without choosing a person, it goes to the next available member in turn; if nobody is available, it stays in the group unassigned. Whoever receives it gets a notification.",
      "The conversation history shows who transferred it and to whom, so no context is lost.",
    ],
  },
  "nota-interna": {
    term: "Internal note",
    short: "A message inside the conversation that only your team sees; the customer never gets it.",
    body: [
      "Internal notes are for leaving context, asking for help or recording agreements without the customer seeing it.",
      "In Whasalia you switch the reply box from “Reply” to “Internal note” and press “Save note”. You can mention a teammate with @. Leaving a note never requires asking for access, even if the chat is assigned to someone else.",
      "Notes stay in the history and can be included in the backup, so the next person knows what happened.",
    ],
  },
  mencion: {
    term: "Mention",
    short: "Typing @ and a teammate's name in an internal note to notify them.",
    body: [
      "A mention gets one specific team member's attention inside a chat.",
      "In Whasalia you type @ in an internal note and pick the teammate. They get a notification and can open the conversation from the bell or from the notifications page.",
      "It's the quick way to ask for a second opinion without leaving the conversation or using another internal chat.",
    ],
  },
  "deteccion-de-colisiones": {
    term: "Collision detection",
    short: "Live notices of who is viewing or typing in a chat, plus access control so customers don't get two answers.",
    body: [
      "In a shared inbox, a collision is when two people answer the same customer at once. Collision detection prevents it by showing each person's presence.",
      "In Whasalia you see notices like “Ana is viewing” or “Ana is typing…”. If the chat is assigned to someone else, “Ask for access to write” appears and the assignee chooses “Allow” or “Decline”. Admins and the owner can “Enter without asking”, and the assignee is told. If the assignee is marked unavailable, whoever asks gets in directly.",
      "Internal notes never need access, and reassigning the chat closes any earlier access. So the customer gets one answer and each case has a clear owner.",
    ],
  },
  posponer: {
    term: "Snooze",
    short: "Taking a conversation out of the inbox until a date and time; it comes back by itself, or earlier if the customer writes.",
    body: [
      "Snoozing is for chats you can't solve now, for example when you're waiting for some information or a date.",
      "In Whasalia you press “Snooze” and choose In 1 hour, In 3 hours, Tomorrow at 9:00, Monday at 9:00 or “Date and time”. The conversation moves to the Snoozed view and returns to the inbox with a notice at that time. If the customer writes earlier, it comes back right away. “Wake now” brings it back whenever you want.",
      "It keeps the inbox clean without forgetting pending work. Snoozed conversations are never closed for inactivity.",
    ],
  },
  "motivo-de-cierre": {
    term: "Close reason",
    short: "The reason picked when resolving a conversation, such as “Order delivered”; Reports counts each reason.",
    body: [
      "A close reason classifies why each conversation ended: sale closed, question answered, spam, no reply from the customer and so on.",
      "In Whasalia admins (and agents with the “Groups” permission) create the list in Settings → Inbox groups → Close reasons. When pressing “Resolve”, the person picks one in “Why is it resolved?” or uses “Resolve without a reason”. Auto-close uses the reason “No reply from the customer”.",
      "Reports shows how many times each reason was used in the period, which shows where the team's time goes.",
    ],
  },
  "cierre-automatico": {
    term: "Auto-close",
    short: "Resolving by themselves the conversations where the customer didn't reply after a time you choose.",
    body: [
      "Auto-close keeps the inbox from filling up with chats that no longer expect anything from the business.",
      "In Whasalia an admin, or an agent with the “Groups” permission, turns it on in Settings → Inbox groups → “Close inactive chats”, choosing 6, 12, 24, 48 or 72 hours, or 7 days. It's off by default. Only chats where the business wrote last and the customer didn't answer are closed; if the customer wrote last, they are never closed. Snoozed conversations aren't either.",
      "They're resolved with the reason “No reply from the customer” and the history says it resolved by itself. If the customer writes again, the chat reopens.",
    ],
  },
  "acciones-masivas": {
    term: "Bulk actions",
    short: "Changing several conversations at once: assign, transfer to a group, tag, change status, resolve or mark as read.",
    body: [
      "Bulk actions save time when many chats need sorting, for example after a campaign.",
      "In Whasalia you press “Select” in the inbox, tick the conversations (or “Select all N”) and choose: Assign, Unassign, Transfer to team, Tag, Status, Resolve, Mark unread or Mark read.",
      "When you tag several chats, the tag also goes on each one's customer. When done you see how many were updated. If some couldn't be changed, it says so.",
    ],
  },
  "firma-del-agente": {
    term: "Agent signature",
    short: "The name of the person answering at the start of each reply, so the customer knows who they're talking to.",
    body: [
      "Signing replies gives a more personal touch and makes it clear which person is helping.",
      "In Whasalia an admin, or an agent with the “Groups” permission, chooses in Settings → Inbox groups → Agent signature: Do not sign, With the first name (Ana:) or With the full name (Ana Pérez:). It's off by default. The customer sees the name in bold above the message. Each agent can turn the signature off for a message with the “Sign as…” button in the reply box.",
      "AI messages and templates are not signed. Each person's profile name is used.",
    ],
  },
  "encuesta-de-satisfaccion": {
    term: "Satisfaction survey (CSAT)",
    short: "A question the customer gets when their chat is resolved, to rate the service from 1 to 5.",
    body: [
      "CSAT (Customer Satisfaction) measures how satisfied your customers are after each conversation.",
      "In Whasalia it's free and off by default. An admin, or an agent with the “Groups” permission, turns it on in Settings → Inbox groups → Satisfaction survey → “Send the survey when resolving”, and can change the question. The customer answers by tapping an option from 1 to 5 or typing the number. It's only sent if the customer wrote in the last 24 hours, and not if only the AI answered or the close reason is spam.",
      "Results appear in Reports and in the PDF report. Customers who rated 4 or 5 count as satisfied.",
    ],
  },
  "respuestas-rapidas": {
    term: "Quick replies",
    short: "Saved messages with a shortcut that you insert by typing / in the chat.",
    body: [
      "Quick replies save typing the same thing over and over: opening hours, payment methods, greetings.",
      "In Whasalia you create them in Settings → Quick replies with “New reply”: a shortcut, a title, the message and a few files if needed. You can use variables such as {nombre}, {negocio}, {agente} and {fecha}. In the chat you type / and the shortcut. Each member creates their own; admins can share them with the whole team.",
      "They make answers faster and consistent. They're different from WhatsApp templates: they need no approval from Meta, but are only sent inside the 24-hour window.",
    ],
  },
  // Team
  roles: {
    term: "Roles",
    short: "Owner, Admin and Agent: they define what each person can do in Whasalia.",
    body: [
      "A role groups permissions. Whasalia has three: Owner, Admin and Agent. Whoever creates the business becomes its owner, and there can be more than one.",
      "Agents answer chats; admins also set up the business, connect channels, see every conversation and manage Billing, Members, Integrations and Backup. For each agent you choose which sections they see, which conversations they see in the inbox and whether they can see customers' phone and email.",
      "Users are unlimited on every plan and there's no per-seat charge, so you can invite your whole team with the right role.",
    ],
  },
  "grupo-de-atencion": {
    term: "Inbox group (team)",
    short: "A group of team members, such as Sales or Support, to transfer conversations to and share them out automatically.",
    body: [
      "An inbox group (also called a team) brings together the people who handle the same kind of request.",
      "In Whasalia you create them in Settings → Inbox groups with “New group”, giving a name and its members. You can then transfer chats to a group, choose the group that receives auto-assignment and limit an agent to see only their groups' conversations.",
      "It organizes service by area and lets you measure each one. It has nothing to do with appointments or Google Calendar.",
    ],
  },
  "asignacion-automatica": {
    term: "Round-robin auto-assignment",
    short: "Sharing new conversations automatically among available people, in turns (round-robin) or to whoever has the fewest open chats.",
    body: [
      "Auto-assignment shares the work without anyone doing it by hand. The round-robin mode gives each new chat to the next person on the list.",
      "In Whasalia an admin turns it on in Settings → Inbox groups → Auto-assignment. They choose the mode (“Round robin” or “Whoever has the fewest open conversations”) and the group that receives conversations. A chat is assigned when a new conversation gets its first message and no AI agent handles it, or when the AI hands it over to a person. Whoever has gone longest without an assignment gets the next one.",
      "Only people marked as available receive chats. Work is shared fairly and customers get answers sooner.",
    ],
  },
  "alcance-de-bandeja": {
    term: "Inbox scope",
    short: "Which conversations an agent sees in the inbox: all of them, only those assigned to them, or those of their groups.",
    body: [
      "Inbox scope limits what each agent sees, so they focus on their own work or to protect information.",
      "In Whasalia it's set in Settings → Members → Permissions, under “Which conversations they see in the Inbox”: All conversations, Only those assigned to them, or Those of their teams (and the ones assigned to them). It also applies to counters, search, notifications and the MCP connector. It's chosen once the person has joined the business, not when inviting them.",
      "Admins always see every conversation.",
    ],
  },
  "secciones-visibles": {
    term: "Visible sections",
    short: "The parts of the dashboard each agent can open: Inbox, Contacts, Pipelines, Reports, Broadcasts and more.",
    body: [
      "Visible sections let you give each person only what they need for their job.",
      "In Whasalia you pick them when inviting an agent or later in Settings → Members → Permissions, under “What they can see”. Sections include Inbox, Contacts, Pipelines, Tasks, Orders and store, AI agents, Automations and flows, Broadcasts, Channels, Reports, WhatsApp templates, Tags, Groups and MCP connector. Their profile and Support are always available.",
      "For templates, tags and fields, the section lets them create and change them; without it, the agent only uses them. Admins see the whole dashboard.",
    ],
  },
  disponibilidad: {
    term: "Availability",
    short: "Each person's “Available” switch: only available people receive automatic conversations.",
    body: [
      "Availability says whether a person is working right now.",
      "In Whasalia everyone changes it from their user menu with “Available”. When it's off, they get no conversations from auto-assignment. Also, if someone asks for access to a chat assigned to an unavailable person, they get in directly without waiting for an answer.",
      "It's for breaks, end of shift or holidays, so chats don't sit waiting for someone who isn't there.",
    ],
  },
  "permiso-datos-de-contacto": {
    term: "Permission to see contact data",
    short: "A per-agent permission that decides whether they see customers' phone and email, or see them masked.",
    body: [
      "Some businesses don't want the whole team to be able to copy their customers' phone numbers and emails. This permission controls it per person.",
      "In Whasalia it's set when inviting an agent or editing their permissions in Settings → Members, with “See customers' phone and email”. It's on by default. When off, the agent sees the data masked (for example +51 9•• ••• 678 and a•••@gmail.com) in the inbox, contacts, orders and Marian, and can't change it. They can still answer chats.",
      "The masking is enforced on the server, not just on screen. Admins always see the full data.",
    ],
  },
  // AI
  "agente-de-ia": {
    term: "AI agent",
    short: "A virtual assistant that answers your customers on your channels with your business information and hands the chat to a person when needed.",
    body: [
      "An AI agent (or AI chatbot) understands what the customer writes and answers with the business's real data, at any hour.",
      "In Whasalia you create it in AI agents with “New agent”, starting from a template (Receptionist, Sales assistant, Support, Front desk (router) and others) or blank. You set its name, personality, tone, language, instructions and skills: FAQs, appointments and bookings, catalog, orders and handing over to a person. It reads the business details, hours, services, catalog and FAQs by itself. Then you assign it to one or more channels.",
      "Each agent action uses credits. It's different from Marian, the assistant for your team: the AI agent talks to your customers.",
    ],
  },
  marian: {
    term: "Marian",
    short: "Whasalia's AI assistant for the owner and the team: it tells you how the business is doing and does tasks in the system when you ask.",
    body: [
      "Marian is an assistant built into the dashboard. She doesn't talk to your customers: she talks to you and your team.",
      "You open her with the “Talk to Marian” button in the top bar. You can ask “How is my day going?”, today's orders, the conversations still unanswered or the day's report as a PDF. She also does tasks such as creating tags, pipelines, inbox groups, products, quick replies or FAQs. Before changing anything she always asks you to confirm.",
      "She works with the same permissions as the person writing to her. Your conversations with her stay in “History”, visible only to you, for 30 days after the last message. On the free plan each question uses credits; on a paid plan it's unlimited.",
    ],
  },
  "paso-a-humano": {
    term: "Human handover",
    short: "When the AI agent stops answering and passes the conversation to a person on the team.",
    body: [
      "Human handover makes sure cases the AI shouldn't or can't solve reach a person.",
      "In Whasalia the agent hands over when the customer writes one of the “Words that hand over to a person” (they need the “Hand over to a person” skill), when the AI sees a person is needed, or when your instructions say so. In “When handing over to a person, assign to…” you choose a group, a person or automatic distribution. If nobody ends up assigned, all available people are notified and the chat shows under “Attention needed”.",
      "When it hands over, and when a person replies, the AI pauses for 12 hours in that conversation so it doesn't interrupt.",
    ],
  },
  "entrenamiento-del-agente": {
    term: "Agent training",
    short: "The text where you tell the AI agent what isn't in the system: policies, deliveries, payment methods.",
    body: [
      "Training an agent means giving it your business's own context so it answers well.",
      "In Whasalia you do it in the agent's Training tab. The agent already reads the business details, hours, services, professionals, catalog and FAQs by itself: the “Already read from the system” list shows whether each one is “Complete” or “Not set up”, and “This agent can't see it” with a “Turn on” button when the skill is missing. In the box you write only what's missing, up to 5,000 characters, and press “Save training”. If something conflicts with the system, the system wins.",
      "Then test it in the Test tab with real questions from your customers.",
    ],
  },
  "preguntas-frecuentes": {
    term: "FAQs",
    short: "Answers your AI agents use word for word for your customers' common questions.",
    body: [
      "FAQs (frequently asked questions) are fixed answers to what you get asked most.",
      "In Whasalia they're in AI agents → FAQs. Each answer is used as written and you can limit it to certain agents. An agent with the “FAQs” skill checks them before answering.",
      "They're the most direct way to control what the AI says on sensitive topics such as prices, warranties or returns.",
    ],
  },
  // Billing
  credito: {
    term: "Credit",
    short: "The unit used to pay for artificial intelligence work in Whasalia. Flows, automations, reminders and fixed comment replies are free.",
    body: [
      "In Whasalia you only pay for what's automatic, and it's measured in credits. Answering by hand never costs anything, however many people are on your team.",
      "Only what the AI does uses credits: AI replies and actions (replies, AI follow-ups, summaries, suggested replies, data saved to the CRM), comments answered with AI, reading audio (per minute or part of one), images (per image) and PDFs (per page), calls answered by the AI and messages sent from the MCP connector or the API. Detecting comments, answering them with a fixed text, flows, automations and appointment reminders are free and keep working even with no credits left. The full list with each action's cost is in Settings → Credits, under “What each action costs”.",
      "The free plan includes free credits that renew every month and the monthly plan includes a bundle of credits each month (the current amount is on the Pricing page). If they run out, the AI pauses and messages reach the inbox for your team.",
    ],
  },
  "creditos-adicionales": {
    term: "Extra credits",
    short: "Credits used on the monthly plan after the month's credits are spent; they're billed proportionally on the next invoice.",
    body: [
      "Extra credits keep the AI from stopping mid-month when you're busier than expected.",
      "In Whasalia, on the monthly plan, when the month's credits run out the AI keeps going with extra credits. You're only charged for what you use, proportionally, on your next invoice, up to the extra usage limit you choose.",
      "Settings → Billing → “Your plan and billing” shows how many extra credits you've used this month and the estimated next charge.",
    ],
  },
  "limite-de-consumo-extra": {
    term: "Extra usage limit",
    short: "The most extra credits your business accepts to pay for in a month.",
    body: [
      "The extra usage limit gives you control over spending: you'll never pay for more extra credits than you chose.",
      "In Whasalia you set it in Settings → Billing → “Your plan and billing”, under “Monthly extra usage limit”, and press “Save limit”. When the limit is reached, automatic actions stop until you raise the limit or the next month starts.",
      "While the AI is paused, messages keep arriving in the inbox and your team can answer them by hand at no cost.",
    ],
  },
  "plan-gratis": {
    term: "Free plan",
    short: "Whasalia's free-forever plan: the whole CRM, shared inbox and unlimited users, with 1 connected account per service.",
    body: [
      "Whasalia has a free plan with no end date. It includes the whole CRM, the shared inbox, unlimited users, reports, up to 2 active automations (across automations, flows and comment rules), which use no credits, plus free AI credits that renew every month.",
      "It allows 1 connected account per service: 1 WhatsApp, 1 Instagram, 1 Facebook page, and so on for each channel. PDF reports are free too. Testing your AI agents uses credits, broadcasts have a monthly sending limit and the PDF catalog carries the Whasalia mark. CSV exports, backups and the WhatsApp catalog are for the paid plan only.",
      "If the same channels are connected in several accounts to get more free credits, Whasalia may remove those accounts' credits. You see it in the “Credits removed” notice.",
      "It's ideal to get started. When you need more accounts or more AI credits, you move to the monthly plan.",
    ],
  },
  "plan-mensual": {
    term: "Monthly plan",
    short: "Whasalia's paid plan in Peruvian soles: a bundle of credits each month, unlimited accounts per service and extra credits if they run out.",
    body: [
      "The monthly plan is paid in soles by card, through Culqi, and renews every month. The current price is on the Pricing page.",
      "It includes a bundle of credits each month (the current amount is on the Pricing page), unlimited accounts of each service, Marian and agent testing without spending credits, unlimited broadcasts, a PDF catalog with no watermark, the WhatsApp catalog, CSV exports and backups. The plan's credits expire at each renewal: they don't carry over from one month to the next. If credits run out, extra credits follow and are billed proportionally on the next invoice, up to your extra usage limit. You subscribe with the “Subscribe” button in the top bar or in Settings → Billing.",
      "There's no per-user charge. You can cancel at any time and the plan stays active until the end of the paid period.",
    ],
  },
  culqi: {
    term: "Culqi",
    short: "The Peruvian payment gateway Whasalia uses to charge the monthly plan by card, in soles.",
    body: [
      "Culqi is a payment gateway in Peru that processes credit and debit card payments.",
      "In Whasalia, when you subscribe Culqi's secure window opens: the first time you fill in your billing details (DNI or RUC, address and phone), enter your card and the plan is active right away. You get your receipt by email and can change the card from Billing.",
      "Whasalia is sold only in Peru, with prices in soles including IGV (sales tax).",
    ],
  },
  "tarifas-de-meta": {
    term: "Meta rates",
    short: "What Meta charges for WhatsApp API messages, such as templates; Whasalia adds no markup.",
    body: [
      "Meta separately charges certain messages sent through the WhatsApp API, at its official rates and depending on each customer's country. Templates are always charged.",
      "Meta bills the business directly, through the payment method you add in WhatsApp Manager; Whasalia adds no markup. In Reports, the WhatsApp (Meta) section shows an estimate of the messages Meta charges for.",
      "Keeping it in mind helps you plan your broadcasts and template follow-ups.",
    ],
  },
  // CRM
  crm: {
    term: "CRM",
    short: "A system to keep and follow up your customers: their details, conversations, sales and tasks.",
    body: [
      "CRM (Customer Relationship Management) is the software where a business records its customers and the status of each sale.",
      "In Whasalia the CRM is tied to the chats: each conversation creates or updates a contact, and from the same chat you can add tags, fill in custom fields, create deals in a pipeline and schedule tasks. The AI agent can also record data in the CRM.",
      "Having chats and CRM in one place avoids copying data by hand and shows which conversations turn into sales.",
    ],
  },
  contacto: {
    term: "Contact",
    short: "A customer's record in Whasalia: name, phone, email, tags, custom fields and history.",
    body: [
      "A contact is a person your business talks to or wants to talk to.",
      "In Whasalia contacts are created by themselves when someone writes on a channel, or you add them by hand or import them from a CSV file in Contacts. Each one keeps its details, tags, custom fields, origin, deals and tasks.",
      "If the same customer wrote to you on two channels, you can merge both contacts. The Contacts list isn't exported from there: to get a copy, an admin downloads a backup.",
    ],
  },
  etiqueta: {
    term: "Tag",
    short: "A colored label to classify contacts and conversations, such as “VIP” or “Wholesale”.",
    body: [
      "Tags group customers by any criterion useful to your business.",
      "In Whasalia admins and anyone with the «Tags» permission create them in Settings → Tags or on the fly from a chat, and the whole team can apply them. A tag put on a chat also goes on the contact, and removing it from the chat removes it from the contact. If you tell the AI when to use each one, the agent applies them by itself. You can filter the inbox by tag, tag many chats at once and send broadcasts by tag.",
      "A good tag list turns your contact base into segments ready to sell to.",
    ],
  },
  "campo-personalizado": {
    term: "Custom field",
    short: "Your own piece of data added to your contacts' records, such as birthday or district.",
    body: [
      "Custom fields store information a CRM doesn't include by default.",
      "In Whasalia an admin creates them in Settings → Custom fields with “Add field”. They can be Text, Number, Date, List of options or Yes / No. The AI agent can fill them in with what the customer says, and broadcasts can filter by their value.",
      "They let you segment and personalize messages with your business's own data.",
    ],
  },
  "embudo-de-ventas": {
    term: "Sales pipeline",
    short: "The stages a sales opportunity goes through, from new lead to won or lost, shown as a board.",
    body: [
      "A sales pipeline (or funnel) orders opportunities by the step they're at.",
      "In Whasalia they're in Pipelines. Creating one with “Add pipeline” sets up default stages, from New lead to Won, which you can rename, add or remove with “Manage pipeline”. Each deal is a card you drag between stages. You can have several pipelines.",
      "Seeing the pipeline shows where sales get stuck and how much money is at stake.",
    ],
  },
  negocio: {
    term: "Deal",
    short: "A sales opportunity with a contact, with a value and a stage in a pipeline; it ends as won or lost.",
    body: [
      "In a CRM, a deal is a possible sale with a specific customer.",
      "In Whasalia you create it with “Create deal” from the chat panel or “Add deal” on the pipeline board. You move it between stages and finally mark it with “Mark won” or “Mark lost”, with a reason. The AI agent, with “Register in the CRM”, can open and move deals forward based on what the customer says.",
      "Won deals count in the Sales report and in customer origin.",
    ],
  },
  etapa: {
    term: "Stage",
    short: "Each column of a sales pipeline, such as “New lead”, “Quoted” or “Won”.",
    body: [
      "A stage marks one step of the sales process.",
      "In Whasalia you manage them in Pipelines → “Manage pipeline”: rename, add or delete stages. To delete a stage, first move or delete its deals. Automations and the AI can move a deal to another stage.",
      "Clear stages help the whole team understand where each sale stands.",
    ],
  },
  tarea: {
    term: "Task",
    short: "A to-do with a due date and an owner, linked to a contact, a chat or a deal: call, quote, confirm.",
    body: [
      "Tasks keep follow-ups from depending on memory.",
      "In Whasalia they're in Tasks and can also be created from a chat with “Create task”. They have a title, due date, priority, owner, contact and deal. You see them as Pending, Overdue, Today, Upcoming or Completed, and get a notice when one is about to be due. When completing one you can “Schedule a follow-up”.",
      "A team with tasks up to date doesn't leave customers waiting for a call or a quote.",
    ],
  },
  "origen-del-cliente": {
    term: "Customer origin",
    short: "Where a customer came from the first time: an ad, a post, a campaign link or organically.",
    body: [
      "Knowing the origin tells you which campaigns bring customers and sales.",
      "In Whasalia the origin is recorded the first time the customer arrives from a click-to-WhatsApp, Messenger or Instagram ad, from a post or from a campaign link; otherwise it's organic. It shows on the contact and in Reports → Customer origin, which shows new customers and sales by origin type and by link.",
      "You can also use it as a broadcast audience and as a condition in automations. Meta only reports ads and posts for chats that start there.",
    ],
  },
  "enlace-de-campana": {
    term: "Campaign link",
    short: "A link that opens your WhatsApp, Instagram or Messenger chat and records which campaign the customer came from.",
    body: [
      "A campaign link identifies each source of customers: an influencer, a flyer, a story.",
      "In Whasalia you create them in Reports → Campaign links with “New link”. Each link opens WhatsApp, Instagram or Messenger and Whasalia recognizes where the customer came from. You see how many clicks, chats, customers and sales each one brings, and you can download its QR code.",
      "This way you compare campaigns with real data instead of guesses.",
    ],
  },
  "codigo-qr": {
    term: "Campaign QR code",
    short: "The QR code of a campaign link, to print on flyers, packaging or shop windows and open your chat with the origin recorded.",
    body: [
      "A QR code lets someone open a link by pointing their phone camera at it.",
      "In Whasalia each campaign link has its “QR code” in Reports → Campaign links. Whoever scans it opens the chat of the chosen channel and their origin is recorded with that link.",
      "It's how you measure how many customers and sales your printed materials bring. Not to be confused with the QR you scan from the WhatsApp Business app when connecting in coexistence.",
    ],
  },
  "fusion-de-contactos": {
    term: "Contact merge",
    short: "Joining two contacts that are the same customer, for example one from WhatsApp and one from Instagram, into one record.",
    body: [
      "The same customer may write to you on several channels and end up as two contacts. Merging them brings their history together.",
      "In Whasalia, from the contact's record, you use “Merge with another contact”, find the other one and choose which value to keep for each field. All the history moves to the contact that stays and the other one is deleted.",
      "You then see all the customer's conversations, deals and orders in one place.",
    ],
  },
  "importar-contactos": {
    term: "Contact import",
    short: "Uploading a CSV file with phone numbers to create many contacts at once.",
    body: [
      "Importing brings into Whasalia the customer list you already had in Excel, another CRM or your phone.",
      "In Whasalia you go to Contacts → “Import” and upload a comma-separated CSV. The “telefono” (or “phone”) column is required; name, email and company are optional, with Spanish or English headers. You see a preview and confirm with “Import N contacts”. At the end it tells you how many were imported and how many had an error.",
      "Include the country code in every phone number, for example +51 for Peru, so the number matches when the customer writes to you on WhatsApp.",
    ],
  },
  "motivo-de-perdida": {
    term: "Lost reason",
    short: "Why a deal was lost, such as “Price” or “Chose a competitor”; you pick it when you mark the deal as lost.",
    body: [
      "Recording why sales are lost shows what to fix: prices, response times, stock or follow-up.",
      "In Whasalia, when you press “Mark lost” on a deal, you pick the reason in “Why was it lost?” and can add a comment; if you pick “Other”, the comment is required. Five reasons come by default: Price, Chose a competitor, No response, Bad timing and Other. An admin edits the list in Pipelines → “Manage pipeline” → “Lost reasons”, and “Restore defaults” brings back the original list.",
      "Not to be confused with the close reason, which is picked when resolving a conversation in the inbox.",
    ],
  },
  "valor-ponderado": {
    term: "Weighted value",
    short: "The revenue you can expect from a pipeline: each open deal's value multiplied by the probability of its stage.",
    body: [
      "A pipeline's total value adds up every opportunity as if all of them would close. The weighted value is more realistic, because a brand-new deal is worth less than one in negotiation.",
      "In Whasalia it shows above the Pipelines board. The first stage counts about 10% and the probability rises with each stage up to 90%; won deals count 100% and lost deals are left out.",
      "Next to it you see Total deals, Pipeline value, Avg deal size, Won this month and Lost this month.",
    ],
  },
  "prioridad-de-conversacion": {
    term: "Conversation priority",
    short: "Low, Normal, High or Urgent: marks which chats to handle first in the inbox.",
    body: [
      "Priority helps the team handle important cases first, like a complaint or a big customer, even when they aren't the most recent.",
      "In Whasalia you change it with “Change priority” in the conversation header. In the inbox list you can filter by priority and sort with “Priority (urgent first)”. The chat history shows who changed the priority.",
      "Every conversation starts with Normal priority.",
    ],
  },
  "atencion-requerida": {
    term: "Attention needed",
    short: "Chats waiting for a person because the AI agent handed the conversation to the team.",
    body: [
      "When the AI can't solve something, or the customer asks to talk to a person, the conversation waits for someone on the team.",
      "In Whasalia those chats are gathered in the inbox's Attention view. Under “Inbox”, in the side menu, “Attention needed” shows how many chats are waiting; pressing it opens that view. If the conversation is assigned to someone, that person gets the “AI asks for a person” notification; if not, the available people in its group or on the team get it.",
      "The chat leaves that view when someone on the team replies or the conversation is resolved.",
    ],
  },
  "agenda-automatica": {
    term: "Automatic schedule (Send schedule)",
    short: "Sending the customer the free days and times so they pick their booking by tapping options in the chat, without the AI and without credits.",
    body: [
      "The automatic schedule lets the customer book on their own, without back-and-forth messages to find a time.",
      "In Whasalia, with bookings turned on, you press “Send schedule” in the chat's reply box. You choose the “Service” (or “Let the customer choose”) and “Attended by” (or “Anyone with free time”); in real estate, also “What is visited”. The customer taps the day and time, and the booking shows up in the chat and in your bookings.",
      "It doesn't use the AI or spend credits. On WhatsApp it can only be sent within the 24-hour window.",
    ],
  },
  "llamadas-de-whatsapp": {
    term: "WhatsApp calls",
    short: "Voice calls your customers make to your WhatsApp number, answered by your team from the browser.",
    body: [
      "With calls turned on, your customers see the call button in your WhatsApp chat, like with any contact.",
      "In Whasalia an admin turns them on in Channels, in the “WhatsApp calls” box of the number's card, with “Turn on calls”. The call rings in the dashboard of the people who see that conversation, and the first one to press “Answer” takes it with their computer's microphone.",
      "Meta only allows them on numbers connected to the API alone (not in coexistence) and with a messaging limit of 2,000 unique recipients a day or more.",
    ],
  },
  // Sales
  catalogo: {
    term: "Catalog",
    short: "The list of your products or services with prices, photos, variants and stock, used by the AI and the online store.",
    body: [
      "The catalog is the source of what you sell.",
      "In Whasalia you manage it in the products section (its name depends on your business type): prices, photos, stock, variants, categories and attributes. You can add it one by one or import it from a CSV or Excel file. AI agents use it to answer and send photos, the online store shows it, orders take their prices from it and you can download it as a PDF catalog. On the monthly plan you can also sync it with the WhatsApp catalog.",
      "An up-to-date catalog lets the AI answer well without repeating prices in its instructions.",
    ],
  },
  "tienda-online": {
    term: "Online store",
    short: "Your catalog as a web store: the customer fills a cart, enters their details and the order reaches Whasalia.",
    body: [
      "An online store lets you sell without the customer having to write about each product.",
      "In Whasalia you set it up in Online store: look, shipping profiles, in-store pickup, extra fees and stock rules, then use “Publish store”. Orders arrive in Orders, and the customer follows theirs on its own page, where they see the status and how to pay.",
      "It's enabled with the products and orders modules.",
    ],
  },
  pedido: {
    term: "Order",
    short: "A purchase recorded in Whasalia, made in the chat, in the online store or entered by your team.",
    body: [
      "An order brings together products, quantities, prices, delivery and payment.",
      "In Whasalia you see them in Orders: those taken by the AI agent with the “Orders” skill, those from the online store and those your team enters with “New order”. You confirm them, move their status forward and verify payment. The payment methods shown to the customer are set in Business setup → Orders & payments, and payments are verified by hand.",
      "Keeping orders next to the chat avoids losing sales between messages.",
    ],
  },
  reserva: {
    term: "Booking or appointment",
    short: "A slot booked with a customer in your free hours, through the chat or by your team.",
    body: [
      "Bookings organize the schedule of businesses that work by appointment: clinics, salons, restaurants, academies.",
      "In Whasalia they're enabled with the “Appointments & bookings” module and the section is named after your business (Appointments, Bookings or Classes). Availability is worked out from your opening hours and what's already booked. An AI agent with the “Appointments & bookings” skill checks, books and reschedules, and you can send the schedule to the customer so they pick a day and time by tapping options, with no AI and no credits used.",
      "It can sync with Google Calendar or use Calendly.",
    ],
  },
  "recordatorio-de-cita": {
    term: "Appointment reminder",
    short: "An automatic message before each appointment with “Confirm” and “Change date” buttons.",
    body: [
      "Reminders reduce no-shows.",
      "In Whasalia they're set up in Automations → Reminders: add the ones you want (up to 10) and choose how long before each goes out, from 30 minutes to 48 hours, in half-hour steps; you can remove any and write its own text. You start with “24 hours before”, “4 hours before” and “2 hours before”. They're sent by themselves before each confirmed or pending appointment; when booked at short notice, only the closest one goes out. “I confirm” confirms attendance and “Change date” lets the customer pick another time. If the customer hasn't written in the last 24 hours, it goes out as an approved WhatsApp template.",
      "Reminders are free: they use no credits.",
    ],
  },
  "google-calendar": {
    term: "Google Calendar",
    short: "The integration that creates your appointments as Google Calendar events and doesn't offer your busy times to customers.",
    body: [
      "Google Calendar is Google's calendar that many teams already use.",
      "In Whasalia you turn it on in Settings → Integrations and choose the mode: “One general calendar” for the whole business, or “One per professional”, where each person connects their own in Settings → Profile → “My Google Calendar”. Appointments are created as events and busy times aren't offered to customers.",
      "This avoids clashes between Whasalia and your personal calendar.",
    ],
  },
  calendly: {
    term: "Calendly",
    short: "The Calendly integration so your AI agent offers and books the times of your account.",
    body: [
      "Calendly is an online scheduling tool.",
      "In Whasalia you connect it in Settings → Integrations → “New integration” → Calendly. The AI agent offers and books your Calendly times, and appointments booked there show in Whasalia.",
      "Useful if you already run your schedule in Calendly and don't want to change it.",
    ],
  },
  "modulos-del-negocio": {
    term: "Business modules",
    short: "The features you turn on for your business type: appointments and bookings, professionals, services, products and orders.",
    body: [
      "Every business sells differently. Modules show only what you need.",
      "In Whasalia, choosing your business type turns on its recommended modules. You can change them in Settings → Business setup → Industry & modules: Appointments & bookings, Professionals and schedule, Services, Products, Orders and others. There you can also rename things (for example, Appointments or Classes).",
      "Active modules define which sections you see and what the AI can do.",
    ],
  },
  // Marketing
  "plantilla-de-whatsapp": {
    term: "WhatsApp template",
    short: "A message approved by Meta that you can send at any time, even outside the 24-hour window.",
    body: [
      "Templates (message templates) are the only way to start or resume a WhatsApp conversation outside the 24-hour window. Meta reviews them before approving and classifies them as Marketing, Utility or Authentication.",
      "In Whasalia you create them in Settings → Templates with “New template”: header, message with variables, footer and up to 10 buttons. You see how the customer will see it and send it to Meta. Its status can be Draft, In review, Approved or Rejected. Only approved ones can be sent, from a chat, a broadcast, an automation or a reminder.",
      "Meta charges for templates at its official rates; Whasalia adds no markup.",
    ],
  },
  difusion: {
    term: "Broadcast",
    short: "A mass send of a WhatsApp template to many contacts, chosen by tag, field, origin or a CSV file.",
    body: [
      "A broadcast sends the same message to a list of customers, for example for an offer or a notice.",
      "In Whasalia you create them in Broadcasts with “New broadcast”, in four steps: Template, Audience (all contacts, by tags, by custom field, by origin or by uploading a CSV), Personalize the variables and Send. Before sending you see the estimated reach. Afterwards you follow each recipient's status: sent, delivered, read, replied or failed.",
      "Replies reach the inbox as normal conversations. Broadcasts don't use Whasalia credits; the free plan has a monthly send limit and the monthly plan has none. Meta charges for each template sent at its rates.",
    ],
  },
  "seguimiento-automatico": {
    term: "Automatic follow-up",
    short: "A message sent by itself when the customer hasn't replied within the time you choose.",
    body: [
      "Follow-ups win back conversations that went cold, without anyone having to remember.",
      "In Whasalia they're automations with the “Customer didn't reply” trigger: you choose the time, the channels and whether it applies to chats handled by the AI, by people or both. If the customer writes, the follow-up is cancelled. Options include “Last call before the window closes (23 h)” and the “AI follow-up” step, which writes the message based on the conversation. After 24 hours, on WhatsApp only a template can be used.",
      "Each message sent by an automation uses 1 credit; if the AI writes it, it counts as an AI action.",
    ],
  },
  automatizacion: {
    term: "Automation",
    short: "A rule that does something by itself when an event happens: send a message, tag, assign, create a deal.",
    body: [
      "An automation joins a trigger with one or more actions.",
      "In Whasalia they're in Automations and work on WhatsApp, Instagram, Messenger, Telegram and the web chat. The triggers are New Message Received, First Message from Contact, Keyword Match, New Contact Created, Conversation Assigned, Tag Added, Time-Based (on the days and at the time you choose, for the contacts with a tag), Customer didn't reply and Arrives from an ad or link. Steps can send a message or a template, add or remove a tag, assign, update a field, create a deal, wait, check a condition, send a webhook, close the conversation or do an AI follow-up. There are templates to start quickly.",
      "Each message an automation sends uses 1 credit.",
    ],
  },
  flujo: {
    term: "Flow",
    short: "A guided conversation with buttons and branches, on all your channels, for menus, FAQs or screening before handing over to a person.",
    body: [
      "A flow (or button chatbot) takes the customer through predefined options.",
      "In Whasalia you create them in Automations → Flows, from a template or from scratch, in a visual step editor; the section is in Beta. They work on WhatsApp, Instagram, Messenger, Telegram and the web chat, with buttons, lists or a numbered text menu. It starts with a keyword, with the customer's first message, or only manually. You can see the latest runs with a log of each step.",
      "Flows are free: they use no credits, except for steps that use AI.",
    ],
  },
  "respuesta-automatica-a-comentarios": {
    term: "Automatic comment replies",
    short: "Answering comments on your Instagram and Facebook posts by themselves and sending a private message to whoever commented.",
    body: [
      "Many sales start with a “price?” in a comment. Answering on time and moving it to a private chat is key.",
      "In Whasalia you set them up in Automations → Comments with rules: for any comment or one with a keyword, on one post or all of them. Whasalia replies to the comment with one of the texts you wrote, picked at random, and sends the person a private message; the conversation continues in the inbox. Each person gets a reply once per post. You can also see your posts' comments and answer them by hand at no cost.",
      "Replying with a fixed text is free, with or without a plan. If you turn on “Reply with AI”, the AI writes each reply from the comment and uses credits per comment; without credits your fixed text is sent.",
    ],
  },
  // Reports
  reportes: {
    term: "Reports",
    short: "Whasalia's service and sales metrics: response times, volume, per-agent performance, AI usage and sales.",
    body: [
      "Reports show how your team serves customers and what results it gets.",
      "In Whasalia, the Reports section has Service, Volume, Team, AI, Sales and, for admins, Customer origin, Campaign links and WhatsApp (Meta). It includes first response time, the share within the target (SLA), close reasons and customer satisfaction. Agents see “My performance” with their own numbers.",
      "You can download the report as a PDF for free on every plan. Exporting tables to CSV is a paid-plan feature.",
    ],
  },
  "tiempo-de-primera-respuesta": {
    term: "First response time",
    short: "How long a customer waits for the first answer after they start writing.",
    body: [
      "First response time is the metric customers feel the most.",
      "In Whasalia it's measured per service session: from the start of the session to the first answer from a person or the AI. Reports shows the median and also the first human response, which counts only answers from people, overall and per agent.",
      "Lowering this time usually raises sales: a customer who waits asks somewhere else.",
    ],
  },
  sla: {
    term: "SLA (response target)",
    short: "The maximum time your business sets as a target to answer; Reports shows how many sessions were answered within it.",
    body: [
      "An SLA (Service Level Agreement) is a service commitment. In customer service it's usually a first-response-time target.",
      "In Whasalia the target starts at 15 minutes and an admin changes it in Reports → Report settings → “First-response target (minutes)”. Reports shows how many sessions were answered within the target and how many are still unanswered past it.",
      "A clear target gives the team a concrete goal and tells you when to add people to a shift.",
    ],
  },
  respaldo: {
    term: "Backup",
    short: "A ZIP file with your conversations, contacts, products, automations and templates as CSV; a paid-plan feature.",
    body: [
      "A backup lets you keep a copy of your data outside the platform.",
      "In Whasalia an admin downloads it in Settings → Backup: choose what to include and a date range (empty for everything), whether to include internal notes, and press “Download backup”. Data comes as CSV files that open in Excel or Google Sheets; chat files come as links.",
      "Exports and backups are included in the monthly plan. The PDF report, on the other hand, is free for everyone.",
    ],
  },
  // Developers
  "api-rest": {
    term: "REST API",
    short: "The interface for your systems (n8n, Make, Zapier, your ERP or your code) to read and write data in Whasalia.",
    body: [
      "A REST API lets two programs talk over the internet with standard requests.",
      "In Whasalia, an admin creates keys in Settings → Integrations → “New integration” → API keys, with just the permissions needed and, optionally, an expiration. Each key belongs to your business and is shown only once. With it you read and change contacts, conversations, bookings, catalog, orders and CRM, up to 120 requests per minute. The documentation is on the API documentation page.",
      "Each message sent through the API uses 1 credit; reading and creating data is free.",
    ],
  },
  webhook: {
    term: "Webhook",
    short: "An automatic notice Whasalia sends to your URL when something happens, such as a new message.",
    body: [
      "A webhook is a call one system makes to another the moment an event happens, without the other having to ask.",
      "In Whasalia you set them up in Settings → Integrations → Webhooks: choose the URL and the events. Each notice is a POST with JSON signed with HMAC-SHA256, and if it fails it's retried after 1 min, 5 min, 30 min, 2 h, 6 h and 24 h. You see the recent deliveries of each URL and, after 20 failures in a row, the endpoint is disabled on its own and admins are notified. Automations also have a “Send Webhook” step.",
      "It's for taking Whasalia data to your ERP, your spreadsheet or any other system instantly.",
    ],
  },
  "conector-mcp": {
    term: "MCP connector",
    short: "Connects Claude, ChatGPT or another AI assistant to Whasalia, with the same permissions you have in the dashboard.",
    body: [
      "MCP (Model Context Protocol) is a standard for AI assistants to use external tools.",
      "In Whasalia it's in Settings → MCP connector. You copy the connector address and add it in your app (Claude, ChatGPT, Claude Code, Cursor, n8n and others); it asks you to sign in to Whasalia and choose the business. Each person connects their own with their role's permissions. Owners and admins always can; an agent, only if an admin gives them the “MCP connector” permission in Settings → Members → Permissions. Everything it does is logged, and you can undo the changes.",
      "This way you can check or update your CRM from your usual AI assistant. Each message sent to a customer from the connector uses 1 credit.",
    ],
  },
  // Settings and permissions
  propietario: {
    term: "Owner",
    short: "The highest role in a Whasalia business: they can do everything, including managing admins and other owners.",
    body: [
      "The owner is the person responsible for the business in Whasalia. Whoever creates the business becomes its owner, and there can be more than one.",
      "Only an owner can invite admins, change the role of an admin or another owner, make new owners and remove admins or owners from the business. They do it in Settings → Members, with each person's role selector. A business always needs at least one owner: the last one can't be removed or have their role changed.",
      "Like admins, the owner sees the whole dashboard, every conversation and customers' full data.",
    ],
  },
  "permisos-de-configuracion": {
    term: "Settings permissions",
    short: "Permissions given to an agent one by one to change templates, tags, fields, groups or the business setup, or to use the MCP connector.",
    body: [
      "An agent uses what the business has already set up, but doesn't change it. Settings permissions open specific parts of that setup to them.",
      "In Whasalia they're in the “Settings” group of “What they can see”, when inviting an agent or in Settings → Members → Permissions: “WhatsApp templates”, “Tags”, “Custom fields”, “Groups”, “Business setup” and “MCP connector (Claude, ChatGPT…)”. With each one, the agent can create and change that very thing; without it, they only use it.",
      "They're never included in “Everything”: they're ticked one by one. Credits, Billing, Integrations, Backup and Members stay admin-only.",
    ],
  },
  "nombres-personalizados": {
    term: "Custom names",
    short: "What your business calls its team, services, bookings and customers, for example Appointments or Patients.",
    body: [
      "Every industry has its own words: a clinic sees patients, a restaurant takes reservations and a barbershop books appointments.",
      "In Whasalia you change them in Settings → Business setup → Industry & modules, under “Custom names”: Team, Service, Booking and Customer, each in singular and plural. If you leave one empty, the suggested name for your business type is used.",
      "This way your team sees its usual vocabulary in the dashboard, for example in the side menu.",
    ],
  },
  "fechas-especiales": {
    term: "Special dates",
    short: "Holidays, closures or days with different hours than usual, so the schedule and the AI respect them.",
    body: [
      "The weekly schedule doesn't cover everything: holidays, a stock-taking day or a day you open later.",
      "In Whasalia you add them in Settings → Business setup → Hours, under “Special dates”: choose the date, whether it's “Closed all day” or open with other hours, and an optional reason, for example “Public holiday”.",
      "Your AI agents take them into account: they don't offer appointments when you're closed and, if that day has other hours, they only offer those.",
    ],
  },
  "negocio-workspace": {
    term: "Business (workspace)",
    short: "Each business in your account has its own channels, contacts, team, settings, plan and credits.",
    body: [
      "With a single Whasalia account you can run more than one business, for example two branches or two brands.",
      "In Whasalia you switch business by pressing its name at the top of the side menu, and create another one with “Create business”. Each business has its own channels, contacts, team and settings, and also its own plan and credits. Whoever creates it becomes its owner.",
      "This way one business's customers and conversations never mix with another's.",
    ],
  },
  "respuesta-rapida-compartida": {
    term: "Shared quick reply",
    short: "A quick reply an admin makes available to the whole team.",
    body: [
      "Quick replies can be personal or shared. A personal one is only seen and used by whoever created it; a shared one is used by the whole team.",
      "In Whasalia, when creating or editing a reply in Settings → Quick replies, an admin ticks “Share with the whole team”. In the list each one says “Shared” or “Personal”. Only admins can share replies and change or delete shared ones.",
      "They make everyone answer the usual questions the same way: opening hours, payment methods or the shop's address.",
    ],
  },
  // AI, continued
  recepcionista: {
    term: "Receptionist (router agent)",
    short: "An AI agent that understands what the customer is looking for and passes the conversation to the agent that handles that topic.",
    body: [
      "When you have several agents, for example one for sales and one for support, the receptionist greets the customer and decides who takes it.",
      "In Whasalia you create it with the “Front desk (router)” template or by turning on the “Receptionist” skill in an agent. To decide, it reads the “What this agent handles” field of the others. Under “Can transfer to” you choose which agents it can pass the conversation to; if you pick none, it can transfer to every active agent that isn't a receptionist.",
      "The agent that gets the conversation answers right away, without the customer having to write again.",
    ],
  },
  "transferencia-entre-agentes": {
    term: "Agent transfer",
    short: "When an AI agent passes the conversation to another AI agent that handles that topic better.",
    body: [
      "A customer may start asking about a product and end up needing support. With transfers, each topic is answered by the agent prepared for it.",
      "In Whasalia you set it in the agent's Settings tab, under “Can transfer to”. If the customer asks about something another agent handles, it passes the conversation and that agent answers right away and keeps handling the chat. The conversation shows a “Transferred” line with both agents' names.",
      "It's different from a human handover: the conversation stays with the AI. Your team can also change a chat's agent under “AI agent” in the contact panel.",
    ],
  },
  "registro-de-ia": {
    term: "AI logs",
    short: "The history of every answer your AI agents gave, with what they understood and how confident they were.",
    body: [
      "To improve an agent you need to see what it answered and why. The logs keep every answer.",
      "In Whasalia they're in AI agents → AI logs. Each row shows what the customer said, what the AI answered, the detected intent, the confidence as a percentage and the channel, with an “Open conversation” link. You can filter by agent, intent and dates.",
      "If you see low-confidence answers or wrongly detected intents, complete the training or add an FAQ.",
    ],
  },
  intencion: {
    term: "Intent",
    short: "What the customer wants in a message, for example a price, a booking or an order, as detected by the AI.",
    body: [
      "Every message has an intent behind it: “how much?” is not the same as “I want to cancel my appointment”.",
      "In Whasalia the AI agent detects the intent of each message and saves it in the AI logs: Greeting, FAQ, Business info, Service info, Pricing, Availability, Booking, Cancellation, Catalog, Order, Handed over, Transfer to agent, Emergency, After hours, Farewell or Other.",
      "Filtering by intent tells you what your customers ask most and where the agent needs more help.",
    ],
  },
  "habilidades-del-agente": {
    term: "Agent skills",
    short: "What an AI agent can do besides chatting: answer FAQs, book, show the catalog, take orders, hand over to a person or route.",
    body: [
      "Skills decide which tools the agent uses. An agent without the bookings skill doesn't book, even if asked.",
      "In Whasalia you turn them on in the agent's Settings tab, under “Skills”: “FAQs”, “Appointments & bookings”, “Catalog”, “Orders”, “Hand over to a person” and “Receptionist”. In the Training tab, the “Already read from the system” list shows “This agent can't see it” when a skill is missing, with a “Turn on” button.",
      "The “Words that hand over to a person” only work if the agent has the “Hand over to a person” skill.",
    ],
  },
  "reglas-de-ia-por-boton": {
    term: "AI rules per button",
    short: "What your AI agent does when the customer presses a quick-reply button of a WhatsApp template.",
    body: [
      "A template can end with buttons such as “Tell me more” or “Not interested”. The rules tell the agent what to do with each one.",
      "In Whasalia they're in each template's editor, in Settings → Templates, under “What the AI does when each button is pressed”. You write one rule per button, for example “Send them the jackets catalog and ask what size they need”, and press “Save AI rules”.",
      "They're optional and Meta doesn't review them, so you can change them even after the template is approved. They work in conversations handled by an AI agent.",
    ],
  },
  "resumen-de-conversacion": {
    term: "Conversation summary",
    short: "An AI-made summary of a chat: key points, customer intent, pending items and a suggested next step.",
    body: [
      "Reading a long chat to understand a case takes time, especially when a teammate hands it to you.",
      "In Whasalia you press “Summarize” in the conversation header and then “Generate summary”. It's built from the chat's messages; internal notes are not used. The summary stays saved in the conversation with the date and who generated it, and you can “Copy summary” or “Regenerate”.",
      "Each summary generated uses credits.",
    ],
  },
  "respuesta-sugerida": {
    term: "Suggested reply",
    short: "A reply draft the AI writes in the chat box so the person can review it before sending.",
    body: [
      "A suggested reply helps your team answer faster without losing control of what gets sent.",
      "In Whasalia it's in the inbox reply box. With the box empty the button says “Suggest reply”; if you already wrote something, it says “Improve my draft with AI” and rewrites your text. It uses the business information and the personality of the chat's AI agent. It's never sent on its own: you review it, edit it and send it.",
      "Each suggestion uses credits.",
    ],
  },
  "transcripcion-de-audios": {
    term: "Voice note transcription",
    short: "Turning your customers' voice notes into text, for your team and so the AI agent can answer them.",
    body: [
      "Many customers prefer sending voice notes. Transcribing them lets you read them quickly and lets the AI understand them.",
      "In Whasalia, “Transcribe incoming voice notes automatically” is on by default: every incoming voice note becomes text. You can also press “Transcribe” on an audio and then “Show transcript”. Only admins change the option, in “AI assistant settings”, inside “Summarize” in any chat.",
      "Each transcribed audio uses credits per minute or part of one. Viewing a transcript that already exists doesn't use them again.",
    ],
  },
  "pausa-de-la-ia": {
    term: "AI pause",
    short: "The time the AI agent stops answering in a chat because a person is handling it.",
    body: [
      "If a person and the AI answer at the same time, the customer gets crossed messages. The pause prevents it.",
      "In Whasalia the AI pauses for 12 hours in a conversation when someone on the team replies from the inbox, presses “Take over”, when the agent hands the chat to a person or, with coexistence, when you reply from the WhatsApp Business app on your phone. During the pause, the contact panel shows “AI paused until…” with the time.",
      "After the 12 hours the AI starts answering again by itself. To bring it back sooner, press “Hand back to AI”.",
    ],
  },
  // Sales, bookings and industries
  variante: {
    term: "Variant",
    short: "A version of a product, such as a size or a color, with its own SKU, price and stock.",
    body: [
      "Variants save you from creating a separate product for each size, color or portion.",
      "In Whasalia you turn on “Has variants” when editing a product and add each one with its name and options (for example, size M). Each variant can have its own SKU, price and stock; if you leave the price empty, it uses the product's. In “New order” you pick the variant when adding the product.",
      "With variants, the AI and your customers see everything together and stock is tracked per version.",
    ],
  },
  "atributo-de-producto": {
    term: "Product attribute",
    short: "A detail that describes your products, such as brand or allergens, which the AI uses to search and filter.",
    body: [
      "Attributes organize what you sell with details specific to your industry: brand, material, bedrooms, allergens.",
      "In Whasalia you find them in Settings → Business setup → Industry & modules, under “Product attributes”. Your business type brings some “industry” ones and you can add your own: text, number, a list with one or several options, or Yes / No. If you tick “Filterable”, customers and the AI can filter by that detail.",
      "That way the AI answers questions like “do you have anything vegetarian?” without you writing it in its instructions.",
    ],
  },
  "perfil-de-envio": {
    term: "Shipping profile",
    short: "A shipping cost rule for the online store: free, flat price, by weight or paid at destination.",
    body: [
      "A shipping profile sets how much the customer pays to receive an online store order.",
      "In Whasalia you create them in Online store → Shipping with “New profile”. There are four types: “Free”, “Flat price per order”, “By weight” (with ranges in kg) and “Shipping paid at destination”, where the customer pays the courier or agency on delivery. Each profile can have a delivery time and a “Free shipping from” amount. The customer picks one at checkout.",
      "To publish the store you need at least one active profile or store pickup.",
    ],
  },
  "metodo-de-pago": {
    term: "Payment method",
    short: "A way your customer pays you, such as a wallet QR code, a bank transfer or cash, which you verify by hand.",
    body: [
      "Payment methods tell the customer how to pay you after placing an order.",
      "In Whasalia you add them in Settings → Business setup → Orders & payments. The types are “QR code (wallet)”, “Bank transfer”, “Cash”, “Card on delivery” and “Other”, with their instructions and, if you want, the QR image. With “Ask for proof”, the customer is asked for a screenshot of the payment.",
      "Whasalia doesn't collect these payments for you: they go straight to your account and your team verifies them.",
    ],
  },
  "comprobante-de-pago": {
    term: "Payment proof",
    short: "The payment screenshot the customer sends so your team can verify it and mark the order as paid.",
    body: [
      "Payment proof keeps you from treating an order as paid without checking it.",
      "In Whasalia, if the payment method asks for proof, the order stays in “Awaiting proof”. When the customer sends the image in the chat, it's saved on the order, the payment moves to “To verify” and the conversation is marked unread. In the order details you see the “Payment proof” and press “Mark as paid”.",
      "The “To verify” filter in Orders shows the payments still to be checked.",
    ],
  },
  "lista-de-espera": {
    term: "Waitlist",
    short: "Customers who asked to be told on WhatsApp when a sold-out product is back in stock.",
    body: [
      "A waitlist turns a “we're out” into a future sale.",
      "In Whasalia the customer taps “Notify me when available” on a sold-out product in your online store and joins the Waitlist. When you restock, you press “Notify” or “Notify everyone” and they get a WhatsApp message. If more than 24 hours have passed since their last message, the notice goes out with the “Notify stock arrival” template.",
      "It shows in the menu with the products and orders modules.",
    ],
  },
  "catalogo-en-pdf": {
    term: "PDF catalog",
    short: "Your downloadable catalog, built with a design in Whasalia or uploaded by you, which the AI can send in the chat.",
    body: [
      "Many customers ask for “the catalog” to look at it calmly or forward it.",
      "In Whasalia you prepare it in Online store → Catalog: you choose the design, the products, which details show, texts and payment methods, or upload your own PDF. Your team and your customers download it from the store. With “Send the PDF when a customer asks for the catalog”, the AI agent sends it in the chat; if your store is published, it shares the store link.",
      "On the free plan the PDF carries “Generated by Whasalia.com” at the bottom; on the paid plan it comes without that mark.",
    ],
  },
  "catalogo-de-whatsapp": {
    term: "WhatsApp catalog",
    short: "Your products inside your WhatsApp, with the shop icon, the cart and product cards, loaded from Whasalia.",
    body: [
      "The WhatsApp catalog lets customers see your products and build a cart without leaving the chat.",
      "In Whasalia you connect it in Online store → WhatsApp with the product feed link, which you set up once in Meta Commerce Manager. Meta reads your products every hour. Whasalia is the source of truth: whatever you edit directly in Meta is replaced. The carts customers send arrive in Orders.",
      "The product feed is an export of your catalog and is included in the paid plan.",
    ],
  },
  profesional: {
    term: "Professional",
    short: "A person who serves appointments in your business, with their days, hours and the services they perform.",
    body: [
      "Listing each professional lets you offer only the times they can really serve.",
      "In Whasalia they're enabled with the “Professionals and schedule” module and the section is named after your business (for example, Doctors, Barbers or Therapists). Each one has a profile, availability, time off and the services they perform. You can link them to a team member with “CRM user” so they connect their own Google Calendar.",
      "The AI only offers free times of professionals marked “Available for bookings”.",
    ],
  },
  servicio: {
    term: "Service",
    short: "What you offer with a price and duration, which the AI explains and books, and you can show in your online store.",
    body: [
      "A service is an appointment with content: a haircut, a consultation, a class.",
      "In Whasalia they're enabled with the “Services” module and the section is named after your business (Services, Treatments or Courses). Each one has a name, category, price (or a “From” price) and duration. If it's “Active”, the AI offers it, and the appointment lasts as long as the service.",
      "You can also show it in your online store so the customer books or pays for it there.",
    ],
  },
  "capacidad-por-horario": {
    term: "Capacity per time slot",
    short: "How many bookings are accepted at the same time when they aren't assigned to a staff member, for example tables.",
    body: [
      "In a restaurant you don't book with a person but a place. Capacity says how many bookings fit in the same time slot.",
      "In Whasalia it's set in Settings → Business setup → Industry & modules, under “Maximum bookings per time slot”. It shows with the bookings module for business types where bookings aren't assigned to a professional.",
      "When a time slot reaches the maximum, it's no longer offered to customers.",
    ],
  },
  captacion: {
    term: "Property intake",
    short: "An owner who wants to sell or rent their property through your real estate agency, recorded in Whasalia.",
    body: [
      "For a real estate agency, bringing in properties matters as much as selling them.",
      "In Whasalia, with the Real estate business type, the Listings intake section shows up. The AI records owners from the chat, or your team creates one with “New intake”. Each one moves through the statuses New, Contacted, Evaluated, Signed, Rejected and Published, and shows as a board or a list.",
      "With “Publish as listing”, an admin creates the property in the catalog with its details and photos.",
    ],
  },
  "perfil-del-lead": {
    term: "Lead profile",
    short: "What a real estate customer is looking for (operation, area, budget, property type), with a score from 0 to 100.",
    body: [
      "The lead profile sums up what the customer wants so you can show them properties that fit.",
      "In Whasalia you see it in the contact panel inside the chat, for real estate businesses. The AI fills it in while chatting and your team can edit it: operation, areas, property type, budget, bedrooms, financing, timeframe and whether they want alerts about new listings. The score goes up with profile completeness, budget, financing, timeframe and engagement.",
      "Under “Matches” you see the active properties that fit and send them with “Send to chat”.",
    ],
  },
  "asignacion-de-leads": {
    term: "Lead routing",
    short: "Rules that assign each qualified real estate lead to an agent or a group by operation, area and budget.",
    body: [
      "Lead routing takes each customer to the agent who knows that area or that kind of deal.",
      "In Whasalia it's set in Settings → Business setup → Lead routing, for real estate businesses. Each rule has conditions and a target: “An agent” or “A team (in turns)”. Rules are checked top to bottom and the first match wins. Only conversations without an owner are assigned.",
      "Only admins change the rules.",
    ],
  },
  "categoria-de-plantilla": {
    term: "Template category",
    short: "The type of WhatsApp template Meta asks for: Marketing, Utility or Authentication.",
    body: [
      "Meta classifies each template by what it's for. The category sets how Meta reviews it and how it charges for it.",
      "In Whasalia you choose it in the template editor, in Settings → Templates: “Marketing” for promotions and news, “Utility” for confirmations, reminders and orders, and “Authentication” for verification codes. In authentication templates Meta writes the text and you only choose how many minutes the code lasts.",
      "Meta may change the category if it thinks the content belongs to another one. Meta charges per conversation at its own rates.",
    ],
  },
  "limite-de-difusiones": {
    term: "Free plan broadcast limit",
    short: "The most broadcast sends per month on the free plan; the monthly plan has no limit.",
    body: [
      "Each contact that gets a broadcast counts as one send. Failed sends don't count.",
      "In Whasalia the free plan has a limit of broadcast sends per monthly cycle, which starts each month on the date you created your account. In Broadcasts you see how many sends you've used and when the count resets. If a broadcast goes to more contacts than you have left, choose fewer contacts or subscribe to the plan.",
      "With the monthly plan broadcast sends have no limit. Broadcasts don't use Whasalia credits.",
    ],
  },
  disparador: {
    term: "Trigger",
    short: "The event that starts an automation or a flow: a message, a keyword, a tag, a time.",
    body: [
      "Every automation starts with a trigger; the steps come after.",
      "In Whasalia an automation can start with “New Message Received”, “First Message from Contact”, “Keyword Match”, “New Contact Created”, “Conversation Assigned”, “Tag Added”, “Time-Based”, “Customer didn't reply” or “Arrives from an ad or link”. A flow starts with a keyword, with the customer's first message, or only manually.",
      "Several triggers can be narrowed down: in “Tag Added” you choose the tag, in “Conversation Assigned” who it was assigned to, and in “Time-Based” the days, the time and the contacts.",
    ],
  },
  ejecucion: {
    term: "Run",
    short: "Each time an automation or a flow runs for a customer, with a log of what it did.",
    body: [
      "A run is one full pass: the trigger happened and Whasalia did the steps.",
      "In Whasalia the Automations list shows how many runs each one has and when the last one was; with “View Logs” you open each run with its status (success, partial or failed) and its steps. In a flow, “Runs” shows the 50 most recent with their status: Active, Completed, Handed off, Timed out, Paused by agent or Failed, plus the captured variables.",
      "Checking the runs is the fastest way to find out why something wasn't sent.",
    ],
  },
  "menu-numerado": {
    term: "Numbered menu",
    short: "A way to show a flow's options as numbered text, so the customer replies with the number.",
    body: [
      "Buttons and lists are handy, but they have limits on how many options and how long. A numbered menu sends the options as text: “1. …”, “2. …”.",
      "In Whasalia you choose it in a flow's “Send buttons” and “Send list” steps, under “How it's shown” → “Numbered text”. It takes up to 10 options. The customer replies with the number (1, 2, “two”, “option 2”) or the option's name, and “What the customer sees” shows you the message before you save it.",
      "With buttons or a list the customer can also type the number or the option's name instead of tapping it.",
    ],
  },
  "estado-de-whatsapp": {
    term: "WhatsApp status (posting)",
    short: "Posting to your WhatsApp status with Whasalia's help: it sends you the photo or video with the caption, ready to share.",
    body: [
      "Meta doesn't allow posting WhatsApp statuses through the API, so no system can upload them directly.",
      "In Whasalia you choose “WhatsApp status” as a destination in Posts. At the post's time, Whasalia sends the photo or video with the caption to the numbers you set up, from your WhatsApp, with a link to a page with “Share on WhatsApp”, “Download” and “Copy caption”.",
      "If more than 24 hours have passed since that number wrote to your business, the notice goes out with the “Status ready to post” template, which must be approved by Meta.",
    ],
  },
  "publicacion-programada": {
    term: "Scheduled post",
    short: "A post Whasalia sends by itself on the date and at the time you choose.",
    body: [
      "Scheduling lets you prepare content ahead of time and forget about the rest.",
      "In Whasalia, in Posts → “New post”, you choose “Schedule” and the date and time. You see it in the “Scheduled” tab until it goes out, then it moves to “History”. Whasalia checks every 5 minutes, so it may go out up to 5 minutes after the chosen time.",
      "Until it goes out you can edit or cancel it.",
    ],
  },
  "calendario-de-publicaciones": {
    term: "Posting calendar",
    short: "Days and times when Whasalia posts one of your products by itself, with a caption written by the AI.",
    body: [
      "Posting often keeps your business visible, but it takes time. The calendar does it for you with your catalog.",
      "In Whasalia you turn it on in Posts → “Automatic & settings” → “Weekly calendar”: you choose days and times, where to publish and the format. A day before, Whasalia picks the product you haven't posted for the longest and the AI writes the caption following your “Instructions for the AI captions”.",
      "The AI caption uses credits; if you have none left, a simple caption is used. If you chose to approve automatic posts, each one waits in “To approve” before going out.",
    ],
  },
  // Reports, notifications and account
  "sesion-de-atencion": {
    term: "Service session",
    short: "Each time a customer writes again to be served; it's the basis Reports uses to measure response times.",
    body: [
      "One conversation can have many sessions: the customer writes today about one order and next week about another. Measuring per session keeps an old chat from skewing your times.",
      "In Whasalia a session starts with the customer's first message when no session is open: after 24 hours of silence since the last reply or after the conversation is resolved. An unanswered session stays open until someone replies.",
      "Sessions are used to work out the first response, the share answered within your target (SLA), sessions answered by the AI or by people, and unanswered sessions. “How are these metrics calculated?”, in Reports, explains it.",
    ],
  },
  "tasa-de-derivacion": {
    term: "Handover rate",
    short: "The share of conversations the AI passed to a person on the team.",
    body: [
      "The handover rate shows how much the AI solves on its own and how much needs your team.",
      "In Whasalia you see it in Reports → AI as “Handover rate to people”, with the number of conversations handed over, and per AI agent in “By AI agent”. On the Dashboard, the “AI today” widget shows the day's handovers to a person.",
      "A high rate can mean the AI is missing information: fill in the FAQs, the catalog or the AI agent's instructions.",
    ],
  },
  "conversion-a-pedido": {
    term: "Conversion to order",
    short: "The share of the period's conversations that ended in an order.",
    body: [
      "Conversion to order measures how well your chats turn into sales.",
      "In Whasalia it's in Reports → Sales. It counts conversations with customer messages in the period that have an order that isn't canceled, against all of the period's conversations.",
      "If many orders stay pending or get canceled, review your follow-up and payment methods.",
    ],
  },
  "horas-pico": {
    term: "Busy hours",
    short: "The days and hours when your customers send you the most messages.",
    body: [
      "Knowing your busy hours helps you decide when to add people to the team or let the AI handle it.",
      "In Whasalia they're in Reports → Volume, on the “Busy hours” heat map: messages received by day of the week and hour, in your business's time zone. “Busiest hour” tells you the moment with the most messages in the period.",
      "If one channel grows a lot, it may be worth giving it its own AI agent or inbox group.",
    ],
  },
  "comprobante-electronico": {
    term: "Boleta or factura (electronic receipt)",
    short: "The SUNAT electronic receipt you get for each monthly plan charge: a factura with a RUC and a boleta with a DNI, CE or passport.",
    body: [
      "In Peru every payment comes with its electronic receipt. If you want to book the expense in your company's accounts, you need a factura with its RUC.",
      "In Whasalia the type comes from the document in your “Billing details”: with a RUC a factura is issued; with a DNI, CE or passport (PA), a boleta. It's issued to the “Name or company name” you entered.",
      "In Settings → Billing, the charges table shows each receipt in the “Receipt” column (“Boleta …” or “Factura …”) and you download it from there. While it's being issued, it says “Processing”.",
    ],
  },
  "vencimiento-de-creditos": {
    term: "Credit expiry",
    short: "The date until which you can use your credits; the monthly plan's credits expire when the plan renews and don't carry over.",
    body: [
      "Credits have an expiry date: the ones you don't use in time are lost.",
      "In Whasalia, the monthly plan's credits and extra credits expire every time the plan renews: that day you get the new month's credits, without adding what was left over. On the free plan, free credits renew every month on the date you created your account: what was left expires and you get the full amount again.",
      "In Settings → Credits you see how many credits expire and when (“… credits expire on …” or, with the plan, “… credits renew on …”). In “Activity”, expired credits show as “Expiry”.",
    ],
  },
  "widget-del-panel": {
    term: "Dashboard widget",
    short: "Each card on the Whasalia Dashboard: a number, a chart or a list you choose to see when you log in.",
    body: [
      "Widgets show you at a glance what's happening in your business today, without opening the reports.",
      "In Whasalia there are account, customer service, sales, artificial intelligence and team widgets, such as “Unanswered”, “Conversations handled today”, “Orders today” or “My tasks”. With “Customize” you add, remove and reorder them; the changes are just for you.",
      "Some depend on your role and modules: “AI credits” and “Free WhatsApp replies” are for admins only, “Today's schedule” needs bookings, “Orders today” needs orders and “Hot leads” is for real estate.",
    ],
  },
  "miembro-desactivado": {
    term: "Deactivated member",
    short: "A team member who can no longer open your business, but whose history is kept and whom you can reactivate.",
    body: [
      "Deactivating is useful when someone stops working with you, for a while or for good, and you want to cut their access without losing what they did.",
      "In Whasalia you do it in Settings → Members with “Deactivate”. The person can no longer open the business (not even through the MCP connector), their open conversations become unassigned and their history is kept. In the list they show as “Disabled”, and “Reactivate” lets them back in, with no new invitation.",
      "An admin can deactivate agents; only an owner can deactivate admins and owners. Nobody can deactivate themselves.",
    ],
  },
  // Integrations and API
  woocommerce: {
    term: "WooCommerce",
    short: "The WordPress online store; Whasalia syncs its products and orders, and can send it the orders made in chat.",
    body: [
      "WooCommerce turns a WordPress site into an online store, with its catalog, cart and orders.",
      "In Whasalia you connect it in Settings → Integrations with your store's address and a WooCommerce REST API key (Consumer key and Consumer secret); no plugin needed. Your products, with price, stock, photos and variants, reach your catalog and update every 6 hours; your website's orders reach Orders every 15 minutes.",
      "It's the only store Whasalia also sends orders to: with the order's “Send to WooCommerce” button, or on their own, as soon as they're created or when they're confirmed or paid. In your store they take stock and trigger whatever you set up there, such as your emails or your invoicing.",
    ],
  },
  vtex: {
    term: "VTEX",
    short: "E-commerce platform for large stores; Whasalia imports its catalog with price and stock, and its orders.",
    body: [
      "VTEX is an e-commerce platform used by stores with large catalogs.",
      "In Whasalia you connect it in Settings → Integrations with your VTEX account name and the AppKey and AppToken of an application key that can read the catalog and orders (OMS). The catalog updates every 6 hours and orders every 15 minutes.",
      "Data goes from VTEX to Whasalia: orders made in chat aren't created in VTEX.",
    ],
  },
  prestashop: {
    term: "PrestaShop",
    short: "Online store software; Whasalia imports its products, stock and orders.",
    body: [
      "PrestaShop is online store software you install on your own server or hosting.",
      "In Whasalia you connect it in Settings → Integrations with your store's address and a PrestaShop webservice key that can view products, stock, orders, customers and addresses. It needs PrestaShop 1.7 or newer.",
      "Products update every 6 hours and orders every 15 minutes. Orders made in chat aren't sent to PrestaShop.",
    ],
  },
  odoo: {
    term: "Odoo",
    short: "ERP Whasalia brings your products from and sends chat orders to as quotations.",
    body: [
      "Odoo is a business management system (ERP) with sales, inventory, invoicing and other areas of the business.",
      "In Whasalia you connect it in Settings → Integrations with your Odoo address, the database, your user (email) and an Odoo API key. Your products reach the catalog with price and stock, and update every 6 hours.",
      "On every Whasalia order, the “Send to Odoo” button creates a quotation in Odoo. On Odoo Online, the external API is only on Odoo's Custom plan; a self-hosted Odoo has no such restriction.",
    ],
  },
  "zoho-crm": {
    term: "Zoho CRM",
    short: "External CRM Whasalia syncs your contacts, deals and closed chats with, one way or both ways.",
    body: [
      "Zoho CRM is a cloud CRM many companies use to manage their sales.",
      "In Whasalia you connect it in Settings → Integrations with “Connect with Zoho”. Every new contact is created in Zoho as a Lead, without duplicates; your pipeline deals become Deals with the stage you choose, and closing a chat can add a note in Zoho. If you want, changes made in Zoho also come back to Whasalia.",
      "The integration is free on every plan. Only the note with the AI summary uses the summary credit.",
    ],
  },
  "permisos-de-clave-api": {
    term: "API key permissions",
    short: "What an API key can read or change in your business: everything, or only contacts, conversations, messages, catalog, orders, bookings, CRM or the MCP connector.",
    body: [
      "Giving each key only the permissions it needs limits what someone who gets hold of it could do.",
      "In Whasalia you choose them when you create the key, under “Permissions”: “Read everything”, “Read and write everything”, “Contacts and tags”, “Conversations and messages (read)”, “Send messages”, “Catalog”, “Orders”, “Bookings / appointments”, “CRM: deals, tasks, team” and “MCP connector”. A resource permission lets the key read and change that resource.",
      "Sending messages needs “Send messages” or “Read and write everything”. “MCP connector” isn't included in “Read and write everything”: you tick it separately.",
    ],
  },
  "registro-del-conector": {
    term: "MCP connector log",
    short: "The list of changes the apps connected through MCP made in your business, with a button to undo each one.",
    body: [
      "When an AI makes changes for you, it helps to see what changed and be able to revert it.",
      "In Whasalia it's in Settings → MCP connector, under “Changes made by the connector”. Each line says which app did what, such as creating a tag or pausing an automation. “Undo” deletes what was created or puts back the previous data, and the change is marked “Undone”.",
      "Changes to AI agents, FAQs, automations, flows, quick replies, comment rules, template button rules, tags and pipelines can be undone; sent messages can't. An admin sees and undoes everyone's changes; an agent, only their own.",
    ],
  },
  sincronizacion: {
    term: "Sync",
    short: "The automatic copy of data between Whasalia and another system, such as your online store, your ERP or your CRM.",
    body: [
      "Syncing saves you from copying the same data into two systems by hand.",
      "In Whasalia, with WooCommerce, VTEX and PrestaShop products update every 6 hours and orders every 15 minutes; with Odoo, only products. “Sync products” and “Import orders” do it right away. Products no longer in the store are turned off, and imported orders never message the customer.",
      "“Pause syncing” stops it without losing the connection. If the access details stop working, the integration shows “Check the connection” and doesn't sync on its own again until you fix them. With Zoho CRM, instead, you choose the direction: from Whasalia to Zoho, from Zoho to Whasalia or both ways.",
    ],
  },
}

export const HELP_EN: Record<string, HelpText> = {
  "crear-cuenta-y-primeros-pasos": {
    title: "Create your account and first steps",
    summary: "Create your free Whasalia account and get AI-powered service running: business details, agent, channel and team.",
    sections: [
      {
        heading: "Create the account",
        steps: [
          "Go to whasalia.com and press “Sign up free”.",
          "Enter your full name, business name, business type, country, email and a password.",
          "Press the button to send the code and type the 6-digit code that arrives in your email.",
          "Done: you're in the dashboard. If you see “Continue with Google” or “Continue with Facebook”, you can also sign up with that account and then fill in your business details.",
        ],
      },
      {
        heading: "The “Set up your business” wizard",
        paragraphs: [
          "Once you're in, the “Set up your business” wizard opens and asks for the essentials step by step: your business, contact, hours, what you sell, frequent questions and your AI agent. If you'd rather do it later, press “I'll set it up later” and pick it up from the Dashboard with “Continue setup”.",
        ],
      },
      {
        heading: "What the free account includes",
        paragraphs: [
          "The free plan doesn't expire. It includes the whole CRM, the shared inbox, unlimited users, reports, up to 2 active automations (across automations, flows and comment rules), which use no credits, 1 connected account per service and free AI credits that renew every month.",
        ],
      },
      {
        heading: "Follow the “Get your account running” list",
        paragraphs: ["The Dashboard shows a list of steps with your progress. We recommend this order:"],
        steps: [
          "Fill in your business details: opening hours, phone and address, so the AI answers well.",
          "Create your AI agent from a template.",
          "Train it with what it needs to know about your business.",
          "Test it by chatting as if you were a customer.",
          "Connect your WhatsApp, Instagram, Messenger or web chat.",
          "Assign your agent to the channel.",
        ],
      },
      {
        heading: "Choose your modules",
        paragraphs: [
          "Your business type turns on recommended modules. You can change them in Settings → Business setup → Industry & modules: Appointments & bookings, Professionals and schedule, Services, Products, Orders and others. There you can also rename things for your business.",
        ],
      },
      {
        heading: "Invite your team",
        paragraphs: [
          "In Settings → Members press “Invite”. There's no per-user charge, so you can add everyone who answers customers. More in the team and permissions guide.",
        ],
      },
    ],
  },
  "conectar-whatsapp": {
    title: "Connect WhatsApp (coexistence and new number)",
    summary: "Connect your WhatsApp number to Whasalia through Meta's official API: keeping the WhatsApp Business app on your phone (coexistence) or as an API-only number.",
    sections: [
      {
        heading: "Before you start",
        bullets: [
          "You need to be an admin of the business in Whasalia.",
          "Have your Facebook account at hand: Meta will ask you to sign in and choose or create your WhatsApp Business account.",
          "Whasalia uses only Meta's official API (Cloud API) with its embedded signup. It doesn't use WhatsApp Web or unofficial apps.",
          "A number can be connected to only one Whasalia business at a time.",
          "On the free plan you can connect 1 WhatsApp number. On the monthly plan you connect as many as you want: each number has its own card in Channels, its own AI agent and its own welcome menu.",
        ],
      },
      {
        heading: "Choose how to connect your number",
        bullets: [
          "Coexistence: WhatsApp Business app + Whasalia. For the number you already use in the WhatsApp Business app. It keeps working on the phone and also reaches Whasalia. You bring your contacts and chat history (up to 6 months). You need WhatsApp Business app 2.24.17 or later and must open it at least once every 14 days.",
          "Meta's limits in coexistence: WhatsApp calls keep ringing on the phone; at most 20 messages per second; groups, disappearing and view-once messages don't sync; broadcast lists become read-only; and linked devices such as WhatsApp Web are unlinked.",
          "WhatsApp API only (Cloud API): the number works only in Whasalia, without the app. You can receive and answer WhatsApp calls from the inbox and get more sending capacity (up to 80 messages per second). It's verified with a code by SMS or call. If the number is already on WhatsApp, you must first delete that account in the app; the phone's history isn't brought over.",
        ],
      },
      {
        heading: "Steps",
        steps: [
          "Go to Channels and press “Connect channel”.",
          "Choose WhatsApp.",
          "In “How do you want to connect your number?”, choose “Coexistence: WhatsApp Business app + Whasalia” or “WhatsApp API only (Cloud API)”.",
          "API only: if your number already has two-step verification, enter its 6-digit PIN in “Two-step verification PIN (optional)”. If it doesn't, Whasalia creates one and stores it encrypted.",
          "Optional: in “AI agent” choose the agent that will answer on this number, or leave “No agent (humans only)”.",
          "Press “Connect WhatsApp”. A Meta window opens: sign in with Facebook and choose or create your WhatsApp Business account and the number.",
          "For coexistence, scan the QR code Meta shows you with the WhatsApp Business app. For API only, enter the code that arrives by SMS or call.",
          "When you finish, Whasalia confirms the connection and the number shows up in Channels.",
        ],
      },
      {
        heading: "After connecting",
        bullets: [
          "In coexistence, keep the app open for a few minutes: your contacts and chat history arrive, marked as “Imported history”. What you send from the phone shows in the inbox as “Sent from the phone (WhatsApp Business)”.",
          "AI agent: on the number's card, choose it under “AI agent”. With “No agent (humans only)” only your team answers. When someone replies from the inbox or, in coexistence, from the phone, the AI pauses in that conversation.",
          "Welcome menu: press “Configure” on the card so customers pick an option when they first write and the agent or person you chose handles them.",
          "To send templates, add a payment method in WhatsApp Manager. Meta charges for templates at its official rates; Whasalia adds no markup.",
          "Calls: on an API-only number, the “WhatsApp calls” box on the card has “Turn on calls”. Calls ring in the inbox and are answered from the browser. Meta requires the number to have a messaging limit of 2,000 unique recipients a day or more.",
          "With “Edit”, in the card menu, you change the channel name and purpose (for example Sales or Support).",
        ],
      },
      {
        heading: "What you receive and can send",
        bullets: [
          "You receive text, photos, videos, audio and voice notes, documents, stickers, locations, button replies, reactions and orders placed from the WhatsApp catalog.",
          "From the inbox you send text, images, videos, audio and PDFs up to 16 MB, and you can react to messages.",
          "Messages with options, such as the welcome menu, go out as WhatsApp buttons or lists.",
          "If the customer comes from a click-to-WhatsApp ad or a campaign link, Whasalia saves that source on the contact.",
        ],
      },
      {
        heading: "24-hour window and templates",
        paragraphs: [
          "You can send free-form messages up to 24 hours after the customer's last message. In the conversation you see how much time is left.",
          "When the window expires, the reply box shows “Window expired: use a template”. Press “Send template”, choose an approved template and fill in its variables. Templates are created in Settings → Templates and Meta reviews them before approving them. They also let you write to a customer first and send broadcasts.",
        ],
      },
      {
        heading: "Pause or resume the channel",
        paragraphs: [
          "If you need to stop serving a channel for a while without deleting it, an admin opens its card menu in Channels and presses “Pause”. It works the same on every channel.",
          "While the channel is “Paused”, Whasalia ignores whatever arrives on it (messages, comments and calls), doesn't answer (no AI, flows or automations) and nothing can be sent from the inbox on that channel. The card explains this with a notice. What arrived during the pause doesn't show up in the inbox later.",
          "To serve it again, press “Resume” in the same menu.",
        ],
      },
      {
        heading: "Disconnect and common problems",
        bullets: [
          "To disconnect a number, open its card menu and press “Delete”. Conversations are kept and marked “account disconnected”; if you connect the same number again, they come back to it.",
          "“The Facebook SDK couldn't load”: turn off your ad or content blocker for Whasalia and try again.",
          "“The Facebook connection was cancelled” or “We didn't receive the WhatsApp account from Facebook”: the Meta window closed before finishing. Start again and complete every step.",
          "The number is already connected: a number can be in only one Whasalia business. Remove it from the other business first.",
          "The card shows “Error” with a notice that the number couldn't be registered: check the two-step verification PIN, delete the channel and connect it again.",
          "Coexistence: if you see “Chat history couldn't be requested”, new messages still arrive. Remember to open the app at least once every 14 days.",
          "You can't send templates: check that they are approved in Settings → Templates and that your account has a payment method in WhatsApp Manager.",
        ],
      },
    ],
  },
  "conectar-instagram": {
    title: "Connect Instagram",
    summary: "Receive and answer the direct messages of your professional Instagram account in the Whasalia inbox, and answer the comments on your posts automatically.",
    sections: [
      {
        heading: "Requirements",
        bullets: [
          "Be an admin of the business in Whasalia.",
          "A professional Instagram account linked to a Facebook page you manage.",
          "In the Instagram app, on the business account, go to Settings → Messages and story replies → Connected tools and turn on “Allow access to messages”. Without this, direct messages don't reach Whasalia.",
          "An Instagram account can be connected to only one Whasalia business at a time.",
          "On the free plan you can connect 1 Instagram account; on the monthly plan, as many as you want.",
        ],
      },
      {
        heading: "Steps",
        steps: [
          "Go to Channels and press “Connect channel”.",
          "Choose Instagram.",
          "Press “Continue with Facebook”, sign in and accept the permissions. If Facebook asks which pages to share, tick the page linked to your Instagram.",
          "Back in Whasalia, in “Choose what to connect”, tick the account (it shows as Instagram @username under its page). If you want, also tick the page to answer Messenger.",
          "Optional: write a purpose and choose the AI agent.",
          "Press “Connect selected”. The account shows up in Channels.",
        ],
      },
      {
        heading: "What you receive and can send",
        bullets: [
          "You receive text, photos, videos, audio, files and reactions. Replies to your stories arrive as text messages.",
          "Whasalia shows the customer's name and @username when Meta shares them.",
          "From the inbox you send text, images, videos, audio and PDFs up to 16 MB, and you can react to messages. Instagram shows text as is, without bold.",
          "Messages with options, such as the welcome menu, show as quick replies (up to 13); with more options, as a numbered menu.",
          "If the customer comes from an ad or a campaign link, Whasalia saves that source on the contact.",
          "Comments: in Automations → Comments you create rules that answer the comments on your posts and message the person who commented privately. The private message is sent only once per comment, within 7 days (a Meta rule). Replying with a fixed text is free; with “Reply with AI”, each answered comment uses credits.",
        ],
      },
      {
        heading: "24-hour window",
        paragraphs: [
          "You can send free-form replies up to 24 hours after the customer's last message. In the conversation you see how much time is left.",
          "Instagram has no templates. When the window expires, the reply box shows “Window expired: wait for the customer to write”: you can only reply again once the customer writes.",
        ],
      },
      {
        heading: "AI agent and welcome menu",
        bullets: [
          "On the account's card, in Channels, choose the agent under “AI agent”. You can use a different agent on each channel, or “No agent (humans only)”.",
          "With “Configure” under “Welcome menu”, customers pick an option when they first write and the agent or person you chose handles them.",
          "When a team member replies, the AI pauses in that conversation.",
        ],
      },
      {
        heading: "Disconnect and reconnect",
        bullets: [
          "To disconnect, open the card menu and press “Delete”. Conversations are kept and marked “account disconnected”; if you connect the same account again, they come back to it. The comment rules of that account turn back on by themselves.",
          "To reconnect, for example to grant a new permission, delete the account and connect it again with “Continue with Facebook”. While it's still connected it shows as “Already connected” and can't be ticked.",
        ],
      },
      {
        heading: "Common problems",
        bullets: [
          "Direct messages don't arrive: turn on “Allow access to messages” in the Instagram app (see the requirements).",
          "“No professional Instagram account linked.”: switch the account to professional in Instagram and link it to your Facebook page. Then connect again.",
          "“Your Facebook account doesn't manage any page (or you didn't select one).”: in the Facebook window tick the page linked to your Instagram, or ask for admin access to that page.",
          "“You cancelled the login or didn't grant the required permissions.”: try again and accept every permission Facebook asks for.",
          "“The Facebook session expired or no pages were found.”: you have 15 minutes to choose what to connect. Start again from “Connect channel”.",
          "“Connected in another business”: that account is already in another Whasalia business. Remove it there first.",
          "The card shows a webhook subscription notice, or messages stop going out with a token or permission error: delete the account and connect it again with “Continue with Facebook”.",
          "Comment rules say “Missing permission: connect the account again in Channels.”: delete the account and connect it again to grant the comments permission.",
        ],
      },
    ],
  },
  "conectar-messenger": {
    title: "Connect Messenger (Facebook page)",
    summary: "Receive and answer the messages of your Facebook page in the Whasalia inbox, and answer the comments on your posts automatically.",
    sections: [
      {
        heading: "Requirements",
        bullets: [
          "Be an admin of the business in Whasalia.",
          "Manage, on Facebook, the page you want to answer.",
          "A page can be connected to only one Whasalia business at a time.",
          "On the free plan you can connect 1 Facebook page; on the monthly plan, as many as you want.",
        ],
      },
      {
        heading: "Steps",
        steps: [
          "Go to Channels and press “Connect channel”.",
          "Choose Messenger.",
          "Press “Continue with Facebook”, sign in and accept the permissions. If Facebook asks which pages to share, tick the ones you want to answer.",
          "Back in Whasalia, in “Choose what to connect”, tick Messenger on each page. If the page has a linked Instagram account, you can tick it too. “Select all” ticks every available one.",
          "Optional: write a purpose and choose the AI agent.",
          "Press “Connect selected”. Each page shows up in Channels as its own channel.",
        ],
      },
      {
        heading: "What you receive and can send",
        bullets: [
          "You receive text, photos, videos, audio, files and locations. Whasalia shows the customer's name when Meta shares it.",
          "From the inbox you send text, images, videos, audio and PDFs up to 16 MB. Messenger shows text as is, without bold. On Messenger you can't react to messages from Whasalia.",
          "Messages with options, such as the welcome menu, show as quick replies (up to 13); with more options, as a numbered menu.",
          "If the customer comes from an ad or a campaign link, Whasalia saves that source on the contact.",
          "Comments: in Automations → Comments you create rules that answer the comments on your Facebook posts and message the person who commented privately. The private message is sent only once per comment, within 7 days (a Meta rule). Replying with a fixed text is free; with “Reply with AI”, each answered comment uses credits.",
        ],
      },
      {
        heading: "24-hour window",
        paragraphs: [
          "You can send free-form replies up to 24 hours after the customer's last message. In the conversation you see how much time is left.",
          "Messenger has no templates in Whasalia. When the window expires, the reply box shows “Window expired: wait for the customer to write”: you can only reply again once the customer writes.",
        ],
      },
      {
        heading: "AI agent and welcome menu",
        bullets: [
          "On the page's card, in Channels, choose the agent under “AI agent”. Each page can have its own agent, or “No agent (humans only)”.",
          "With “Configure” under “Welcome menu”, customers pick an option when they first write and the agent or person you chose handles them.",
          "When a team member replies, the AI pauses in that conversation.",
        ],
      },
      {
        heading: "Disconnect and reconnect",
        bullets: [
          "To disconnect, open the card menu and press “Delete”. Conversations are kept and marked “account disconnected”; if you connect the same page again, they come back to it. The comment rules of that page turn back on by themselves.",
          "To reconnect, for example to grant a new permission, delete the page and connect it again with “Continue with Facebook”. While it's still connected it shows as “Already connected” and can't be ticked.",
        ],
      },
      {
        heading: "Common problems",
        bullets: [
          "“Your Facebook account doesn't manage any page (or you didn't select one).”: in the Facebook window tick the page, or ask for admin access to that page.",
          "“You cancelled the login or didn't grant the required permissions.”: try again and accept every permission Facebook asks for.",
          "“The Facebook session expired or no pages were found.”: you have 15 minutes to choose what to connect. Start again from “Connect channel”.",
          "“Connected in another business”: that page is already in another Whasalia business. Remove it there first.",
          "The card shows a webhook subscription notice, or messages stop going out with a token or permission error: delete the page and connect it again with “Continue with Facebook”.",
          "Comment rules say “Missing permission: connect the account again in Channels.”: delete the page and connect it again to grant the comments permission.",
        ],
      },
    ],
  },
  "instalar-chat-web": {
    title: "Install the web chat on your site",
    summary: "Add a floating chat to your website and answer those conversations in the same inbox as WhatsApp and Instagram.",
    sections: [
      {
        heading: "Create the chat",
        steps: [
          "Go to Channels and press “Connect channel”.",
          "Choose Web chat.",
          "Fill in the chat title, color, welcome message and position (bottom right or bottom left).",
          "In “Allowed websites” enter your domains, one per line. If you leave it empty, the chat works on any site.",
          "In “Ask before chatting” tick whether to ask for name, email or phone.",
          "Press “Connect”.",
        ],
      },
      {
        heading: "Paste the code on your site",
        paragraphs: [
          "When you finish you'll see the code for your website. Copy it and paste it before the closing </body> tag on every page where you want the chat. If you use a site builder, look for custom code or site scripts.",
          "To change the look later, use “Configure widget” on the channel card.",
        ],
      },
      {
        heading: "Answer the messages",
        bullets: [
          "Conversations arrive in the Inbox with the web chat icon.",
          "You can assign an AI agent to the channel so it answers at any hour.",
          "The details the form asks for are saved on the contact's record.",
        ],
      },
    ],
  },
  "conectar-tiktok": {
    title: "Connect TikTok",
    summary: "Connect your TikTok Business account through TikTok's official authorization and reply to the comments on your videos from Whasalia, by hand or with automatic rules.",
    sections: [
      {
        heading: "Requirements",
        bullets: [
          "Be an admin of the business in Whasalia.",
          "A TikTok Business account. If yours is personal, switch it in TikTok: Profile → ☰ → Settings and privacy → Account → Switch to Business Account.",
          "A TikTok account can be connected to only one Whasalia business at a time.",
          "On the free plan you can connect 1 TikTok account; with the monthly plan, as many as you want.",
        ],
      },
      {
        heading: "Connect the account",
        steps: [
          "In Whasalia go to Channels, click “Connect channel” and choose TikTok.",
          "Click “Continue with TikTok”. TikTok opens.",
          "Sign in with your Business account and accept the permissions: account info, videos and comments.",
          "You come back to Whasalia and see the TikTok card with your account's name and picture.",
        ],
      },
      {
        heading: "See and reply to comments",
        steps: [
          "Go to Automations → Comments → “Comments on your posts”.",
          "Choose your TikTok account and one of your videos.",
          "You see the comments live, marked as Unanswered, Replied or Hidden.",
          "Write your reply: it's published on TikTok as your account. You can also hide a comment and show it again.",
        ],
      },
      {
        heading: "Automatic replies",
        bullets: [
          "In Automations → Comments create a rule with keywords (for example “price” or “info”) and choose which videos it applies to, or all of them.",
          "With fixed text, replying is free. If you turn on “Reply with AI”, the AI writes each reply from your business information and uses credits.",
          "On TikTok the reply is public, on the comment; no private message is sent.",
        ],
      },
      {
        heading: "Disconnect or authorize again",
        paragraphs: [
          "You can disconnect the account from its card in Channels. If TikTok asks to authorize again (for example, because the permission expired), the card says so: click “Update connection” and accept again in TikTok.",
          "TikTok direct messages depend on TikTok enabling its messaging API for Whasalia; for now it works with comments.",
        ],
      },
    ],
  },
  "conectar-telegram": {
    title: "Connect Telegram",
    summary: "Connect your business's Telegram bot in minutes and answer its chats in the inbox. With Telegram Premium, also your personal account's chats (Telegram Business).",
    sections: [
      {
        heading: "Requirements",
        bullets: [
          "Be an admin of the business in Whasalia.",
          "A Telegram account to create the bot with @BotFather. It's free and needs no approvals.",
          "A bot can be connected to only one Whasalia business at a time. If the bot was connected to another tool, it will stop receiving messages there.",
          "On the free plan you can connect 1 Telegram account; on the monthly plan, as many as you want.",
        ],
      },
      {
        heading: "Create the bot and connect it",
        steps: [
          "In Telegram, open @BotFather and send /newbot. Whasalia has an “Open @BotFather” button.",
          "Give it a name (e.g. “Ana's Store”) and a username ending in “bot” (e.g. AnasStoreBot).",
          "BotFather replies with a token, similar to 123456789:AAH… Copy all of it.",
          "In Whasalia go to Channels, press “Connect channel” and choose Telegram.",
          "Paste the token in “Bot token”. Optional: change the name, write a purpose and choose the AI agent.",
          "Press “Connect”. You'll see “Your bot's link” (t.me/…): share it on your website and social media so customers can write to you.",
        ],
      },
      {
        heading: "What you receive and can send",
        bullets: [
          "The customer opens your bot's link and writes to it. A bot can't write first: it only answers people who already messaged it.",
          "You receive text, photos, videos, video messages, GIFs, voice notes, audio, documents, stickers, locations and shared contacts.",
          "Only private chats are handled: messages from Telegram groups and channels don't reach the inbox.",
          "From the inbox you send text, images, videos, audio and PDFs up to 16 MB. Bold and italics are kept.",
          "Messages with options, such as the welcome menu, show as Telegram buttons.",
        ],
      },
      {
        heading: "No 24-hour window",
        paragraphs: [
          "Telegram has no reply window and no templates: you can answer a customer whenever you want, even days after they wrote. Telegram doesn't charge for messages.",
          "If the customer blocked the bot, your messages aren't delivered.",
        ],
      },
      {
        heading: "AI agent and welcome menu",
        bullets: [
          "On the bot's card, in Channels, choose the agent under “AI agent”, or “No agent (humans only)”.",
          "With “Configure” under “Welcome menu”, customers pick an option when they first write and the agent or person you chose handles them.",
          "When a team member replies, the AI pauses in that conversation.",
        ],
      },
      {
        heading: "Reply from your personal account (Telegram Business)",
        paragraphs: [
          "With Telegram Premium, your bot can answer the chats of your personal Telegram account. Those chats reach the inbox as a separate channel called “Personal account”, and replies go out with your name.",
        ],
        steps: [
          "On the bot's card, open “Reply from your personal account (Telegram Business)”.",
          "In @BotFather, open your bot → Bot Settings → Business Mode and turn it on.",
          "In your Telegram, go to Settings → Telegram Business → Chatbots, add your bot, choose which chats it handles and turn on “Reply to messages”.",
          "Done: the “Personal account” channel shows up in Channels. If you connected the bot before this feature, first press “Update connection” on the bot's card.",
        ],
        bullets: [
          "The personal account counts as a second Telegram account: you need the monthly plan. On the free plan that channel isn't created.",
          "What you type on your phone also shows in the inbox and pauses the AI in that chat.",
          "The bot only sees new messages, not earlier chats.",
          "The channel starts with the bot's AI agent; you can change it on its card.",
        ],
      },
      {
        heading: "Disconnect and common problems",
        bullets: [
          "To disconnect, open the bot's card menu and press “Delete”. The bot stops sending messages to Whasalia and its “Personal account” channel is deleted too. Conversations are kept and marked “account disconnected”; if you connect the same bot again, they come back to it.",
          "The token is invalid: copy the whole token @BotFather gave you, with the numbers, the colon and the rest.",
          "You created a new token in @BotFather: on the bot's card press “Edit” and paste it in “New access token”. It must be the same bot; if it's another one, connect it as a new channel.",
          "Your personal account's chats don't arrive: check that Business Mode is on in @BotFather and press “Update connection” on the bot's card.",
          "The card says “The bot isn't allowed to reply”: in Telegram → Telegram Business → Chatbots, turn on “Reply to messages”.",
          "A customer doesn't get your messages: they may have blocked the bot.",
        ],
      },
    ],
  },
  "invitar-equipo-y-permisos": {
    title: "Invite your team and set permissions",
    summary: "Add your team with no per-user charge and decide what each person can see and do: role, sections, conversations and contact data.",
    sections: [
      {
        heading: "Roles",
        bullets: [
          "Owner: can do everything. Whoever creates the business becomes its owner, and there can be more than one. Only an owner invites admins, changes the role of admins and owners, and removes them from the business.",
          "Admin: sets up the business, connects channels, sees the whole dashboard and every conversation, manages Credits, Billing, Integrations and Backup, and invites and removes agents.",
          "Agent: answers chats and only sees the sections you give them.",
        ],
      },
      {
        heading: "Invite a person",
        steps: [
          "Go to Settings → Members and press “Invite”.",
          "Enter the person's email and choose the role: Agent or, if you're an owner, also Admin.",
          "If they're an Agent, tick under “What they can see” the sections they can open (or “Everything”) and decide whether they can see customers' phone and email.",
          "Send the invitation. They get an email with the link to join.",
        ],
        paragraphs: [
          "Until it's accepted, the invitation shows in “Pending invitations”, on the same tab, with its expiry date. Which conversations they see in the Inbox is chosen later, in “Permissions”, once the person has joined.",
        ],
      },
      {
        heading: "Change an agent's permissions",
        paragraphs: ["In Settings → Members, press “Permissions” next to the person. You can change:"],
        bullets: [
          "What they can see: the dashboard sections, grouped into Main, Business, Tools and Settings. “Everything” ticks every section to see, but no settings permission (WhatsApp templates, Tags, Custom fields, Groups, Business setup and MCP connector): those are given one by one. With one of them the agent can create and change that very thing; without it, they only use it. Their profile and Support are always available.",
          "Which conversations they see in the Inbox: All conversations, Only those assigned to them, or Those of their teams (and the ones assigned to them). It also applies to counters, search, notifications and the MCP connector.",
          "See customers' phone and email: on by default. When off, the person sees that data masked (for example +51 9•• ••• 678 and a•••@gmail.com) in the inbox, contacts, orders and Marian, and can't change it. They can still answer chats. It's enforced on the server.",
        ],
      },
      {
        heading: "Seeing isn't always changing",
        paragraphs: [
          "In AI agents, Automations and flows, Broadcasts, Channels, Catalog and Posts, an agent with the section sees everything, but creating or changing is for admins. The details are in the permissions table by role.",
        ],
      },
      {
        heading: "Change someone's role, deactivate or remove them",
        bullets: [
          "In Settings → Members, each person's selector changes their role. An admin only manages agents; an owner can make people owners, admins or agents.",
          "“Deactivate” cuts a person's access without removing them: they can no longer open this business (not even through the MCP connector), their open conversations become unassigned and their history is kept. In the list they show as “Disabled”; “Reactivate” lets them back in, with no new invitation.",
          "An admin can deactivate agents; only an owner can deactivate admins and owners. Nobody can deactivate themselves.",
          "When you remove someone from the business, the conversations assigned to them become unassigned, so none is left unattended.",
          "Anyone can leave with “Leave business”, except owners.",
          "A business always needs at least one owner: the last one can't be removed or have their role changed.",
        ],
      },
      {
        heading: "Good to know",
        bullets: [
          "Admins always see every conversation and customers' full data.",
          "Users are unlimited on every plan, including the free one.",
          "Marian and the MCP connector work with the same permissions as the person using them.",
        ],
      },
    ],
  },
  "grupos-de-atencion-y-asignacion-automatica": {
    title: "Inbox groups and auto-assignment",
    summary: "Group your team by area, such as Sales or Support, and share new conversations in turns among those who are available.",
    sections: [
      {
        heading: "Create an inbox group",
        steps: [
          "Go to Settings → Inbox groups.",
          "Press “New group”.",
          "Enter the name (for example, Sales), an optional description and choose its members.",
          "Save.",
        ],
        paragraphs: ["With groups you can transfer chats to a whole area and limit an agent to see only their groups' conversations."],
      },
      {
        heading: "Turn on auto-assignment",
        steps: [
          "In Settings → Inbox groups, find “Auto-assignment”.",
          "In Mode, choose “Round robin” or “Whoever has the fewest open conversations”.",
          "In “Group that receives conversations”, choose a group or “All members”.",
        ],
        paragraphs: [
          "A chat is assigned when a new conversation gets its first message and no AI agent handles it, or when the AI hands it over to a person. Whoever has gone longest without an assignment gets the next one.",
        ],
      },
      {
        heading: "Availability",
        paragraphs: [
          "Only available people receive automatic conversations. Everyone changes theirs from their user menu with the “Available” switch. In Settings → Inbox groups you see who is available.",
        ],
      },
      {
        heading: "Transfer to a group",
        paragraphs: [
          "In a conversation press “Transfer”, choose “Team” and the group. If you don't pick a person, it goes to the next available member of the group in turn; if nobody is available, it stays in the group unassigned.",
        ],
      },
      {
        heading: "Who can change it",
        paragraphs: ["Admins, and agents who were given the “Groups” permission. With it they also change, on the same tab, auto-close, close reasons, the satisfaction survey and the agent signature."],
      },
    ],
  },
  "atender-en-la-bandeja": {
    title: "Work in the shared inbox",
    summary: "How to answer, sort and close conversations in the Inbox: views, filters, priority, tags, notes, mentions, transfers, close reasons, snooze, files, search and bulk actions.",
    sections: [
      {
        heading: "Views and statuses",
        bullets: [
          "Views: All, Mine, Unassigned, Attention (chats waiting for a person), Snoozed and Resolved.",
          "When chats are waiting for a person, “Attention needed” shows under “Inbox” in the side menu, with how many there are. Pressing it opens the Attention view.",
          "Conversation statuses: Open, Pending and Resolved. If the customer writes in a resolved one, it reopens by itself.",
        ],
      },
      {
        heading: "Filter and sort",
        bullets: [
          "By channel: “All channels” or one connected account.",
          "By status: “Open and pending”, Open only or Pending only.",
          "By “Tags”. With “Include contact tags”, chats whose customer has that tag show up too.",
          "By “Priority”.",
          "Sort by “Most recent”, “Priority (urgent first)” or “Waiting for reply (oldest first)”.",
        ],
      },
      {
        heading: "Chat priority and tags",
        bullets: [
          "In the conversation header, “Change priority” sets Low, Normal, High or Urgent. Every chat starts at Normal.",
          "With the “Tags” button, below the header, you add or remove tags. Every tag you add to the chat also goes on the customer, and if you remove it from the chat, it's removed from the customer.",
          "To create a new tag from there, type its name in “Search or create a tag”. Only admins and people with the “Tags” permission can create them.",
        ],
      },
      {
        heading: "Reply and collaborate",
        bullets: [
          "Type in the reply box. Type / to insert a quick reply. Shift+Enter adds a line break.",
          "The paperclip attaches images, video, audio or PDF up to 16 MB.",
          "On a message you can “Reply” quoting it, “Copy” its text and, on WhatsApp and Instagram, “React” with an emoji.",
          "Switch to “Internal note” to leave a message only your team sees. Type @ to mention a teammate; they get a notification.",
          "If you use bookings, the “Send schedule” button in the reply box sends the customer the free times so they pick their booking by tapping options, without the AI and without credits.",
          "If the 24-hour window has expired, press “Send template” and choose an approved template.",
          "To pass the chat to another person or a group, press “Transfer” and, if you like, write a reason.",
        ],
      },
      {
        heading: "Resolve, snooze and mark as unread",
        steps: [
          "To close a case, press “Resolve”. If your business has close reasons, pick one in “Why is it resolved?” or use “Resolve without a reason”.",
          "To leave it for later, press “Snooze” and choose In 1 hour, In 3 hours, Tomorrow at 9:00, Monday at 9:00 or “Date and time”. It comes back at that time with a notice, or earlier if the customer writes.",
          "To remind yourself to check it, use “Mark as unread”.",
        ],
        paragraphs: ["Close reasons are created by an admin in Settings → Inbox groups → Close reasons, and Reports counts how many times each was used."],
      },
      {
        heading: "Files and search inside a conversation",
        paragraphs: [
          "The “Files” tab, next to “Chat”, gathers all the images, videos, audios and documents of the conversation, with who sent them. You can “Open” or “Download” each one.",
          "Press “Search this conversation” and type. Accents and capitals don't matter: “credito” finds “Crédito”. Enter goes to the previous (older) match and Shift+Enter to the next (newer) one. Esc closes the search.",
        ],
      },
      {
        heading: "When the WhatsApp number is no longer connected",
        paragraphs: [
          "If the chat belonged to a WhatsApp number you disconnected, a notice above the conversation shows “Continue from” and the connected number you choose. Pressing it opens the chat with the same customer on that number; if more than 24 hours have passed since their last message, the template list opens. The old chat stays as history.",
        ],
      },
      {
        heading: "Bulk actions",
        steps: [
          "In the inbox list, press “Select”.",
          "Tick the conversations, or use “Select all N”.",
          "Choose an action: Assign, Unassign, Transfer to team, Tag, Status, Resolve, Mark unread or Mark read.",
        ],
      },
      {
        heading: "The AI in the chat",
        bullets: [
          "If an AI agent handles the chat, press “Take over” to answer yourself: the AI pauses for 12 hours. “Hand back to AI” turns it back on.",
          "“Summarize”, in the header, and “Suggest reply”, in the reply box, help you understand and answer faster. On voice notes, images and PDFs you have “Transcribe” and “Read with AI”.",
        ],
      },
      {
        heading: "Notifications",
        paragraphs: [
          "The bell shows mentions, assignments, transfers, access requests, AI notices and more. From there you turn on sound and desktop alerts. “See all notifications” opens the full page, with filters by period, by type and “Unread only”.",
        ],
      },
    ],
  },
  "trabajar-en-equipo-sin-chocar": {
    title: "Work as a team without collisions: presence and access requests",
    summary: "Whasalia shows who is viewing or typing in each chat and asks permission before writing in one assigned to someone else, so the customer gets a single answer.",
    sections: [
      {
        heading: "Live presence",
        bullets: [
          "Above the conversation you see who has it open: “Ana is viewing”.",
          "When someone types, “Ana is typing…” appears.",
          "In an unassigned chat anyone can write; if two people type at once, Whasalia warns them so they can agree.",
        ],
      },
      {
        heading: "Write in a chat assigned to someone else",
        steps: [
          "Open the chat. You'll see that someone else is handling it and the “Ask for access to write” button.",
          "Press the button. The assignee gets the request and chooses “Allow” or “Decline”.",
          "If they let you in, you'll see “You can write” and can answer.",
        ],
      },
      {
        heading: "Rules",
        bullets: [
          "Admins and the owner can press “Enter without asking”. The assignee is told.",
          "If the assignee is marked unavailable, whoever asks for access gets in directly.",
          "Internal notes never need access: you can always leave one.",
          "If the chat is reassigned, all earlier access is closed.",
        ],
      },
      {
        heading: "Why it matters",
        paragraphs: [
          "It stops two people from answering the same thing, keeps a clear owner for each customer and lets the team collaborate through notes without interrupting whoever is answering.",
        ],
      },
    ],
  },
  "cierre-automatico-encuesta-y-firma": {
    title: "Auto-close, satisfaction survey and signature",
    summary: "Three inbox settings that admins, and agents with the “Groups” permission, turn on in Settings → Inbox groups: close inactive chats, send the CSAT survey and sign replies.",
    sections: [
      {
        heading: "Close inactive chats",
        steps: [
          "Go to Settings → Inbox groups → “Close inactive chats”.",
          "In “Close after”, choose 6, 12, 24, 48 or 72 hours, or 7 days with no reply. “Don't close by themselves” turns it off (it's off by default).",
        ],
        bullets: [
          "Only chats where the business wrote last and the customer didn't answer are closed. If the customer wrote last, they're never closed.",
          "Snoozed conversations aren't closed.",
          "They're resolved with the reason “No reply from the customer” and the history says it resolved by itself.",
          "If the customer writes again, the chat reopens.",
        ],
      },
      {
        heading: "Satisfaction survey (CSAT)",
        steps: [
          "Go to Settings → Inbox groups → Satisfaction survey.",
          "Turn on “Send the survey when resolving” (it's off by default).",
          "Optional: write your own question and press “Save question”.",
        ],
        bullets: [
          "When a conversation is resolved, the customer rates the service from 1 to 5 by tapping an option or typing the number.",
          "It's only sent if the customer wrote in the last 24 hours.",
          "It isn't sent if nobody on the team answered (only the AI) or if the close reason is spam.",
          "It's free: it uses no credits. Results appear in Reports and in the PDF.",
        ],
      },
      {
        heading: "Agent signature",
        steps: [
          "Go to Settings → Inbox groups → Agent signature.",
          "In “Sign replies”, choose Do not sign, With the first name (Ana:) or With the full name (Ana Pérez:).",
        ],
        bullets: [
          "The customer sees the name of the person answering in bold above the message.",
          "Each agent can send a message without the signature by pressing “Sign as…” in the reply box.",
          "AI messages and templates are not signed.",
        ],
      },
    ],
  },
  "configurar-agente-de-ia": {
    title: "Set up your AI agent",
    summary: "Create an AI agent that answers your customers with your business information, test it and assign it to your channels.",
    sections: [
      {
        heading: "Create the agent",
        steps: [
          "Go to AI agents and press “New agent”.",
          "Choose a starting point: Receptionist, Sales assistant, Real estate advisor, Support, Front desk (router) or Blank.",
          "In the Settings tab set the name, personality, tone, language, instructions, skills and welcome message.",
        ],
        bullets: [
          "Tone: Friendly, Professional, Formal, Playful, Empathetic or Concise.",
          "Language: “Automatic (customer's language)”, Spanish or English.",
          "“Enabled”: when off, the agent doesn't answer customers, but you can keep testing it.",
          "You don't pick the AI model: Whasalia uses the right one for each task (one for text replies and another for reading audio, images and PDFs) and, if one fails, switches to another.",
        ],
        paragraphs: [
          "Only admins can create or change agents; the rest of the team can view them. If you delete an agent your channels use, those channels are left without an agent and handled by people only.",
        ],
      },
      {
        heading: "Skills and options",
        bullets: [
          "Skills: FAQs, Appointments & bookings, Catalog, Orders, Hand over to a person and Receptionist (detects intent and transfers to the right agent).",
          "Business hours only: outside hours it sends the “After-hours message” and leaves the conversation for your team.",
          "Words that hand over to a person: if the customer writes one, the agent stops answering and notifies your team. They need the “Hand over to a person” skill.",
          "When handing over to a person, assign to…: a group, a person or automatic distribution. If nobody ends up assigned, all available people are notified and the chat shows under “Attention needed”.",
          "Register in the CRM: saves the details the customer gives, opens and moves their deal through the pipeline, adds tags and creates tasks.",
          "What this agent handles and Can transfer to: to work with several agents and pass each conversation to the right one.",
        ],
      },
      {
        heading: "Train",
        paragraphs: [
          "The agent already reads the business details, hours, services, professionals, catalog and FAQs by itself. The “Already read from the system” list shows the status of each one; if it says “This agent can't see it”, press “Turn on” to give it that skill. In the Training tab write only what's missing (policies, deliveries, payment methods), up to 5,000 characters, and press “Save training”. Fixed answers go in AI agents → FAQs.",
        ],
      },
      {
        heading: "Test and assign to a channel",
        steps: [
          "In the Test tab, write as if you were a customer and choose the channel. You'll see the answer as it would arrive on that channel, plus notes such as “The agent would hand the conversation to a team member.” or the “Booking details so far”. The test doesn't send messages, book or save anything.",
          "Go to Channels and, on the channel card, choose the agent under “AI agent”.",
        ],
        paragraphs: [
          "With a paid plan, testing the agent is free and unlimited. On the free plan, each test message uses credits.",
          "When a team member replies in a chat, the AI pauses in that conversation. In AI agents → AI logs you see every answer the agent gave.",
        ],
      },
      {
        heading: "AI rules per button",
        paragraphs: [
          "If you send WhatsApp templates with quick-reply buttons, in the template editor (Settings → Templates), under “What the AI does when each button is pressed”, you write what the agent should do when the customer presses each button. Meta doesn't review these rules, so you can change them even after the template is approved.",
        ],
      },
      {
        heading: "Credits",
        paragraphs: [
          "Each AI action uses credits. If they run out, the AI pauses and messages reach the inbox for your team. Answering by hand costs nothing.",
        ],
      },
    ],
  },
  "usar-marian": {
    title: "Use Marian, your assistant",
    summary: "Marian is the AI assistant for you and your team: she tells you how the business is doing and does tasks in Whasalia when you ask.",
    sections: [
      {
        heading: "What Marian is",
        paragraphs: [
          "Marian doesn't talk to your customers; that's what AI agents are for. Marian talks to you and your team inside the dashboard and works with the same permissions as whoever writes to her.",
        ],
      },
      {
        heading: "Open Marian",
        steps: [
          "Press the “Talk to Marian” button in the dashboard's top bar.",
          "Type your question or pick a suggestion.",
          "If she proposes a change, review it and press “Confirm” or “Cancel”.",
        ],
        paragraphs: [
          "The suggestions change with your role. Admins see, for example, “How much came in today?”, “Today’s orders” or “New leads today”; agents see “My pending conversations”, “My tasks for today” or “My bookings today”.",
        ],
      },
      {
        heading: "New conversation and history",
        bullets: [
          "Press “New conversation” to start fresh on another topic.",
          "Press “History” to see your “Past conversations” in that business, open one and continue it, or remove it with “Delete”.",
          "Only you see your history. Each conversation is kept 30 days after its last message and then deleted automatically.",
        ],
      },
      {
        heading: "Several changes at once",
        paragraphs: [
          "You can ask for several changes in one message, for example resolving five conversations. Marian asks once, “That's N changes. Shall I confirm them all?”, and after you confirm she tells you how many she applied. If any fails, she lists which ones. Up to 25 changes per confirmation.",
          "If more than 10 minutes go by without confirming, the change expires: ask her again and she'll prepare it again.",
        ],
      },
      {
        heading: "What you can ask",
        bullets: [
          "How is my day going?: orders, income, new customers and where they came from, conversations waiting and tasks, compared with yesterday.",
          "The day's report as a PDF, with the “Download the PDF report” button.",
          "Which conversations are still unanswered, your tasks or appointments for today.",
          "Create tags, pipelines, inbox groups, products, quick replies or FAQs, and create deals or tasks.",
        ],
        paragraphs: ["If something can't be done with Marian, she tells you where in the dashboard to do it."],
      },
      {
        heading: "Permissions and cost",
        bullets: [
          "Marian only sees what the person sees: if an agent isn't allowed to see phones and emails, Marian shows them masked too.",
          "Before changing anything, she always asks for confirmation.",
          "On the free plan, each question uses credits. With a paid plan, asking Marian is free and unlimited.",
        ],
      },
    ],
  },
  "embudos-negocios-y-tareas": {
    title: "Sales pipelines, deals and tasks",
    summary: "Follow each sales opportunity on a board by stage, see how much is at stake and schedule tasks so no follow-up is forgotten.",
    sections: [
      {
        heading: "Create and manage a pipeline",
        steps: [
          "Go to Pipelines and press “Add pipeline”.",
          "Name it. The default stages are created: New lead, Qualified, Proposal sent, Negotiation and Won.",
          "Use “Manage pipeline” to rename the pipeline and each stage, change each stage's color, add or delete stages and drag them to change the order.",
        ],
        bullets: [
          "Only admins create, change and delete pipelines and stages.",
          "If you delete a stage that has deals, move or delete them first.",
          "“Delete pipeline” also deletes all its deals and can't be undone.",
          "In real estate, “Create real estate pipeline” sets up a pipeline with the stages New lead, Qualified, Viewing scheduled, Viewed, Negotiation / Offer, Reservation and Closed won, with its own lost reasons.",
        ],
      },
      {
        heading: "Let the AI and your sales move deals",
        paragraphs: [
          "In “Manage pipeline”, tap ✨ on a stage. In “What “[stage name]” means for the AI” you describe when a customer moves to that stage; the AI agent reads it if “Register in the CRM” is on.",
          "In the same section, “Move here automatically when they” takes the customer's deal to that stage when they book an appointment, complete an appointment, place an order or pay an order. If the customer has no open deal in that pipeline, one is created. A deal is never moved backwards, and this doesn't apply to the real estate pipeline.",
        ],
      },
      {
        heading: "Create and move deals",
        steps: [
          "From a chat, in the contact panel, press “New” under Deals; or on the board press “Add deal”.",
          "Enter the title and choose the contact, the stage and the value. You can also set the currency, “Expected close”, “Owner” and notes.",
          "Drag the card between stages as it moves forward.",
          "At the end, press “Mark won” or “Mark lost”. If it was lost, pick the reason in “Why was it lost?”.",
        ],
        paragraphs: [
          "A won or lost deal can be opened again with “Reopen deal”. Above the board, “Show deals” filters between Open, Won, Lost or All.",
          "If you turn on “Register in the CRM” in your AI agent, the AI also opens and moves deals forward based on what the customer says.",
        ],
      },
      {
        heading: "Lost reasons",
        paragraphs: [
          "An admin edits the list in “Manage pipeline” → “Lost reasons”: add or remove reasons and press “Save reasons”. “Restore defaults” brings back Price, Chose a competitor, No response, Bad timing and Other. When “Other” is picked, the details must be written.",
        ],
      },
      {
        heading: "Pipeline metrics",
        bullets: [
          "Total deals: every deal in the pipeline except lost ones.",
          "Pipeline value: the sum of their values, without lost ones.",
          "Avg deal size: the pipeline value divided by the number of deals.",
          "Weighted value: each open deal's value times its stage probability, from about 10% at the first stage up to 90%; won deals count 100%.",
          "Won this month and Lost this month: since the first day of the month.",
        ],
      },
      {
        heading: "Tasks",
        steps: [
          "Go to Tasks and type in “New task…”, or in a chat press “Create task”.",
          "Set the due date (with “Quick dates”: In 1 hour, Today, Tomorrow or In a week), priority, assignee and, if you like, contact and deal.",
          "Check your tasks in Pending, Overdue, Today, Upcoming and Completed.",
          "When completing one, write the outcome and, if needed, use “Schedule a follow-up”.",
        ],
        bullets: [
          "Admins can switch between “My tasks” and “Everyone” in “Show tasks for”.",
          "When you open a task you can “Cancel task”, “Reopen” a completed one or “Delete task”.",
          "You get a notice when a task is about to be due or is overdue.",
        ],
      },
    ],
  },
  "contactos-importar-editar-y-unir": {
    title: "Contacts: add, import, edit, merge and delete",
    summary: "How to manage your customer list in Contacts: create one by hand, import a CSV, check their record, merge duplicates and delete.",
    sections: [
      {
        heading: "The contact list",
        paragraphs: [
          "In Contacts you see all your customers in a table with Name, Phone, Email, Company, Tags and the date it was created. Search by name, phone or email. Contacts are also created by themselves when someone writes to you on a channel.",
          "Admins always see Contacts; an agent sees it if they have the Contacts section in their permissions.",
        ],
      },
      {
        heading: "Add a contact",
        steps: [
          "Press “Add contact”.",
          "Enter the phone with the country code, for example +51 for Peru. It's the only required field.",
          "If you like, add name, email, company and tags, and press “Create”.",
        ],
      },
      {
        heading: "Import from a CSV file",
        steps: [
          "Prepare a comma-separated CSV with a “phone” (or “telefono”) column. Name, email and company columns are optional; headers can be in English or Spanish.",
          "In Contacts press “Import” and upload the file.",
          "Check the preview and press “Import N contacts”.",
          "When it finishes you see how many were imported and how many had an error.",
        ],
        paragraphs: ["Importing creates new contacts: it doesn't update the ones that already exist. If a customer was already there, you can merge both contacts afterwards."],
      },
      {
        heading: "The contact record",
        paragraphs: [
          "Tap a contact in the list to open their record. “Copy phone” copies their number. The record has five tabs:",
        ],
        bullets: [
          "Details: name, phone, email and company. Change what you need and press “Save changes”.",
          "Tags: tap a tag to add it or remove it.",
          "Notes: notes about the customer that the whole team sees. They're the same notes as in the chat's contact panel.",
          "Custom fields: your business's own data, such as birthday or district.",
          "Deals: the customer's sales opportunities.",
        ],
      },
      {
        heading: "Merge two contacts of the same customer",
        steps: [
          "On the row of the contact that stays, open the actions menu and choose “Merge with another contact”.",
          "Search the other contact by name, phone, email or username.",
          "For each field, tap the value you want to keep: the one from “This contact (stays)” or from “The other one (deleted)”.",
          "Press “Merge contacts”.",
        ],
        paragraphs: [
          "The other contact's conversations, tags, accounts, notes, deals, orders, bookings and tasks move to the one that stays. Each conversation stays separate by account. Admins and agents with the Contacts section can merge contacts.",
        ],
      },
      {
        heading: "Edit and delete",
        bullets: [
          "“Edit”, in the row's actions menu, changes the details and tags.",
          "“Delete” removes the contact. It asks you to confirm and can't be undone.",
          "The Contacts list has no export button. To get a copy of your contacts, an admin downloads a backup in Settings → Backup, included in the monthly plan.",
        ],
      },
    ],
  },
  "el-panel-del-contacto-en-el-chat": {
    title: "The contact panel in the chat",
    summary: "What you see and can do in the right-hand panel of each conversation: customer details, tags, notes, deals, tasks, bookings and orders.",
    sections: [
      {
        heading: "At the top of the panel",
        paragraphs: [
          "When you open a conversation in the Inbox, on the right you see the customer's name and company, who handles the chat (“Handled by”), its group and the “Transfer” button. Below there are two tabs: Contact and CRM.",
        ],
      },
      {
        heading: "Contact tab",
        bullets: [
          "Details: Name, Phone, Email and Company. Press “Edit”, change what you need and press “Save”.",
          "“Customer origin”: “Came from” shows the ad, post or campaign link they arrived through, or “Organic” if they wrote directly. Below, “Every arrival”.",
          "“Channels”: the customer's accounts on each channel, for example their WhatsApp and their Instagram if you already merged their contacts.",
          "“Tags”: the customer's tags and the open conversation's. Use “+ Add tag” to add another or the x to remove one.",
          "“Notes”: notes about the customer that stay on their record and the whole team sees. They're different from internal notes, which stay inside the conversation.",
        ],
      },
      {
        heading: "CRM tab",
        bullets: [
          "“Deals”: the customer's open opportunities. “New” creates one; you can also change its stage or mark it won or lost.",
          "“Tasks”: the to-dos with this customer. “New” creates a task linked to the contact and the conversation, and “See all my tasks” takes you to Tasks.",
          "Bookings: if you use bookings, you see the customer's upcoming appointments, create one with “New” and open earlier ones with “View history”.",
          "“Custom fields”: fill in your business's own data and press “Save fields”.",
          "“Orders”: if you use orders, you see the open cart and the latest orders with their status and payment status.",
          "In real estate, “Lead profile”: what the customer is looking for, their score out of 100 and the “Matches” with your listings, which you can send with “Send to chat”.",
        ],
      },
      {
        heading: "Chat tags and customer tags",
        paragraphs: [
          "In the conversation header, the “Tags” button tags the chat. Every tag you add there also goes on the customer, and if you remove it from the chat, it's removed from the customer. That way the tag shows up in Contacts and can be used to choose who gets a broadcast.",
          "Anyone on the team can add existing tags. To create a new one from the chat, type its name in “Search or create a tag”; only admins and people with the “Tags” permission can create them.",
        ],
      },
    ],
  },
  "llamadas-de-whatsapp": {
    title: "WhatsApp calls: answer from the inbox",
    summary: "Turn on calls on your WhatsApp number so your customers can call you and your team answers from the browser.",
    sections: [
      {
        heading: "Requirements",
        bullets: [
          "A WhatsApp number connected to the API alone. Meta doesn't allow calls in coexistence (with the WhatsApp Business app).",
          "The number must have a messaging limit of 2,000 unique recipients a day or more. If it's on a lower tier, the card tells you.",
          "Being an admin to turn them on.",
          "To answer: a computer with a microphone and browser permission to use it.",
        ],
      },
      {
        heading: "Turn on calls",
        steps: [
          "Go to Channels and find your WhatsApp number's card.",
          "In the “WhatsApp calls” box, press “Turn on calls”.",
          "If you only want calls during your hours, tick “Only during business hours”. Outside those hours WhatsApp invites the customer to send a message.",
        ],
        paragraphs: ["From then on your customers see the call button in your WhatsApp chat. “Turn off” removes it."],
      },
      {
        heading: "Answer a call",
        bullets: [
          "The call rings on any page of the dashboard for the people who see that conversation in their inbox.",
          "Press “Answer” or “Decline”. If someone else answered first, you'll see “Someone else on the team already answered.”",
          "During the call you can “Mute”, open the conversation and “Hang up”. If you leave the dashboard, the call drops.",
          "If the browser asks for microphone permission, accept it; without it you can't answer.",
        ],
      },
      {
        heading: "After the call",
        paragraphs: [
          "The conversation history shows each call: who answered and how long it lasted, or whether it was missed or declined. In Reports, the “WhatsApp calls” section shows calls received, answered and missed, and time on calls.",
        ],
      },
    ],
  },
  notificaciones: {
    title: "Notifications: bell, sound and desktop alerts",
    summary: "What Whasalia notifies you about, how to check your notifications and how to turn on sound and desktop alerts.",
    sections: [
      {
        heading: "The bell",
        paragraphs: [
          "The bell, in the dashboard header, shows how many unread notifications you have. Open it to see the latest; tap one to go to the chat or page it's about. “Mark all as read” clears the counter, and “See all notifications” opens the full page.",
        ],
      },
      {
        heading: "What it tells you",
        bullets: [
          "Mentions: someone mentioned you with @ in an internal note.",
          "Assignments and Transfers: a conversation was assigned or passed to you.",
          "AI asks for a person: an AI agent handed a chat to the team.",
          "Access requests: someone wants to write in a chat assigned to you.",
          "Orders: an order arrived from your online store, if you see the Orders section.",
          "Billing and credits: notices about your plan and credits, for admins only.",
          "Reports: your PDF report is ready to download.",
          "System: among others, “Task due soon” and “Task overdue” for your tasks.",
        ],
      },
      {
        heading: "Sound and desktop alerts",
        steps: [
          "Open the bell.",
          "Use “Sound on” / “Sound off” to switch the sound.",
          "Press “Turn on desktop alerts” and accept the browser permission.",
        ],
        paragraphs: [
          "Mentions, assignments, transfers, AI requests for a person and access requests make a sound and show on the desktop. The desktop alert appears when Whasalia isn't the tab in front of you. Both settings are saved in each browser. If it says “Desktop alerts blocked by the browser”, allow them in your browser's site settings.",
        ],
      },
      {
        heading: "The notifications page",
        paragraphs: [
          "It shows all your notifications in the business. Filter by period (Today, Last 7 days, Last 30 days, All or Pick dates), by type and with “Unread only”.",
        ],
      },
    ],
  },
  "catalogo-pedidos-y-reservas": {
    title: "Catalog, orders and bookings",
    summary: "A map of what you can use to sell and book in Whasalia, and which article explains each part.",
    sections: [
      {
        heading: "Turn on the modules",
        paragraphs: [
          "In Settings → Business setup → Industry & modules turn on what you use: Products, Orders, Services, Appointments & bookings, Professionals and schedule. Choosing your business type turns on the recommended ones, and section names adapt to your industry (see “Business types: what changes with your industry”).",
        ],
      },
      {
        heading: "Sell products",
        bullets: [
          "Products: photos, prices, variants, categories, attributes and Excel import. See “Add and organize your products”.",
          "AI agents with the Catalog skill look up products and share prices and photos; with the Orders skill they take orders in the chat.",
          "Orders: statuses, payment checks and customer updates. See “Manage orders: statuses, payments and customer updates”.",
          "Fulfillment options and payment methods for chat orders. See “Fulfillment and payment methods”.",
          "Online store: shipping, charges, stock and services in the store. See “Publish your online store”.",
          "PDF catalog, WhatsApp catalog (paid plan) and waitlist, each with its own article.",
        ],
      },
      {
        heading: "Book appointments",
        bullets: [
          "Bookings: list and calendar, booking by hand, statuses and customer messages. See “Book and manage appointments”.",
          "Professionals and services: hours, time off, prices and durations. See “Professionals, hours and services”.",
          "With the Appointments & bookings skill, the AI agent checks, books and reschedules. With “Send schedule”, the customer picks a day and time by tapping options in the chat, with no AI and no credits used.",
          "Google Calendar (one general calendar or one per professional) and Calendly. See “Connect Google Calendar and Calendly”.",
          "Reminders at the time you choose (30 minutes to 48 hours before), with “I confirm” and “Change date”. See “Automatic appointment reminders”.",
        ],
      },
    ],
  },
  "difusiones-con-plantillas": {
    title: "Broadcasts with WhatsApp templates",
    summary: "Create templates approved by Meta and send them to many contacts at once, choosing the audience by tags, fields, origin or a CSV file.",
    sections: [
      {
        heading: "Why templates are used",
        paragraphs: [
          "WhatsApp only allows free-form messages up to 24 hours after the customer's last message. To write outside that window, or to many people at once, you need a template approved by Meta. Meta charges for each template at its official rates and by the customer's country; Whasalia adds no markup.",
        ],
      },
      {
        heading: "Create a template",
        steps: [
          "Go to Settings → Templates and press “New template”, or start from a suggested one.",
          "Choose the category: Marketing, Utility or Authentication.",
          "Write the message, add variables with an example for each and, if you like, a header, a footer and buttons.",
          "Check the preview and send it to Meta.",
          "Wait for it to go from “In review” to “Approved”. If Meta rejects it, fix it and send it again.",
        ],
      },
      {
        heading: "Send a broadcast",
        steps: [
          "Go to Broadcasts and press “New broadcast”.",
          "Template: choose an approved one.",
          "Audience: All contacts, Filter by tags (you can exclude contacts with other tags), Custom field (is, is not or contains a value), By origin or Upload CSV. You'll see the estimated recipients.",
          "Personalize: map each variable to a contact field, a custom field or a static value. If the template has a file in the header or a button with a variable link, here you choose the file and the end of the link.",
          "Send: name it, review the summary and press “Send broadcast”, or “Save as draft”. Before it goes out you confirm with “Confirm & send”.",
        ],
        paragraphs: [
          "Creating and sending broadcasts is for admins.",
        ],
      },
      {
        heading: "Send to a list (CSV)",
        bullets: [
          "Upload a CSV file with a phone column (phone, mobile or whatsapp) and, if you like, name and other columns, which you can then use as variables. “Download example” gives you a model.",
          "You can also paste the numbers, one per line or with comma-separated columns.",
          "Numbers without a country code are taken as Peruvian (+51). Duplicates are removed and rows with errors are shown separately.",
          "Numbers that aren't in your contacts are added as contacts, so their replies reach the inbox.",
          "Only send to people who agreed to get your messages on WhatsApp.",
        ],
      },
      {
        heading: "By origin",
        paragraphs: [
          "The “By origin” audience picks those who arrived from an ad, a post, a campaign link or organically. In “Count” you decide whether only the “First arrival” counts or “Any arrival”.",
        ],
      },
      {
        heading: "Tracking",
        paragraphs: [
          "In the broadcast detail you see the totals of recipients, sent, delivered, read, replied and failed, and the “Funnel”. Below is each recipient's status: Sent, Delivered, Read, Replied or Failed, with a status filter. Replies arrive in the inbox as normal conversations.",
        ],
      },
      {
        heading: "Free plan limit and credits",
        bullets: [
          "On the free plan there's a limit of broadcast sends per monthly cycle. Each contact that gets a broadcast counts as one send and failed ones don't count.",
          "The cycle starts each month on the date you created your account. In Broadcasts you see how many sends you've used and when the count resets.",
          "With the monthly plan sends have no limit.",
          "Broadcasts don't use Whasalia credits. What Meta charges for templates is separate.",
        ],
      },
    ],
  },
  "automatizaciones-flujos-y-seguimientos": {
    title: "Automations, flows and follow-ups",
    summary: "Have Whasalia reply, tag, assign and follow up without anyone stepping in, and build button menus for all your channels.",
    sections: [
      {
        heading: "Automations",
        paragraphs: [
          "Go to Automations. You can start from a template (welcome, out of office, lead qualifier, follow-ups) or from scratch. They work on WhatsApp, Instagram, Messenger, Telegram and the web chat.",
        ],
        bullets: [
          "Triggers: New Message Received, First Message from Contact, Keyword Match, New Contact Created, Conversation Assigned, Tag Added, Time-Based, Customer didn't reply and Arrives from an ad or link.",
          "“Time-Based” runs on the days and at the time you choose, every week or only once, for each contact with the tag you choose.",
          "Steps: Send Message, Send Template, Add or Remove Tag, Assign Conversation, Update Contact Field, Create Deal, Wait, Condition (If/Else), Send Webhook, Close Conversation and AI follow-up.",
        ],
      },
      {
        heading: "Automatic follow-ups",
        steps: [
          "Create an automation with the “Customer didn't reply” trigger.",
          "Choose the time in minutes, hours or days, or “Last call before the window closes (23 h)”.",
          "Choose the channels and whether it applies to chats handled by the AI, a person or all.",
          "Add the step: a message, a template (required on WhatsApp after 24 hours) or “AI follow-up”.",
        ],
        paragraphs: [
          "If the customer writes first, the follow-up is cancelled.",
        ],
      },
      {
        heading: "Flows",
        steps: [
          "Go to Automations → Flows and press “New flow”.",
          "Start from a template (welcome menu, FAQs, lead capture) or from scratch.",
          "Choose how it starts: a keyword, the customer's first message or manual only.",
          "Build the steps with buttons and branches, and save.",
        ],
        paragraphs: [
          "Flows are in Beta and work on all your channels; where buttons aren't a good fit, you can show the options as numbered text.",
          "In Runs you see the 50 most recent ones with a log of each step.",
        ],
      },
      {
        heading: "Comment replies",
        paragraphs: [
          "In Automations → Comments create rules to answer Instagram and Facebook comments (all of them or those with a keyword). Whasalia replies to the comment and sends a private message to whoever commented; the conversation continues in the inbox. You can write several public replies and one is picked at random, and each person gets a reply once per post.",
        ],
      },
      {
        heading: "What it costs",
        bullets: [
          "Automation messages are free.",
          "Flows are free, however many customers go through them and however many steps they have.",
          "Answering comments with a fixed text is free; with AI, each answered comment uses credits.",
          "Steps with AI use AI credits.",
        ],
      },
    ],
  },
  "reportes-y-metricas": {
    title: "Reports and team metrics",
    summary: "Measure how your team serves customers and what sales your channels bring: response times, SLA, per-agent performance, AI, calls, close reasons, satisfaction and customer origin.",
    sections: [
      {
        heading: "Period and filters",
        bullets: [
          "Period: Today, 7 days, 30 days, This month or Custom. With Custom you pick “From” and “To” (up to 366 days) and press “Apply”. Dates use your business's time zone.",
          "Filters: “Channel” and, in business-wide reports, “Agent” and “Team”.",
        ],
      },
      {
        heading: "Report sections",
        bullets: [
          "Service: new conversations, first response and first human response (median and P90), share answered within your target, resolution time, sessions answered by the AI or by people, unanswered sessions and the “Waiting for a reply now” list. If you get WhatsApp calls, you also see calls received, answered and missed, and the time on calls.",
          "Volume: messages per day, by channel and “By channel purpose”, the “Busiest hour” and the “Busy hours” map.",
          "Team: replies from people vs the AI, “Who handled each conversation” (AI only, AI then people, People only or No reply) and “Performance by agent”.",
          "AI: AI messages, “Handover rate to people”, the “By AI agent” breakdown, credits used and automatic messages. Greetings, menus and product photos don't use credits.",
          "Sales: orders, sales, “Conversion to order”, bookings, and orders and bookings by status.",
          "Admins only: Customer origin, Campaign links and WhatsApp (Meta), with an estimate of the messages Meta charges for.",
        ],
        paragraphs: ["Agents see “My performance”, with their own numbers. Reports also shows the period's close reasons and customer satisfaction (CSAT)."],
      },
      {
        heading: "How it's calculated",
        paragraphs: [
          "Press “How are these metrics calculated?” to see each definition. Times are measured per service session: a session starts with the customer's first message when no session is open, that is, after 24 hours of silence since the last reply or after the conversation is resolved. Internal notes and system messages don't count as a reply.",
        ],
      },
      {
        heading: "Report settings",
        steps: [
          "In Reports, press “Settings”. Only admins see it.",
          "Enter the “First-response target (minutes)”. It starts at 15.",
          "Optional: enter the “Exchange rate” of your currency per 1 USD, to convert the estimated WhatsApp costs. If you leave it empty, the default value is used.",
          "Save. The share within the target is worked out with the new value.",
        ],
      },
      {
        heading: "Campaign links and QR",
        steps: [
          "Go to Reports → Campaign links and press “New link”.",
          "Choose the channel (WhatsApp, Instagram or Messenger) and name it after the campaign.",
          "Share the link or download its “QR code”.",
          "See how many clicks, chats, customers and sales each one brings, and check Reports → Customer origin.",
        ],
      },
      {
        heading: "Download and export",
        bullets: [
          "“Download PDF”: free for everyone. It's prepared in the background and you're notified when it's ready. You can have up to 3 being prepared at once, and each PDF can be downloaded for 7 days.",
          "“Export CSV” for tables (open them with “Show data table”): included in the monthly plan.",
          "Full backup in Settings → Backup: included in the monthly plan.",
        ],
      },
    ],
  },
  "planes-creditos-y-facturacion": {
    title: "Plans, credits and billing",
    summary: "What the free and monthly plans include, how credits and extra credits work, and how to pay by card in Peruvian soles.",
    sections: [
      {
        heading: "Free plan",
        bullets: [
          "Free forever: the whole CRM, shared inbox, unlimited users, reports, automations and flows.",
          "1 connected account per service: 1 WhatsApp, 1 Instagram, 1 Facebook page, and so on for each channel.",
          "Free AI credits, renewed every month.",
          "PDF reports included. Testing your AI agents uses credits, broadcasts have a monthly sending limit and the PDF catalog carries the Whasalia mark.",
          "CSV exports, backups and the WhatsApp catalog are for the paid plan.",
        ],
      },
      {
        heading: "Monthly plan",
        bullets: [
          "Paid in soles by card, through Culqi. The current price, including IGV, is on the Pricing page.",
          "Includes a bundle of credits each month (the current amount is on the Pricing page) and unlimited accounts of each service.",
          "Marian and agent testing without spending credits, unlimited broadcasts, a PDF catalog with no watermark, the WhatsApp catalog, CSV exports and backups.",
          "The plan's credits expire at each renewal: they don't carry over from one month to the next.",
          "No per-user charge. You can cancel at any time: it stays active until the end of the paid month and then you go back to 1 account per service.",
        ],
      },
      {
        heading: "What uses credits",
        paragraphs: ["Only automatic work. Replies from people never cost anything. The full list, with what you used this month, is in Settings → Credits."],
        bullets: [
          "AI actions: replies, AI follow-ups, summaries, suggested replies and data saved to the CRM.",
          "Answering comments with a fixed text is free; with AI, each answered comment uses credits.",
          "Audio read by the AI: per minute or part of one. Images: per image. PDFs: per page.",
          "Comments answered with AI (with a fixed text they are free).",
          "Flows, automations and appointment reminders: free.",
          "On the free plan, each question to Marian: 1 credit.",
        ],
      },
      {
        heading: "Extra credits and limit",
        paragraphs: [
          "On the monthly plan, if the month's credits run out, the AI keeps going with extra credits. You're only charged for what you use, proportionally, on the next month's invoice, up to the “Monthly extra usage limit” you choose. When the limit is reached, automatic actions stop until you raise it or the next month starts. Messages keep arriving in the inbox for your team.",
        ],
      },
      {
        heading: "Subscribe",
        steps: [
          "Press “Subscribe” in the top bar (shown to admins of free accounts on desktop) or go to Settings → Billing.",
          "The first time, fill in your billing details: DNI or RUC, address and phone.",
          "Enter your card in Culqi's secure window and pay. The plan is active right away and you get your receipt by email.",
        ],
        paragraphs: [
          "The plan and the credits belong to each business: if you run several, each one has its own.",
        ],
      },
      {
        heading: "Where you see your plan and credits",
        paragraphs: ["They're two Settings tabs, for admins only:"],
        bullets: [
          "Settings → Credits: your “Available credits”, “What each action costs” in credits and your credits' “Activity”.",
          "Settings → Billing: the “Invoices” for each monthly charge, with their receipt.",
          "On either tab, the “Your plan and billing” link opens your plan's details: status, available credits, next billing date, estimated next charge and card. There you also change the card with “Change card”, adjust the “Monthly extra usage limit”, edit your “Billing details” or cancel with “Cancel plan”.",
        ],
      },
      {
        heading: "WhatsApp and Meta",
        paragraphs: [
          "Meta separately charges for WhatsApp template messages at its official rates, directly to your WhatsApp Business account. Whasalia adds no markup.",
        ],
      },
    ],
  },
  "api-webhooks-y-conector-mcp": {
    title: "API, webhooks and MCP connector",
    summary: "Connect Whasalia with your systems through the REST API and webhooks, and with Claude, ChatGPT or other assistants through the MCP connector.",
    sections: [
      {
        heading: "API keys",
        steps: [
          "Go to Settings → Integrations, press “New integration” and turn on API keys.",
          "Press “New key” and type a name.",
          "Under “Permissions”, tick only what the integration needs.",
          "Under “Expiration”, choose “Never expires” or 30, 90 or 365 days.",
          "Copy the key: it's shown only once (“Copy your key now”).",
        ],
        paragraphs: [
          "Only admins create and revoke keys. Each key belongs to your business and goes in the Authorization header (Bearer) of every request; “How to use it” has an example to test it. The list shows each key's status (“Active”, “Revoked” or “Expired”) and its last use. “Revoke” cuts access at once and can't be undone.",
        ],
      },
      {
        heading: "Key permissions",
        bullets: [
          "“Read everything”: can read everything.",
          "“Read and write everything”: can read and change everything, and send messages.",
          "“Contacts and tags”, “Catalog”, “Orders”, “Bookings / appointments” and “CRM: deals, tasks, team”: read and change only that resource.",
          "“Conversations and messages (read)”: read conversations and their messages.",
          "“Send messages”: reply in conversations.",
          "“MCP connector”: use the key with the MCP connector. It isn't included in “Read and write everything”.",
        ],
      },
      {
        heading: "What you can do with the API",
        bullets: [
          "Contacts and tags: list, create, edit and merge contacts, and add or remove tags.",
          "Conversations: list them, read their messages (without internal notes) and send text, files or WhatsApp templates.",
          "Bookings, catalog and orders: list, create and edit.",
          "CRM: pipelines with their stages, team members, deals and tasks.",
          "Each key can make up to 120 requests per minute.",
          "The full reference, with examples and errors, is on the API documentation page (whasalia.com/api-docs).",
        ],
      },
      {
        heading: "Messages and credits",
        bullets: [
          "Each message sent through the API uses 1 credit. Reading and creating data is free, and a failed send isn't charged.",
          "If the business has no credits, the message isn't sent and the API returns an error.",
          "On WhatsApp, outside the 24-hour window only approved templates can be sent.",
        ],
      },
      {
        heading: "Webhooks",
        steps: [
          "In Settings → Integrations, turn on Webhooks and press “Add endpoint”.",
          "Type the URL: it must be https, and private or internal addresses are rejected. Add a description if you want.",
          "Under “Events”, choose the ones you want or “All events (including future ones)”.",
          "Keep the “Signing secret”: it isn't shown again.",
        ],
        paragraphs: [
          "Each notice is a POST with JSON signed with HMAC-SHA256 in the X-Whasalia-Signature header. To verify it, compute the HMAC-SHA256 of the received body, unchanged, with the secret, and reject signatures older than 5 minutes. You can have up to 20 endpoints.",
        ],
      },
      {
        heading: "Events you can receive",
        bullets: [
          "Messages: “Message received” and “Message sent”.",
          "Conversations: “Conversation created”, “Conversation assigned” and “Conversation resolved”.",
          "Contacts: “Contact created” and “Contact updated”.",
          "Orders: “Order created”, “Order status changed” and “Order paid”.",
          "Bookings: “Booking created” and “Booking status changed”.",
          "CRM and real estate: “Lead qualified (real estate)” and “Deal moved to another stage”.",
        ],
      },
      {
        heading: "Tests, deliveries and failures",
        bullets: [
          "“Send test” sends a “Test (ping)” event and shows your server's response.",
          "Under “Deliveries” you see the last 50 deliveries of each URL, with their status, response and attempts. “Resend” sends one again; the endpoint must be enabled.",
          "If your URL fails, it's retried after 1 min, 5 min, 30 min, 2 h, 6 h and 24 h.",
          "After 20 failures in a row, the endpoint is disabled on its own and admins get the “Webhook disabled after failures” notification. Once you fix it, press “Enable”.",
          "“Rotate secret” creates a new secret and the old one stops working at once: update your receiver.",
          "Automations can also send a webhook as a step.",
        ],
      },
      {
        heading: "n8n, Make or Zapier",
        paragraphs: [
          "They connect with an API key to read and write data, and with webhooks to learn right away what happens in Whasalia.",
        ],
      },
      {
        heading: "MCP connector (Claude, ChatGPT and others)",
        paragraphs: [
          "To use Whasalia from your AI assistant, go to Settings → MCP connector, copy the connector address and add it in your app. The assistant works with your same permissions and each message it sends to a customer uses 1 credit. Owners and admins can always use it; an agent, if an admin gives them the “MCP connector” permission. The full guide is in the MCP connector article.",
        ],
      },
    ],
  },
  "que-puede-hacer-cada-rol": {
    title: "What each role can do: permissions table",
    summary: "What the owner, admins and agents can do in Whasalia, and what changes when you give an agent a section or a settings permission.",
    sections: [
      {
        heading: "The three roles",
        bullets: [
          "Owner: can do everything. They're the only ones who invite admins, change the role of admins and owners, and remove them from the business. There can be more than one.",
          "Admin: sees the whole dashboard, every conversation and customers' full data. Sets up the business, connects channels, manages Credits, Billing, Integrations and Backup, and invites and removes agents.",
          "Agent: answers chats and only sees the sections ticked for them, with the conversations and contact data they're allowed to see.",
        ],
      },
      {
        heading: "The sections an agent can see",
        paragraphs: ["In Settings → Members → Permissions, “What they can see” groups the sections like this:"],
        bullets: [
          "Main: Dashboard, Inbox, Contacts, Pipelines and Tasks.",
          "Business, depending on your modules: Bookings (also opens the professionals), Catalog (also the services) and Orders and store (also the online store and the waitlist).",
          "Tools: AI agents (with FAQs and the AI log), Automations and flows (with comments and reminders), Posts, Broadcasts, Channels and Reports.",
          "Settings: the settings permissions, explained below.",
        ],
      },
      {
        heading: "What “Everything” means",
        paragraphs: [
          "“Everything” ticks every section to see, including any added in the future, but no settings permission. Their profile and Support are always available.",
          "If an agent opens a page they don't have, Whasalia takes them to their first open section. The block is also enforced on the server, not only in the menu.",
        ],
      },
      {
        heading: "Seeing is not changing",
        paragraphs: ["In these sections the agent sees everything, but changes are for admins. You'll see notices like “Only admins can create or change agents.”:"],
        bullets: [
          "AI agents and FAQs.",
          "Automations, flows, comment replies and reminders.",
          "Broadcasts.",
          "Channels: connecting, editing, pausing or deleting a channel, its welcome menu and its calls.",
          "Catalog, services, professionals and the store settings.",
          "Posts.",
          "Pipelines: creating or changing pipelines, stages and loss reasons. Deals can be created and moved by any agent with the section.",
          "Reports: the agent sees “My performance”; business-wide reports and their settings are for admins.",
          "Inbox: “Simulate customer”, the tool to test how your business replies, only shows to owners and admins.",
        ],
      },
      {
        heading: "What an agent with the section can do",
        bullets: [
          "Contacts: create, edit, import from CSV, merge and delete.",
          "Deals and tasks.",
          "Orders: create, change the status and mark as paid.",
          "Bookings: create and edit.",
          "Create their own quick replies, which are personal.",
          "Use templates, tags and shared quick replies.",
        ],
      },
      {
        heading: "Settings permissions",
        paragraphs: [
          "In the “Settings” group of “What they can see” you can give an agent, one by one: WhatsApp templates, Tags, Custom fields, Groups, Business setup and MCP connector (Claude, ChatGPT…). With each one they can create and change that very thing, like an admin; without it, they only use it.",
          "With “Tags” they create, rename and delete tags, also from a chat; adding a tag that already exists is open to everyone. With “Groups” they also manage auto-assignment, the agent signature, auto-close, close reasons and the satisfaction survey. With “Business setup” they change the business profile, modules and hours and, if you have them, the payment methods and lead routing.",
          "Credits, Billing, Integrations, Backup and Members are always admin-only.",
        ],
      },
      {
        heading: "Who manages the team",
        bullets: [
          "Inviting agents and changing their permissions: owners and admins.",
          "Inviting admins, changing the role of an admin or owner and removing them: only an owner.",
          "Deactivating and reactivating: owners and admins for agents; only an owner for admins and owners.",
          "Sharing quick replies with the whole team: admins only.",
        ],
      },
      {
        heading: "Marian and the MCP connector",
        paragraphs: [
          "Marian and the MCP connector work with the same permissions as the person using them: they don't open sections that person doesn't have, they respect the conversations they can see, and they show contact data masked if it's masked for them.",
        ],
      },
    ],
  },
  "tu-perfil-contrasena-y-sesiones": {
    title: "Your profile, password, sessions and language",
    summary: "Change your photo, name, email and password, sign out of all your devices, and choose the language, the theme and whether you're available.",
    sections: [
      {
        heading: "Your profile",
        paragraphs: ["Go to Settings → Profile, or press “Profile” in your photo's menu. There you change:"],
        bullets: [
          "Your photo: “Upload photo” or “Change photo”, as PNG, JPG, WebP or GIF up to 2 MB. “Remove” deletes it.",
          "“Display name”: how your team sees you. Your photo and name appear in the header, the side menu and anywhere your teammates see you.",
          "“Email”: if you change it, check both your current and your new inbox. Both must confirm before the change applies.",
          "Under “Account details” you see your role, when you joined and your user ID.",
        ],
      },
      {
        heading: "Change your password",
        steps: [
          "In Settings → Profile, go to “Password”.",
          "Enter your “Current password”, the “New password” (at least 8 characters) and “Confirm new password”.",
          "Press “Update password”. You stay signed in on this device.",
        ],
      },
      {
        heading: "If you forgot your password",
        steps: [
          "On the sign-in screen, press “Forgot password?”.",
          "Enter your email and press the button to send the code.",
          "Type the 6-digit code you get by email and create your new password.",
        ],
        paragraphs: ["If the sign-in screen shows “Continue with Google” or “Continue with Facebook”, you can also sign in with that account."],
      },
      {
        heading: "Sign out of all your devices",
        paragraphs: [
          "In Settings → Profile → “Active sessions”, press “Sign out of all devices” and confirm. You're signed out on every device where you signed in, including this one, and you'll have to sign in again. Use it if you lost a laptop or shared your password.",
        ],
      },
      {
        heading: "My Google Calendar",
        paragraphs: [
          "If your business uses the Professionals and schedule module with one Google Calendar per professional, Settings → Profile shows “My Google Calendar”. If your user is linked to a professional, you connect your calendar there: your bookings arrive as events and your busy times aren't offered to customers. If you're not linked, ask an admin to link you.",
        ],
      },
      {
        heading: "Language, theme and availability",
        bullets: [
          "Language: choose Spanish or English in the top bar or in your photo's menu.",
          "Theme: switch between light and dark mode from the top bar.",
          "“Available”: it's in your photo's menu. On, you get conversations through auto-assignment; off, you don't get automatic conversations.",
        ],
      },
    ],
  },
  "configuracion-del-negocio": {
    title: "Set up your business details, hours and modules",
    summary: "Fill in your business details, choose its modules, what things are called and your hours, so your team and your AI agents work with real information.",
    sections: [
      {
        heading: "Where it is",
        paragraphs: [
          "Go to Settings → Business setup. Admins see it, and so do agents with the “Business setup” permission. It has the Profile, Industry & modules and Hours tabs. Orders & payments shows up if you use the Orders module, and Lead routing for real estate businesses.",
          "Your AI agents use this information to answer, so it's worth keeping it complete and up to date.",
        ],
      },
      {
        heading: "Profile",
        bullets: [
          "“Business name” and “Specialty”, for example Classic barbershop or Dental care.",
          "“Description (used by the AI)”: what your business does, what sets it apart, its key policies and payment methods. Be clear and specific: your AI agents read this text.",
          "“Contact & location”: phone, email, website, “Google Maps link”, address, city, state or province, postal code and country.",
          "“Region”: the currency of your prices, the “Time zone” and the business's main language. The time zone (America/Lima in Peru) is used for your hours and bookings, in Reports, on the Dashboard and in the “Time of day” condition of automations.",
        ],
      },
      {
        heading: "Industry & modules",
        bullets: [
          "“Business type”: sets the names your team sees, the available modules and how the AI behaves.",
          "“Modules”: Appointments & bookings, Professionals and schedule, Services, Products, Orders and Symptom triage. Choosing the business type turns on the recommended ones (marked “Recommended”), and you can turn on any other, for example if your restaurant also takes appointments.",
          "Capacity per time slot: for bookings not assigned to a team member, you choose how many are accepted at the same time, for example the tables available.",
          "“Custom names”: what your business calls the team, services, bookings and customers, in singular and plural. If you leave one empty, the suggested name is used.",
        ],
      },
      {
        heading: "Hours",
        bullets: [
          "“Opening hours”: mark each day as open or closed, with its opening and closing time, and add a “Break” if you need one. It uses the business's time zone.",
          "“Special dates”: holidays, closures or different hours on a specific date. Choose the date, “Closed all day” or other hours, and an optional reason.",
          "“Booking length and start times”, with the bookings module: the “Booking length (no service)” and how often “Bookings start”: every 15, 30 or 60 minutes. If the booking is for a service, that service's length is used. “How does it work?” shows examples. Changes apply to new bookings.",
        ],
      },
      {
        heading: "Orders & payments",
        paragraphs: [
          "With the Orders module, this tab sets the “Enabled fulfillment options”, the “Delivery fee”, the “Minimum order”, whether to “Message the customer when the status changes” on their order, and your “Payment methods”.",
        ],
      },
      {
        heading: "The “Set up your business” wizard",
        paragraphs: [
          "In a new business, admins see the “Set up your business” wizard, which asks for the essentials step by step: Your business, Contact, Hours, What you sell, Questions, Your agent and Done. Each step explains how your AI agent uses it.",
          "If you press “I'll set it up later”, you can pick it up again from the Dashboard, in the “Get your account running” list, with “Continue setup”. Everything you save there can be changed later in Business setup.",
        ],
      },
    ],
  },
  "etiquetas-y-campos-personalizados": {
    title: "Tags and custom fields",
    summary: "Sort your customers with colored tags, which the AI can also add, and keep your own data on each contact with custom fields.",
    sections: [
      {
        heading: "Create a tag",
        steps: [
          "Go to Settings → Tags and press “New tag”.",
          "Enter the “Name” and pick a “Color”.",
          "Optional: under “When the AI adds it”, describe when the AI agent should add it, for example “the customer asks about braces”.",
          "Save the tag.",
        ],
      },
      {
        heading: "When the AI adds it",
        paragraphs: [
          "If you tell the AI when to use each tag, the agent adds it on its own. If you leave “When the AI adds it” empty, it only adds it when the name makes it very clear. Each tag the AI adds uses credits.",
        ],
      },
      {
        heading: "Where tags are used",
        bullets: [
          "In the inbox, to filter conversations by “Tags”.",
          "In broadcasts, to send to contacts with certain tags or to exclude them.",
          "If you delete a tag, it's removed from every contact. It can't be undone.",
        ],
      },
      {
        heading: "Create a custom field",
        steps: [
          "Go to Settings → Custom fields and press “Add field”.",
          "Enter the “Field name”, for example Birthday or District.",
          "Choose the “Type”: Text, Number, Date, List of options or Yes / No. For a list, enter the “Options”, one per line.",
          "Press “Save”.",
        ],
        paragraphs: [
          "Fields show up in the chat's CRM tab and on the contact's profile, where your team fills them in. If you delete a field, its value is erased from every contact.",
        ],
      },
      {
        heading: "Who can create them",
        paragraphs: [
          "In Settings, tags and fields are created and changed by admins and by agents with the “Tags” or “Custom fields” permission. The rest of the team uses them: they tag chats and fill in contacts' fields.",
        ],
      },
    ],
  },
  "respuestas-rapidas": {
    title: "Quick replies with shortcuts, variables and files",
    summary: "Save the messages you write most with a shortcut, insert them by typing / in the chat and share them with your team.",
    sections: [
      {
        heading: "Create a quick reply",
        steps: [
          "Go to Settings → Quick replies and press “New reply”.",
          "Enter the “Shortcut”: lowercase letters, numbers, - and _, for example hours.",
          "Enter a “Title” and the “Message”.",
          "Optional: under “Attachments”, add up to 5 files.",
          "Press “Save”.",
        ],
        paragraphs: ["If you don't have any yet, you can start from the /saludo, /horario and /pago examples with “Use this example”."],
      },
      {
        heading: "Variables",
        paragraphs: [
          "In the message you can use {nombre}, {negocio}, {agente} and {fecha}. When you insert the reply they're replaced with the customer's name, your business's name, your name and today's date. If the customer has no name, the variable is dropped: “Hola {nombre}, …” becomes “Hola, …”.",
        ],
      },
      {
        heading: "Use them in the chat",
        paragraphs: [
          "In the inbox, type / in the message box and pick the reply, or keep typing its shortcut. The text stays in the box so you can review it before sending. If the channel doesn't support files, only the text is inserted.",
        ],
      },
      {
        heading: "Personal and shared",
        bullets: [
          "Each member creates their own replies, which only they see: they say “Personal”.",
          "Admins can tick “Share with the whole team” so everyone can use it: it says “Shared”. Replies an admin creates come shared.",
          "A shared reply can only be changed or deleted by admins; a personal one, by whoever created it.",
        ],
      },
      {
        heading: "Quick replies and templates",
        paragraphs: [
          "Quick replies don't need Meta's approval. On WhatsApp, outside the 24-hour window you need an approved template.",
        ],
      },
    ],
  },
  "respaldo-de-datos": {
    title: "Download a backup of your data",
    summary: "Download a ZIP file with your conversations, contacts, products, automations and templates as CSV, to keep a copy outside Whasalia.",
    sections: [
      {
        heading: "Before you start",
        bullets: [
          "Only admins see Settings → Backup.",
          "Downloading backups is part of the monthly plan. On the free plan you'll see a notice to subscribe.",
        ],
      },
      {
        heading: "Steps",
        steps: [
          "Go to Settings → Backup.",
          "Under “What to include”, tick what you want: Conversations, Contacts, Products, Automations or WhatsApp templates.",
          "Optional: choose a range with “From” and “To”. If you leave the dates empty, you download the whole history. Dates use your business's time zone.",
          "If you include conversations, decide whether to “Include the team's internal notes”.",
          "Press “Download backup”.",
        ],
      },
      {
        heading: "What you get",
        bullets: [
          "A ZIP file with CSV files that open in Excel or Google Sheets.",
          "In conversations, files (photos, audio, documents) are included as links. Opening them requires being signed in to Whasalia.",
          "If you download several backups in a short time, you'll have to wait a while before the next one.",
        ],
      },
    ],
  },
  "varios-negocios": {
    title: "Run several businesses with one account",
    summary: "Use a single account for several businesses, each with its own channels, contacts, team, settings, plan and credits.",
    sections: [
      {
        heading: "Switch business",
        paragraphs: [
          "Press your business's name at the top of the side menu. You'll see the list of businesses you belong to: pick one and the dashboard switches to it.",
        ],
      },
      {
        heading: "Create another business",
        steps: [
          "Press your business's name at the top of the side menu and choose “Create business”.",
          "Enter the “Business name” and choose the “Business type” and “Country”.",
          "Press “Create”. Whasalia takes you to the new business and you become its owner.",
        ],
      },
      {
        heading: "What each business has",
        bullets: [
          "Its own channels, contacts, conversations and team.",
          "Its own settings: details, hours, modules, AI agents and automations.",
          "Its own plan and its own credits.",
          "Your role can differ in each one: for example, owner in one and agent in another.",
        ],
      },
      {
        heading: "Join someone else's business",
        paragraphs: [
          "If someone invites you to their business, accept the invitation from the link in the email. That business is added to your list and you can move between them without signing out.",
        ],
      },
    ],
  },
  "soporte-y-visita-guiada": {
    title: "Get help: tickets, chat and guided tour",
    summary: "Create a ticket for the Whasalia team, follow their replies in Support, chat live or replay the dashboard's guided tour.",
    sections: [
      {
        heading: "Create a ticket",
        steps: [
          "Press the “Help and support” icon in the top bar and choose “Create ticket”.",
          "Enter the “Subject” and choose the “Category” (Technical issue, Payments and credits, WhatsApp and channels, AI agents, Account and users or Other) and the “Priority” (Low, Normal or High).",
          "Under “Description”, explain what's happening, what you expected and the steps to reproduce it. If it helps, use “Attach files”.",
          "Press “Send ticket”. We'll reply there and by email.",
        ],
      },
      {
        heading: "Follow your tickets",
        paragraphs: [
          "“Help and support” → “My tickets” opens the Support page, with your tickets and the conversation with the support team. There you reply, create another one with “New ticket” or close it with “Close ticket”. Each ticket has a status:",
        ],
        bullets: [
          "Open: the support team has received it.",
          "In progress: the team is working on it.",
          "Waiting for you: the team needs something from you.",
          "Closed: if you reply, it reopens.",
        ],
      },
      {
        heading: "Live chat",
        paragraphs: [
          "“Live chat”, in the same menu, opens a chat with the Whasalia team. If it isn't available at that moment, create a ticket.",
        ],
      },
      {
        heading: "Guided tour",
        paragraphs: [
          "The guided tour shows you in a minute where everything is in the dashboard. To replay it whenever you like, press the compass icon (“Guided tour”) in the top bar.",
        ],
      },
      {
        heading: "Assisted setup",
        paragraphs: [
          "If you'd rather have help, choose “Assisted setup” in “Help and support”, if it shows: WhatsApp opens with a message for the Whasalia team. We set up your account with you on a Google Meet video call: we connect your WhatsApp, Instagram and Messenger, load your hours, services and FAQs, and leave your AI agent and first flows working.",
          "It's a one-time payment, separate from the plan. Owners and admins are offered it once, after finishing the guided tour; if there's a current price, it shows in that offer.",
        ],
      },
    ],
  },
  // AI, continued
  "asistente-de-ia-en-la-bandeja": {
    title: "Summary, suggested reply, transcription and image reading",
    summary: "The AI tools inside each inbox chat: summarize the conversation, suggest or improve a reply, transcribe voice notes and read images and PDFs.",
    sections: [
      {
        heading: "Summarize a conversation",
        steps: [
          "Open the chat and press “Summarize” in the header.",
          "Press “Generate summary”. You'll see “Key points”, “Customer intent”, “Pending items” and “Suggested next step”.",
          "Use “Copy summary” to paste it wherever you want, or “Regenerate” if the chat moved on.",
        ],
        paragraphs: [
          "The summary is built from the chat's messages; internal notes are not used. It stays saved in the conversation with the date and who generated it, so your teammates see it without generating it again.",
        ],
      },
      {
        heading: "Suggest or improve a reply",
        bullets: [
          "With the reply box empty, press “Suggest reply”: the AI writes a draft based on the conversation, the business information and the personality of the chat's AI agent.",
          "If you already wrote something, the button says “Improve my draft with AI” and rewrites your text.",
          "The suggestion stays in the box and is never sent on its own: review it, edit it and send it yourself.",
        ],
      },
      {
        heading: "Voice notes, images and PDFs",
        bullets: [
          "On a voice note, press “Transcribe” and then “Show transcript” or “Hide transcript”.",
          "On an image or a PDF, press “Read with AI” to see its content as text. Files up to 20 MB.",
          "“Generate again” repeats the transcription or the reading.",
          "The summary and the suggested reply also take existing transcripts and readings into account.",
        ],
      },
      {
        heading: "Automatic settings",
        paragraphs: [
          "Inside “Summarize”, in any chat, press “AI assistant settings”. Only admins can change them:",
        ],
        bullets: [
          "“Transcribe incoming voice notes automatically”: on by default. Every incoming voice note becomes text, for your team and so the AI agent can answer it.",
          "“Read images for the AI agent”: off by default. When on, an AI agent handling the chat gets a short description of the customer's images.",
        ],
      },
      {
        heading: "Credits",
        paragraphs: [
          "Each summary, suggestion, transcription and reading uses credits, automatic ones included. Viewing a result that already exists doesn't use them again. An admin sees what each one costs in Settings → Credits, under “What each action costs”.",
        ],
      },
    ],
  },
  "la-ia-y-tu-equipo-en-un-chat": {
    title: "When the AI answers and how to take over",
    summary: "Which AI agent handles each chat, when it pauses, how to take over the conversation and how to hand it back to the AI.",
    sections: [
      {
        heading: "Who answers a new message",
        steps: [
          "If the customer is inside a flow, or their message starts one, the flow answers.",
          "If the conversation already has its own agent (from a menu option, a transfer, a flow or because someone chose it), that agent answers.",
          "If not, and the channel has a welcome menu, the customer first picks an option.",
          "If not, the channel's AI agent answers. If the channel has no agent, the chat stays with your team.",
        ],
        paragraphs: [
          "In the chat header, hovering over “Take over” shows “Handled by:” with the agent's name. In the contact panel, under “AI agent”, you can pick another agent for that chat or keep the channel's.",
        ],
      },
      {
        heading: "Take over the conversation",
        steps: [
          "Press “Take over” in the chat header.",
          "The AI pauses for 12 hours in that chat and you answer.",
          "When you're done, press “Hand back to AI” so it answers again right away. If you don't, it comes back by itself after the 12 hours.",
        ],
      },
      {
        heading: "When it pauses by itself",
        bullets: [
          "When someone on the team replies from the inbox.",
          "With coexistence, when you reply from the WhatsApp Business app on your phone.",
          "When the agent hands the conversation to a person: because the customer wrote one of the “Words that hand over to a person”, asked for it, or your instructions say so.",
        ],
        paragraphs: [
          "While the AI is paused, neither the welcome menu nor the agent answers in that chat. In every case the pause lasts 12 hours, and the contact panel shows “AI paused until…” with the time.",
        ],
      },
      {
        heading: "When the AI asks for a person",
        paragraphs: [
          "The chat goes to whoever you chose in the agent's “When handing over to a person, assign to…”, and that person gets a notification. If nobody ends up assigned, all available people are notified and the chat shows under “Attention needed”, below “Inbox” in the side menu.",
        ],
      },
      {
        heading: "If credits run out",
        paragraphs: [
          "AI agents stop answering and messages reach the inbox for your team. Answering by hand doesn't use credits.",
        ],
      },
    ],
  },
  "preguntas-frecuentes-para-la-ia": {
    title: "FAQs: exact answers for your agents",
    summary: "Write the answer to what you get asked most once, and your AI agents will use it as written.",
    sections: [
      {
        heading: "Create an FAQ",
        steps: [
          "Go to AI agents → FAQs and press “New FAQ”.",
          "Write the “Question” and the “Answer”, exactly as you want the AI to give it.",
          "If you like, add “Keywords” to find it quickly with the search box.",
          "Under “Available to” choose which agents can use it. With no selection, every agent can.",
        ],
        paragraphs: [
          "Only admins create, change and delete FAQs; the rest of the team can view them. You can also ask Marian to create one.",
        ],
      },
      {
        heading: "How the agent uses them",
        bullets: [
          "Only an agent with the “FAQs” skill uses them. If it doesn't have it, its Training tab shows “This agent can't see it” next to FAQs, with a “Turn on” button.",
          "Each agent uses the ones with no agents chosen and the ones that include its name.",
          "If you change an answer, the agent uses the new one from its next reply.",
        ],
      },
      {
        heading: "FAQs or training",
        paragraphs: [
          "Use FAQs for fixed answers to specific questions, such as warranties, returns or payment methods. Use the agent's training for general context that doesn't fit an exact question. In the FAQ list you can filter by agent to see which ones each agent uses.",
        ],
      },
    ],
  },
  "recepcionista-y-transferencias": {
    title: "Several agents: receptionist and agent transfers",
    summary: "Split sales, support or bookings into different agents and let the AI pass each conversation to the right one.",
    sections: [
      {
        heading: "Describe what each agent handles",
        steps: [
          "Create one agent per topic, for example one for sales and one for support.",
          "In each one's Settings tab, fill in “What this agent handles”, for example “Product questions, prices, stock and buying advice”.",
        ],
        paragraphs: [
          "That text is what the receptionist and transfers read to decide who gets the conversation. If an agent doesn't have it, you'll see “No description: add one so transfers can find it”.",
        ],
      },
      {
        heading: "Create a receptionist",
        steps: [
          "In AI agents press “New agent” and choose “Front desk (router)”, or turn on the “Receptionist” skill in an agent you already have.",
          "Under “Can transfer to” tick the agents it can pass the conversation to. If you tick none, it can transfer to every active agent that isn't a receptionist.",
          "In Channels, assign it as the channel's “AI agent”.",
        ],
      },
      {
        heading: "Transfers between any agents",
        paragraphs: [
          "Any agent, not only the receptionist, can transfer if you tick agents in its “Can transfer to”. If the customer asks about something another agent handles, it passes the conversation and that agent answers right away. From then on the new agent keeps handling the chat, and the conversation shows a “Transferred” line with both names.",
          "An agent with no agents ticked and without the “Receptionist” skill doesn't transfer.",
        ],
      },
      {
        heading: "Test it",
        paragraphs: [
          "In the receptionist's Test tab, write as a customer. If it would transfer the conversation, you'll see “The agent would hand the conversation to” with the agent's name. In AI agents → AI logs, real transfers show with the intent “Transfer to agent”.",
        ],
      },
      {
        heading: "Other ways to reach an agent",
        bullets: [
          "With the channel's welcome menu, the customer picks an option and that option's agent takes over.",
          "In a flow, the “AI agent” step ends the flow and that agent takes the conversation.",
          "Your team can change a chat's agent under “AI agent” in the contact panel.",
        ],
      },
    ],
  },
  "menu-de-bienvenida": {
    title: "Set up a channel's welcome menu",
    summary: "Ask customers what they're looking for when they first write and send them to the right AI agent or person.",
    sections: [
      {
        heading: "Turn on the menu",
        steps: [
          "Go to Channels and, on the channel card, press “Configure” under “Welcome menu”.",
          "Turn on “Show a welcome menu” and write the “Question”, for example “What are you looking for?”.",
          "Press “Add option” and write the “Option text”. You can add up to 10 and reorder them with “Move up” and “Move down”.",
          "Under “Handled by” choose an AI agent or “Human team”. If you choose the team, under “Assign to” you can pick a person or leave “Unassigned (whole team)”.",
          "Check the “Preview” and save.",
        ],
        paragraphs: [
          "Only admins set up the menu; the rest of the team can see it with “View”.",
        ],
      },
      {
        heading: "How the customer sees it",
        bullets: [
          "On WhatsApp, up to 3 options are sent as buttons (20 characters max each). From 4 to 10 they're sent as a list (24 characters max), and the “List button text” is what opens it.",
          "Each option's “Description (optional)” only shows when the menu goes as a list.",
          "On Instagram, Messenger and the web chat it adapts to quick replies or a numbered menu.",
          "The customer can tap an option or type its number or its name.",
        ],
      },
      {
        heading: "What happens next",
        bullets: [
          "If they pick an option with an AI agent, that agent answers right away and keeps handling the chat.",
          "If they pick “Human team”, they get a message saying they'll be put through to a person and the chat goes to your team. If nobody ends up assigned, it shows under “Attention needed”.",
          "If they don't pick any option, the menu is sent again up to two more times; after that the channel's agent answers, if it has one.",
        ],
        paragraphs: [
          "The menu is only sent in new conversations and takes priority over the channel's agent.",
        ],
      },
    ],
  },
  "registro-de-ia": {
    title: "Review what the AI answered (AI logs)",
    summary: "See every answer your AI agents gave, what they understood and how confident they were, to improve their training.",
    sections: [
      {
        heading: "Open the logs",
        paragraphs: [
          "Go to AI agents → AI logs. Each row shows the date, the customer, the agent, the channel, the detected intent and the confidence as a percentage, along with what the customer said and what the AI answered. “Open conversation” takes you to the full chat.",
        ],
      },
      {
        heading: "Filter",
        bullets: [
          "“Agent”: the answers of a single agent.",
          "“Intent”: Greeting, FAQ, Business info, Service info, Pricing, Availability, Booking, Cancellation, Catalog, Order, Handed over, Transfer to agent, Emergency, After hours, Farewell or Other.",
          "“From” and “To”: a date range. “Reset filters” clears them.",
        ],
      },
      {
        heading: "Use it to improve the agent",
        bullets: [
          "If an answer has low confidence or is wrong, add what was missing in the agent's Training tab or create an FAQ.",
          "If you see many “Handed over”, review its “Words that hand over to a person” and its instructions.",
          "If you see “Transfer to agent” going to the wrong agent, improve each agent's “What this agent handles”.",
          "Then test the changes in the Test tab.",
        ],
      },
    ],
  },
  // Sales, bookings and industries
  "productos-del-catalogo": {
    title: "Add and organize your products",
    summary: "Add your products with photos, prices, variants and stock, sort them into categories and import them from Excel, so the AI and your store can use them.",
    sections: [
      {
        heading: "Where it is",
        paragraphs: [
          "With the Products module on, open Products in the menu. The section is named after your business, for example Menu or Properties. Only admins can create and edit; the rest of the team sees it read-only.",
        ],
      },
      {
        heading: "Create a product",
        steps: [
          "Press the button to add a new one.",
          "Under “Basics”, write the name, description and category.",
          "Under “Price and stock”, set the price or tick “Price on request (no public price)”. A higher “Compare-at price” shows struck through. Turn on “Track stock” to keep count of stock.",
          "Under “Photos”, upload up to 10 JPG, PNG, WebP or GIF images up to 8 MB. The first photo is the cover and the one the AI sends.",
          "Fill in the “Attributes” for your industry and, under “Visibility”, leave “Active” on so the AI and your customers see it. “Featured” makes the AI offer it first.",
          "Press “Save”.",
        ],
      },
      {
        heading: "Variants",
        paragraphs: [
          "If you sell sizes, colors or portions, turn on “Has variants” and add each one with its name and options. Each variant can have its own SKU, price and stock; if you leave its price empty, it uses the product's.",
        ],
      },
      {
        heading: "Categories and attributes",
        bullets: [
          "With “Categories” you create, rename, reorder or delete categories. If you delete one, its products are left without a category, not deleted.",
          "“Product attributes” (brand, material, allergens…) are set in Settings → Business setup → Industry & modules. If you mark one as “Filterable”, customers and the AI can filter by it.",
        ],
      },
      {
        heading: "Import from Excel or CSV",
        steps: [
          "Press “Import”. If you like, first use “Download template”, which has the columns for your business type and an example row.",
          "Upload a CSV, XLSX or XLS file with up to 2,000 rows and 10 MB. The first row must have the column names.",
          "Say which field each column maps to. “Name” is required.",
          "Review the rows: rows with an existing SKU update that product, the rest are created, and new categories are created automatically. Rows with errors aren't imported.",
          "Press “Import” and check the result.",
        ],
      },
      {
        heading: "Working with many products",
        bullets: [
          "Search by name, SKU or attribute, and filter by category, status, featured or in stock.",
          "Switch between list view and grid view.",
          "Select several to activate, deactivate, change their category or delete them. Deleting a product also deletes its variants and photos.",
        ],
      },
    ],
  },
  "catalogo-en-pdf": {
    title: "Your PDF catalog",
    summary: "Build a PDF catalog with your design or upload your own, so your team can download it and the AI sends it when a customer asks.",
    sections: [
      {
        heading: "Where it is",
        paragraphs: [
          "Go to Online store → Catalog. There you see “PDF catalog”, with the “PDF design” button to build it and “Download PDF” to get it with the saved design. It updates by itself when you change products, prices or the design.",
        ],
      },
      {
        heading: "Build the design",
        bullets: [
          "“Design”: the style (Classic, Showcase or Boutique), “Products per page”, the main color, the logo and the background.",
          "“Products”: all active ones, by category or picked one by one; “In stock only” and “Group by category”. With “Customize products” you pick the main photo, extra photos, a text and your own fields for each one.",
          "“What shows”: turn photo, price, previous price, SKU, stock, description, category, variants, attributes and tags on or off.",
          "“Texts”: cover, header, footer, page numbers and a text at the start and at the end.",
          "“Payments”: your active payment methods from Orders & payments, or your own text, with or without QR codes.",
        ],
        paragraphs: [
          "The preview updates by itself. Press “Save design” when you're done.",
        ],
      },
      {
        heading: "Use your own PDF",
        paragraphs: [
          "If you already have a catalog, made in Canva for example, choose “My own PDF” under “File and agent” and upload it (up to 20 MB). It becomes your catalog; the design is saved but not used while your PDF is chosen.",
        ],
      },
      {
        heading: "Have the AI send it",
        paragraphs: [
          "Under “File and agent” turn on “Send the PDF when a customer asks for the catalog”. If your online store isn't published, the AI agent sends the PDF in the chat. If it's published, it shares the store link, where the PDF can also be downloaded.",
        ],
      },
      {
        heading: "Free plan and paid plan",
        paragraphs: [
          "On the free plan, the PDF carries “Generated by Whasalia.com” at the bottom. On the paid plan it comes without that mark.",
        ],
      },
    ],
  },
  "gestionar-pedidos": {
    title: "Manage orders: statuses, payments and customer updates",
    summary: "Review orders that come from the chat, the store or your team, move their status forward, verify payments and keep the customer posted.",
    sections: [
      {
        heading: "Where they come from",
        paragraphs: [
          "With the Orders module on, open Orders in the menu. The counter shows new orders. Each order shows its source: AI assistant, Chat buttons, Entered by the team, Web chat, Online store, WhatsApp catalog or Connected store (WooCommerce, VTEX, PrestaShop).",
        ],
      },
      {
        heading: "View and filter",
        bullets: [
          "Tabs split the statuses: All, New, Confirmed, Preparing, Ready, On the way, Delivered and Cancelled.",
          "Switch between the “List” and “Board” views.",
          "Filter by payment (for example, “To verify”), search by number, customer or phone, or pick a date range.",
          "Turn on the sound to hear an alert when a new order arrives.",
        ],
      },
      {
        heading: "Move the status forward",
        steps: [
          "Open the order to see the customer, fulfillment, products, total, payment and “History”.",
          "Press “Confirm” and then move it forward: Preparing, Ready, On the way and Delivered. For services, use “Mark as done”.",
          "Leave “Notify the customer” ticked if you want them to get a message about the change. It only works if the order has a conversation.",
          "To call it off, use “Cancel order”. The reason is optional and is sent to the customer.",
        ],
      },
      {
        heading: "Verify the payment",
        bullets: [
          "Payment can be Payment pending, Awaiting proof, To verify, Paid or Refunded.",
          "If the payment method asks for proof and the customer sends the screenshot in the chat, it's saved on the order and the payment moves to “To verify”.",
          "Check the “Payment proof” in the details and press “Mark as paid”. Payments are verified by hand: Whasalia doesn't collect them for you.",
        ],
      },
      {
        heading: "Enter an order",
        paragraphs: [
          "For an order taken by phone or in person, press “New order”, search for the customer by name or phone, add the products (and their variant) with the quantity and, for delivery, the address. Prices come from the catalog; products with price on request or in another currency can't be added.",
        ],
      },
    ],
  },
  "entregas-y-metodos-de-pago": {
    title: "Fulfillment and payment methods",
    summary: "Choose how you fulfill chat orders, the delivery fee, the minimum order and the payment methods your customer sees.",
    sections: [
      {
        heading: "Where it is",
        paragraphs: [
          "Go to Settings → Business setup → Orders & payments. The tab shows when the Orders module is on. These settings apply to orders placed in the chat; online store shipping is set separately, in Online store → Shipping.",
        ],
      },
      {
        heading: "Fulfillment",
        bullets: [
          "“Enabled fulfillment options”: Pickup, Delivery and Dine-in. Enable at least one.",
          "“Delivery fee”: what's added to delivery orders.",
          "“Minimum order”: the minimum amount to order. 0 means no minimum.",
          "“Message the customer when the status changes”: a message is sent in the conversation when the order is confirmed, prepared, dispatched or delivered. You can turn it off per order.",
        ],
      },
      {
        heading: "Payment methods",
        steps: [
          "Press “Add payment method”.",
          "Write the name the customer will see, for example Yape, Plin or your bank's name.",
          "Choose the type: QR code (wallet), Bank transfer, Cash, Card on delivery or Other.",
          "Write the instructions (account holder, number, CCI) and, for a QR, upload its image. Everything you write is shown to the customer.",
          "Turn on “Ask for proof” if you want the customer to send a screenshot of the payment.",
        ],
        paragraphs: [
          "Methods are shown to the customer after they place an order, and you can turn them on or off or reorder them. Payments go straight to your account and your team verifies them by hand in Orders.",
        ],
      },
    ],
  },
  "tienda-online": {
    title: "Publish your online store",
    summary: "Turn your catalog into a web store where the customer fills a cart, picks shipping and payment, and follows their order.",
    sections: [
      {
        heading: "What you need",
        paragraphs: [
          "Online store shows in the menu when the Products and Orders modules are on. Only admins can change it. To publish it you need:",
        ],
        bullets: [
          "Orders turned on.",
          "An active shipping profile or store pickup.",
          "An active payment method, in Settings → Business setup → Orders & payments.",
          "At least one active product with a price or a service shown in the store.",
        ],
      },
      {
        heading: "General",
        bullets: [
          "“Look”: the store tagline, cover image, main color and store WhatsApp (if you leave it empty, the business phone is used).",
          "“Your store address”: the name that goes in the link. If you change it, your previous links keep working and lead to the new one.",
          "“Store pickup”, with the pickup address, and a “Checkout note”.",
          "“Stock and waitlist”: hide stock, show the amount or only “Almost gone!” when few units are left, and the “Notify me when available” button on sold-out products. Each product can have its own rule.",
          "“Services”: whether you offer “Pay at the business” when booking services.",
        ],
        paragraphs: [
          "Press “Publish store”. Until you publish it, only your team can see it as a preview.",
        ],
      },
      {
        heading: "Shipping and charges",
        bullets: [
          "Under Shipping create “Shipping profiles”: Free, Flat price per order, By weight (ranges in kg, using each product's weight) or Shipping paid at destination. Each can have a delivery time and “Free shipping from”.",
          "“Extra charges”: fixed amounts, such as packaging, added to shipped orders. They can be required or optional, and aren't charged when the customer picks up in store.",
        ],
      },
      {
        heading: "Services in the store",
        paragraphs: [
          "In each service, in its “Online store” block, you choose “Show in the store” and what happens when it's bought: “The customer books their appointment” (they pick a day and time from your free slots) or “Arranged later” (the date is agreed in the chat). You can also change there whether it allows “Pay at the business”.",
        ],
      },
      {
        heading: "The customer's order",
        paragraphs: [
          "Store orders arrive in Orders. When they finish buying, the customer lands on their order page, with its own link, where they see the status, the payment and how to pay, with the instructions and QR of the method they chose. If the method asks for proof, they get a button to send it to you on WhatsApp.",
        ],
      },
    ],
  },
  "catalogo-de-whatsapp": {
    title: "Show your products in the WhatsApp catalog",
    summary: "Connect your catalog to WhatsApp so customers see your products and send you their cart without leaving the chat.",
    sections: [
      {
        heading: "What it is",
        paragraphs: [
          "With the catalog connected, your WhatsApp shows the shop icon in the chat, the cart and product cards. Whasalia is the source of truth: whatever you edit directly in Meta Commerce Manager is replaced on the next sync.",
          "The product feed is an export of your catalog and is included in the paid plan. You need a WhatsApp number connected in Channels.",
        ],
      },
      {
        heading: "Connect it (once)",
        steps: [
          "Go to Online store → WhatsApp and, under “Connect with the product feed”, create and copy the “Feed link”.",
          "Go to Meta Commerce Manager with your WhatsApp's business account and create an “E-commerce” catalog, or pick one you already have.",
          "In the catalog go to Catalog → Data sources → Add items → Data feed → “Scheduled feed”. Paste the link, choose “Hourly” and your store's currency.",
          "In WhatsApp Manager → Catalog, connect that catalog to your number and turn on “Show catalog” and “Cart”.",
        ],
      },
      {
        heading: "How it stays up to date",
        bullets: [
          "Meta reads your products every hour: price, photo or stock changes take up to 1 hour to show in WhatsApp.",
          "If a customer orders something that sold out, Whasalia checks the real stock and tells them before creating the order.",
          "“Products not sent to WhatsApp” shows which ones are left out: turned off, without a photo, without a price or in another currency.",
          "If you change the link with “Change link”, the old one stops working and you have to paste the new one in Meta.",
        ],
      },
      {
        heading: "Carts",
        paragraphs: [
          "When a customer sends their cart on WhatsApp, the order shows in Orders and the customer gets a link to pick shipping and payment. Products link to your online store, so it's best to have it published.",
        ],
      },
    ],
  },
  "lista-de-espera": {
    title: "Waitlist: notify customers when stock is back",
    summary: "Keep the customers who want a sold-out product and tell them on WhatsApp when you restock it.",
    sections: [
      {
        heading: "How it fills up",
        paragraphs: [
          "In Online store → General, under “Stock and waitlist”, turn on the “Notify me when available” button on sold-out products (each product can also show it or not). The customer leaves their WhatsApp and joins the Waitlist, which shows in the menu with the Products and Orders modules.",
        ],
      },
      {
        heading: "Notify customers",
        steps: [
          "Restock the product. In Products you'll see the notice “In stock: you can notify…”.",
          "Open Waitlist, “Waiting” tab.",
          "Press “Notify” on one person or “Notify everyone” on the product. The notice goes out on WhatsApp.",
          "Notified people move to the “Notified” tab. “Remove from list” takes someone off without notifying them.",
        ],
      },
      {
        heading: "The “Notify stock arrival” template",
        paragraphs: [
          "WhatsApp only lets you write freely up to 24 hours after the customer's last message. After that, the notice goes out with the “Notify stock arrival” template. Whasalia gets it ready: press “Send to Meta” to have it approved. While it's under review, you can only notify people who wrote to you in the last 24 hours.",
        ],
      },
      {
        heading: "If a notice doesn't go out",
        bullets: [
          "The product has no stock yet.",
          "No WhatsApp number is connected.",
          "More than 24 hours have passed and the template is missing, not approved yet or rejected by Meta.",
          "WhatsApp didn't accept the message.",
        ],
      },
    ],
  },
  "reservas-y-agenda": {
    title: "Book and manage appointments",
    summary: "See your schedule as a list or a calendar, book appointments by hand, change their status and send messages to the customer.",
    sections: [
      {
        heading: "Where it is",
        paragraphs: [
          "With the Appointments & bookings module on, the section shows in the menu under your business's name: Appointments, Bookings, Classes, Reservations or Viewings. At the top you see today's appointments, those still to confirm, the next 7 days and the cancellation rate (includes no-shows).",
        ],
      },
      {
        heading: "See your schedule",
        bullets: [
          "Switch between “List” and “Calendar”. In the calendar, double-click a day to book.",
          "Filter by period (Upcoming, Today, Past or All), by status and by professional, or search by name, phone or service.",
          "Each appointment shows its source: Booked by AI, Manual, Flow or Chat schedule.",
        ],
      },
      {
        heading: "Book an appointment",
        steps: [
          "Press “Book”.",
          "Search for the customer by name or phone, or create one with “New contact”.",
          "Choose the service and the professional, or “Anyone available”.",
          "Choose the date and one of the “Available times”, worked out from your opening hours and what's already booked. Adjust the duration and, if it applies, the party size.",
          "Add “Internal notes” if you want and leave “Notify the customer” on to send them the confirmation on their channel.",
          "Press “Save”. If the time clashes with another appointment or falls outside your hours, you can use “Save anyway” if you agreed it with the customer.",
        ],
      },
      {
        heading: "Statuses and messages",
        bullets: [
          "Statuses are Pending, Confirmed, Completed, Cancelled and No-show.",
          "Under “Customer messages” you send the “Confirmation”, a “Reminder” right away, “Feedback” (asks for a 1 to 5 rating) or a “Follow-up” after the visit.",
          "The customer history shows their past appointments and their feedback.",
        ],
      },
      {
        heading: "Other ways to book",
        bullets: [
          "An AI agent with the Appointments & bookings skill checks, books and reschedules in the chat.",
          "With “Send schedule” in the chat, the customer picks a day and time by tapping options, with no AI and no credits used.",
          "Flows can include a schedule step.",
          "If your services are in the online store, the customer can book when buying them.",
        ],
      },
    ],
  },
  "profesionales-y-servicios": {
    title: "Professionals, hours and services",
    summary: "List the people who serve appointments with their hours and time off, and the services you offer with their price and duration.",
    sections: [
      {
        heading: "Professionals",
        paragraphs: [
          "With the Professionals and schedule module, the section shows in the menu under your business's name (for example, Staff, Doctors or Barbers). They're the people who serve appointments, not the members in Settings → Members. Only admins edit them. Each professional has three tabs:",
        ],
        bullets: [
          "“Profile”: name, role or specialty, contact details, qualifications, experience, fee, languages, photo and bio (the AI may use it to introduce them). With “CRM user” you link them to a team member if they also answer chats, and with “Available for bookings” you decide whether they're offered appointments.",
          "“Availability”: their working days and shift. Optionally, “Fixed slots”: if a day has them, only those start times are offered. Use “Generate for this day” or “Generate for all working days”, and click a slot to pause it.",
          "“Time off”: vacations, days off or different hours on a date.",
        ],
      },
      {
        heading: "Which services each one performs",
        paragraphs: [
          "In the professional, tick the services they perform. If none is ticked, the AI may offer any. The AI only offers free times of active professionals, within their shift and the business hours.",
        ],
      },
      {
        heading: "Services",
        paragraphs: [
          "With the Services module, the section is named after your business (Services, Treatments or Courses). If you also sell products, it sits next to Products. Each service has:",
        ],
        bullets: [
          "Name, description and category.",
          "Price in the business currency; tick “From” price if it can vary.",
          "“Duration (min)”, between 5 and 1440. Appointments for that service last that long.",
          "“Active (offered by the AI)”.",
          "The “Online store” block, to show it in your store and choose how it's booked and whether it allows “Pay at the business”.",
        ],
      },
      {
        heading: "Length of appointments without a service",
        paragraphs: [
          "For appointments without a service, the length and how often they start (every 15, 30 or 60 minutes) are set in Settings → Business setup → Hours, under “Booking length and start times”.",
        ],
      },
    ],
  },
  "google-calendar-y-calendly": {
    title: "Connect Google Calendar and Calendly",
    summary: "Sync your appointments with Google Calendar, with one general calendar or one per professional, or book with your Calendly account.",
    sections: [
      {
        heading: "Before you start",
        paragraphs: [
          "Both integrations need the Appointments & bookings module. They're turned on in Settings → Integrations with “New integration”, where an admin picks Google Calendar or Calendly.",
        ],
      },
      {
        heading: "Google Calendar: choose the mode",
        bullets: [
          "“One general calendar”: all appointments go to one business Google Calendar, and busy times there aren't offered to customers.",
          "“One per professional”: each professional connects their own Google Calendar and manages their schedule individually.",
        ],
        paragraphs: [
          "Each appointment is created as an event with the same length. When you change the mode, upcoming appointments move to the chosen calendar.",
        ],
      },
      {
        heading: "Connect a professional's calendar",
        steps: [
          "Link the professional to their user in their profile, with “CRM user”.",
          "The person goes to Settings → Profile → “My Google Calendar” and presses “Connect Google Calendar”. An admin can also connect it from Settings → Integrations.",
          "Accept Google's permissions. If Google withdraws access, you'll see “Access revoked” and have to reconnect.",
        ],
      },
      {
        heading: "Calendly",
        steps: [
          "In Settings → Integrations, turn on Calendly and press “Connect Calendly”.",
          "Under “Event types”, choose which Whasalia service each Calendly event type books and, if you want, the staff member. Event types without a service aren't used. A service can only be linked to one event type.",
          "Press “Save”.",
        ],
        paragraphs: [
          "Your AI agent offers Calendly's free times and books in the chat, or sends the link if your Calendly plan doesn't allow booking from Whasalia. Appointments and cancellations made in Calendly are recorded in Whasalia.",
        ],
      },
      {
        heading: "Calendly limits",
        bullets: [
          "To book in Calendly, the contact needs an email address on their record.",
          "Calendly appointments can't be moved from Whasalia: cancel it and create a new one.",
          "Services linked to Calendly are booked in Calendly, also from “Send schedule”.",
        ],
      },
    ],
  },
  "recordatorios-de-citas": {
    title: "Automatic appointment reminders",
    summary: "Send reminders before each appointment with buttons to confirm or change the date, and cut down on no-shows.",
    sections: [
      {
        heading: "Where they are",
        paragraphs: [
          "Go to Automations → Reminders. It shows when the Appointments & bookings module is on. Only admins can change them.",
        ],
      },
      {
        heading: "When they're sent",
        bullets: [
          "There are three reminders: “24 hours before”, “4 hours before” and “2 hours before”. You can turn off the ones you don't want.",
          "They're sent by themselves before each confirmed or pending appointment.",
          "When booked at short notice, only the closest reminder goes out.",
        ],
      },
      {
        heading: "The buttons",
        bullets: [
          "“I confirm” marks the appointment as confirmed.",
          "“Change date” shows the customer the free times to pick another; once picked, the previous time is cancelled on its own. If that isn't possible, someone from the team helps them.",
        ],
      },
      {
        heading: "Your own text",
        paragraphs: [
          "In “Your own text (optional)” you can write your message with {nombre}, {cita}, {servicio}, {profesional}, {fecha}, {hora} and {negocio} (customer name, appointment, service, professional, date, time and business). If you leave it empty, the default text is used.",
        ],
      },
      {
        heading: "Template and credits",
        paragraphs: [
          "If the customer hasn't written in the last 24 hours, the reminder goes out with a Meta-approved WhatsApp template, with the same two buttons. Whasalia creates it and sends it for review by itself; you see its status on the same page.",
          "Reminders are free. If one doesn't go out, the appointment shows the reason.",
        ],
      },
    ],
  },
  "tipos-de-negocio": {
    title: "Business types: what changes with your industry",
    summary: "When you choose your business type, Whasalia adapts names, modules and your catalog details to your industry.",
    sections: [
      {
        heading: "Where you choose it",
        paragraphs: [
          "You choose it when you create your business and change it in Settings → Business setup → Industry & modules, under “Business type”. It sets the names your team sees, the recommended modules and how the AI behaves.",
        ],
      },
      {
        heading: "The available types",
        bullets: [
          "Clinic / Medical practice: Doctors and Patients, with appointments and services.",
          "Barbershop: Barbers and Appointments, with services and products.",
          "Spa / Beauty salon: Therapists, Treatments and Bookings, with products.",
          "Academy / Private lessons: Teachers, Courses, Classes and Students.",
          "Restaurant / Café: Reservations, Dishes and Menu, with orders.",
          "Store / E-commerce: products and orders.",
          "Real estate: Agents, Viewings and Properties, with property intake, lead profile and lead routing.",
          "Other business: services, appointments and products.",
        ],
      },
      {
        heading: "What adapts",
        bullets: [
          "The names in the menu and on screens. You can change them under “Custom names”.",
          "The modules turned on when you choose it, marked “Recommended”. You can turn on any other.",
          "The industry “Product attributes”, such as allergens for a restaurant or bedrooms for real estate.",
          "The product import template, which has the columns for your business type.",
          "Whether bookings are assigned to a professional or controlled by “Maximum bookings per time slot”, like a restaurant's tables.",
        ],
      },
    ],
  },
  "inmobiliarias-captacion-leads-y-propiedades": {
    title: "Whasalia for real estate agencies",
    summary: "Publish your listings, qualify customers with their lead profile, route them to your agents and record owners who want to sell or rent.",
    sections: [
      {
        heading: "Properties",
        bullets: [
          "With the Real estate business type, your catalog is called Properties and has details such as operation, type, bedrooms, bathrooms, area, district and amenities.",
          "Each property has a status: Available, Reserved, Sold or Rented. Sold or rented listings are hidden automatically: the AI stops offering them and their public page is no longer shown.",
          "For the location, paste a Google Maps link or the coordinates with “Paste a Google Maps link”.",
          "Each active property has a “Public page” to share on WhatsApp or social media, with photos, price, features, location and buttons to message you or book a viewing. Under “Public listing pages” you can tick “Hide from search engines (Google)”.",
        ],
      },
      {
        heading: "Lead profile",
        paragraphs: [
          "In the chat, the contact panel shows the “Lead profile”: operation, areas, property type, budget, bedrooms, financing, timeframe and whether they want alerts about new listings. The AI fills it in while chatting and your team can edit it. It has a score out of 100.",
          "Under “Matches” you see the active properties that fit; with “Send to chat” you send one to the customer. If you turn on “Notify them of new listings”, they get a message when a matching one comes in.",
        ],
      },
      {
        heading: "Lead routing",
        paragraphs: [
          "In Settings → Business setup → Lead routing, create rules with “New rule”: conditions on operation, area and budget, and a target, “An agent” or “A team (in turns)”. When the AI qualifies a lead, the first active matching rule applies, top to bottom. Only conversations without an owner are assigned and only admins change the rules.",
        ],
      },
      {
        heading: "Viewings",
        paragraphs: [
          "Appointments are called Viewings. After a viewing, the customer is asked what they thought of the property, with the buttons “I'm interested”, “See other options” and “Not for me”, and your team gets a notice.",
          "In Pipelines, “Create real estate pipeline” builds a pipeline with the stages New lead, Qualified, Viewing scheduled, Viewed, Negotiation / Offer, Reservation and Closed won, with real estate lost reasons.",
        ],
      },
      {
        heading: "Property intake",
        steps: [
          "Open Listings intake in the menu. The AI records there the owners who want to sell or rent through you; you can also create one with “New intake”.",
          "Move each intake through its statuses: New, Contacted, Evaluated, Signed, Rejected or Published. Use the board or list view and the “Assigned to me” filter.",
          "When it's ready, an admin presses “Publish as listing”: the property is created in the catalog with its details and photos, and you can edit it before sharing it.",
        ],
      },
    ],
  },
  "plantillas-de-whatsapp": {
    title: "Create and manage WhatsApp templates",
    summary: "Write your templates, see how your customer will see them and send them to Meta for approval. Then use them in chats, broadcasts, automations and reminders.",
    sections: [
      {
        heading: "Where they are and who can edit them",
        paragraphs: [
          "Go to Settings → Templates. The whole team sees the list; admins and agents with the “WhatsApp templates” permission create and edit them. With “Filter by status” you see only those in Draft, In review, Approved or Rejected.",
        ],
      },
      {
        heading: "Create a template",
        steps: [
          "Press “New template”. You can “Start with a suggestion” and adapt it, or “Start from scratch”.",
          "In “Title” write a name to recognize it. The “Name on Meta” is filled in for you; under “Advanced” you can change it (lowercase letters, numbers and underscores only) before sending it, because afterwards it can't be changed.",
          "Choose the “WhatsApp number”: the template is registered in that number's WhatsApp Business account.",
          "Choose the “Category” and the “Language”, which must be the language the message is written in.",
          "Write the “Message” and add variables with “Insert variable”. For each one give an example and choose what fills it: the contact's name, phone, email or company, the business name, or “You choose when sending”.",
          "If you like, add a header, a footer and buttons. Check the preview with “Show samples” or “Show variables”.",
          "Press “Submit to WhatsApp for approval”, or “Save draft” to finish it later.",
        ],
      },
      {
        heading: "Editor limits",
        bullets: [
          "Header: None, Text (up to 60 characters and a single variable), Image (JPG or PNG, up to 5 MB), Video (MP4, up to 16 MB) or Document (PDF, up to 100 MB). The file you upload is the sample Meta reviews; each send can use a different one.",
          "Message: up to 1024 characters, with *bold*, _italic_ and ~strikethrough~. It can't start or end with a variable.",
          "Footer: up to 60 characters, no variables.",
          "Buttons: up to 10, of type “Quick reply”, “Open link” or “Call”, with at most 2 link buttons and 1 call button. Each text has up to 25 characters and a link can end with a variable value.",
          "Authentication: Meta writes the text with the code and a button to copy it; you choose how many minutes it lasts, between 1 and 90.",
        ],
      },
      {
        heading: "Meta's review",
        paragraphs: [
          "Meta usually answers within minutes and can take up to 24 hours. If it rejects the template, you see the rejection reason; fix it and send it again. Meta may also change the category if it thinks the content belongs to another one.",
          "Only drafts and rejected templates can be edited. To change one that's in review or approved, create a new one.",
        ],
      },
      {
        heading: "Sync and delete",
        bullets: [
          "“Sync with Meta” brings in the templates from your WhatsApp Business account, for example those you created in WhatsApp Manager, and updates their status.",
          "“Delete” removes the template here and also in your WhatsApp account on Meta. It can't be undone.",
        ],
      },
      {
        heading: "Where they're used",
        paragraphs: [
          "Only approved templates can be sent: from a chat when the 24-hour window is closed, in a broadcast, in an automation's “Send Template” step and in appointment reminders.",
          "In the editor of each template with quick reply buttons there's “What the AI does when each button is pressed”, to tell your AI agent how to answer. Meta charges per conversation at its own rates.",
        ],
      },
    ],
  },
  "automatizaciones-paso-a-paso": {
    title: "Create an automation: triggers, steps and logs",
    summary: "Build rules that work on their own: choose what starts them, which steps follow, and review each run.",
    sections: [
      {
        heading: "Get started",
        steps: [
          "Go to Automations. Choose one of the “Quick-start templates” or press “Create Automation”.",
          "Name it, choose the trigger and add the steps with “Add step”.",
          "Press “Save”. In the list you turn it on or pause it with “Activate” and “Deactivate”.",
        ],
        paragraphs: [
          "Admins create and change them. They work on WhatsApp, Instagram, Messenger, Telegram and the web chat.",
          "The templates are “Welcome Message”, “Out of Office”, “Lead Qualifier”, “No-reply follow-up (2 h)”, “Last call before 24 h”, “Win back customer (3 days, template)” and “Doctor Appointment Booking”. They open in the editor so you can adapt them.",
        ],
      },
      {
        heading: "Triggers",
        bullets: [
          "“New Message Received”: any incoming message.",
          "“First Message from Contact”: the first time the contact writes to you, also if you added them by hand.",
          "“Keyword Match”: the message has one of your keywords. In “Match type” you choose “Contains” or “Exact”.",
          "“New Contact Created”: when an incoming message creates a contact.",
          "“Conversation Assigned”: when a conversation is assigned to someone on your team, by hand, by transfer or by automatic assignment. In “Assigned to” you pick a person or “Anyone on the team”.",
          "“Tag Added”: when the tag you choose is added to a contact or to one of their conversations.",
          "“Time-Based”: on the days and at the time you choose (see below).",
          "“Customer didn't reply”: for follow-ups.",
          "“Arrives from an ad or link”: when a customer writes from an ad, a post or a campaign link.",
        ],
        paragraphs: [
          "If a flow or an AI agent handles the message, “New Message Received” and “Keyword Match” automations don't run for that message.",
        ],
      },
      {
        heading: "Time-based automations",
        steps: [
          "Choose the “Time-Based” trigger.",
          "In “Repeats” choose “Every week” (every day or only the selected days) or “Only once”, with its date.",
          "Set the “Time”. Your business time zone is used.",
          "In “For whom?” choose a tag: it runs for each contact that has it, up to 200 each time. If you choose “No one in particular”, it runs once without a contact, which is useful for webhooks or creating deals.",
        ],
        paragraphs: [
          "A free-form message only reaches contacts who wrote to you in the last 24 hours; for the rest use “Send Template”.",
        ],
      },
      {
        heading: "Steps",
        bullets: [
          "“Send Message” and “Send Template”. Templates only work on WhatsApp.",
          "“Add Tag” and “Remove Tag”.",
          "“Assign Conversation”: “Round-robin” or to a “Specific agent”.",
          "“Update Contact Field”: Name, Email or Company.",
          "“Create Deal” in the pipeline and stage you choose.",
          "“Wait” minutes, hours or days.",
          "“Condition (If/Else)”: checks “Tag presence”, a “Contact field”, the “Message content” or the “Time of day” (on your business's clock, by its time zone), and goes on through Yes or No.",
          "“Send Webhook” to a URL, with an optional body.",
          "“Close Conversation”.",
          "“AI follow-up”: the AI writes a short message based on the conversation, if the window is still open.",
        ],
      },
      {
        heading: "24-hour window warnings",
        paragraphs: [
          "When you save, the “Messaging window check” warns you if a free-form message would go out when the window is already closed, or if you use a template on a channel that doesn't support it. Items marked “Blocks activation” must be fixed; with warnings you can still save and you'll see “Saved with warnings”.",
        ],
      },
      {
        heading: "Duplicate and review",
        bullets: [
          "Each automation's menu has “Edit”, “Duplicate”, “View Logs” and “Delete”. Deleting also removes its run history.",
          "The list shows how many runs each one has and when the last one was.",
          "In “View Logs” you see each run with its contact, its status (success, partial or failed) and the detail of each step.",
        ],
      },
      {
        heading: "Credits",
        paragraphs: [
          "Each message an automation sends uses credits, and the “AI follow-up” uses AI credits. If you have no credits left, those messages aren't sent.",
        ],
      },
    ],
  },
  "flujos-paso-a-paso": {
    title: "Build a flow: step types",
    summary: "Build conversations with buttons, lists and questions, decide where each answer leads and see how your customers go through them.",
    sections: [
      {
        heading: "Before you start",
        paragraphs: [
          "Flows are in Automations → Flows and carry the “Beta” label. They work on all your channels: WhatsApp, Instagram, Messenger, Telegram and the web chat. Admins create and change them.",
        ],
      },
      {
        heading: "Create a flow",
        steps: [
          "Press “New flow”. Start from a template (“Welcome menu”, “FAQ bot” or “Lead capture”) or from scratch.",
          "In “Trigger” choose when it starts: “A message contains a keyword”, “Customer's first ever inbound message” or “Manual only”.",
          "Add the steps with “Add node” and choose the “Entry node”.",
          "Press “Save” and then “Activate”. If something is missing, the list of issues takes you to the step; when all is well it says “No issues. Ready to activate.”.",
        ],
      },
      {
        heading: "Step types",
        bullets: [
          "“Send message”: a text.",
          "“Send buttons”: up to 3 buttons of up to 20 characters; each one leads to a different step.",
          "“Send list”: a menu of up to 10 rows in total, split into sections. The button that opens the list has up to 20 characters and each row up to 24.",
          "“Collect input”: asks a question and saves the answer in a variable. You then use it in the following messages and notes, for example {{vars.name}}.",
          "“If / else”: checks a “Captured variable”, whether the “Contact has tag” or a “Contact field”, with “is present”, “is absent”, “equals” or “contains”.",
          "“Tag contact”: adds or removes a tag.",
          "“Handoff to agent”: hands the conversation to a person on your team, with an internal note.",
          "“Hand off to AI agent”: an AI agent takes over the conversation.",
          "“Book appointment”: the customer picks a day and time by tapping options, without the AI. It goes on through “If booked”, “If the Calendly link was sent” or “If not booked”.",
          "“End”: ends the flow.",
        ],
      },
      {
        heading: "Buttons, list or numbered text",
        paragraphs: [
          "In “Send buttons” and “Send list”, “How it's shown” lets you choose between the buttons or the drop-down list and “Numbered text”, which takes up to 10 options. In every case the customer can tap the option or type its number or its name.",
        ],
      },
      {
        heading: "Editing shortcuts",
        bullets: [
          "Undo (Ctrl+Z), Redo (Ctrl+Y) and Save (Ctrl+S).",
          "On each step: “Set as entry”, “Move up”, “Move down”, “Duplicate” and “Remove”.",
          "“Show advanced” reveals internal details such as the step key; you usually don't need to touch them.",
          "“Pause” stops an active flow without deleting it. From the list you can also duplicate a flow.",
        ],
      },
      {
        heading: "Runs",
        paragraphs: [
          "In “Runs” you see the 50 most recent. Each has its status (Active, Completed, Handed off, Timed out, Paused by agent or Failed), the reprompts, the duration and the captured variables. If someone on the team replies in the chat, the flow pauses.",
          "To try it, write to one of your channels as a customer would, for example from your personal WhatsApp.",
        ],
      },
      {
        heading: "Credits",
        paragraphs: [
          "Flows are free: going through them uses no credits. Only steps with AI use credits.",
        ],
      },
    ],
  },
  "respuestas-a-comentarios": {
    title: "Answer Instagram and Facebook comments",
    summary: "Create rules so Whasalia answers the comments on your posts and sends a private message to whoever commented, and reply by hand whenever you want.",
    sections: [
      {
        heading: "Before you start",
        paragraphs: [
          "Connect your Instagram account or your Facebook page in Channels. If you connected it before this feature existed, connect it again to grant the comments permission. Admins create the rules in Automations → Comments.",
        ],
      },
      {
        heading: "Create a rule",
        steps: [
          "Press “New rule” and give it a “Name”.",
          "Choose the “Account” or “All accounts”. In “Posts” choose “All posts” or “Only one post”; for the latter you first choose an account.",
          "In “Reply to” choose “All comments” or “Only comments with keywords”. Keywords are comma-separated and the comment only needs one of them; case and accents don't matter.",
          "Write the “Public reply”, which goes under the comment. With “Add another” you add several and one is picked at random, so you don't always repeat the same thing.",
          "Write the “Private message”, which opens the conversation in the inbox. In both texts you can use {nombre} for the person's name.",
          "Press “Save”. The rule needs at least a public reply or a private message.",
        ],
      },
      {
        heading: "How Whasalia decides",
        bullets: [
          "If a comment matches a keyword rule and an “All comments” rule, the keyword rule is used.",
          "Each person gets a reply once per post.",
          "The private message is sent only once per comment and within 7 days, by Meta's rule.",
          "If the person answers the private message, the conversation continues in the inbox with your AI agent or your team.",
          "The replies are the texts you wrote; the AI doesn't write them.",
        ],
      },
      {
        heading: "Review what was answered",
        paragraphs: [
          "In “Latest replied comments” you see each comment with its rule and result: Replied, Partly, Failed, Already replied or No credits. “Open chat” opens the conversation.",
        ],
      },
      {
        heading: "Reply by hand",
        paragraphs: [
          "In “Comments on your posts” you choose an account and a post to see its comments, reply as your account with “Post reply” or “Hide” a comment. A hidden comment is only seen by you and the person who wrote it, and “Unhide” shows it again. Replying by hand doesn't use credits.",
        ],
      },
      {
        heading: "Credits",
        paragraphs: [
          "Each comment a rule answers uses credits, also on the monthly plan. With the plan, when they run out it continues with extra credits up to your extra usage limit; without a plan, replies pause until you have credits.",
        ],
      },
    ],
  },
  "origen-de-clientes": {
    title: "Know where your customers come from: ads, posts and links",
    summary: "See where each customer arrived from, create campaign links and use the origin to send broadcasts and start automations.",
    sections: [
      {
        heading: "What is recorded",
        paragraphs: [
          "Whasalia saves the origin when a customer arrives from a click-to-WhatsApp, Messenger or Instagram ad, from a post or from a campaign link. If they arrive with none of those, they're organic. Meta only reports ads and posts for chats that start from them.",
        ],
      },
      {
        heading: "On the contact",
        paragraphs: [
          "In the contact panel, “Customer origin” shows their “First arrival” and, under “Every arrival”, each time they came back from an ad, a post or a link. “View ad or post” opens the original.",
        ],
      },
      {
        heading: "Create campaign links",
        steps: [
          "Go to Reports → Campaign links and press “New link”.",
          "Give it a “Name” per campaign, for example “Influencer Ana” or “Christmas flyer”, and choose the “Channel”: WhatsApp, Instagram or Messenger.",
          "On WhatsApp, write the “Message the customer sends”. A short code is added at the end to know they came through that link.",
          "Share the link with “Copy link” or download its “QR code” as PNG or SVG for your flyers, packaging or shop.",
        ],
        paragraphs: [
          "The table shows clicks, chats, customers, orders, deals and revenue for each link. If you delete a link, the customers it already brought keep their origin.",
        ],
      },
      {
        heading: "The origin report",
        paragraphs: [
          "In Reports → Customer origin you see the period's new customers by their first arrival (from ads, from links or organic), the conversion and the revenue, by origin type, by channel, by ad and by link. It uses the chosen period and channel; it doesn't apply the agent or group filters. These tabs are for admins.",
        ],
      },
      {
        heading: "Broadcasts by origin",
        paragraphs: [
          "In a broadcast, the “By origin” audience picks those who arrived from an ad, a post, a campaign link or organically. You can count only the “First arrival” or “Any arrival”.",
        ],
      },
      {
        heading: "Automations by origin",
        paragraphs: [
          "The “Arrives from an ad or link” trigger runs each time a customer writes from an ad, a post or a campaign link. You can limit it to any ad, any post, any campaign link or one particular link, and enter an ad ID so it only runs for that ad.",
        ],
      },
    ],
  },
  "publicar-en-tu-estado-de-whatsapp": {
    title: "Post to your WhatsApp status from Posts",
    summary: "Prepare and schedule photos and videos for your WhatsApp status, and let Whasalia create posts from your products.",
    sections: [
      {
        heading: "How it works",
        paragraphs: [
          "Meta doesn't allow posting WhatsApp statuses through the API. So, at each post's time, Whasalia sends the photo or video with the caption to the numbers you choose, from your WhatsApp, with a link to a page to share it straight to your status.",
        ],
      },
      {
        heading: "Set it up once",
        steps: [
          "Go to Posts → “Automatic & settings” → “WhatsApp status”.",
          "In “Numbers that get the content” add one or more numbers, with country code.",
          "In “Sent from” choose the business WhatsApp number, or leave “The first connected WhatsApp”.",
          "On the “Status ready to post” template, press “Send to Meta”. It's used when more than 24 hours have passed since your number wrote to the business.",
          "Press “Save settings”.",
        ],
        paragraphs: [
          "Use a number other than your WhatsApp Business one, for example your personal phone, and send your business a “Hi” from that number now and then: that way the content arrives instantly, without a template.",
        ],
      },
      {
        heading: "Create a post",
        steps: [
          "Press “New post”.",
          "Upload your “Photos and videos” (JPG, PNG or WebP; MP4 videos up to 100 MB) or press “Use a product” to take the photo from your catalog.",
          "In “Where to publish” tick “WhatsApp status”.",
          "Write the “Caption” (up to 2200 characters) or press “Write with AI” to have it written from the product or your idea.",
          "In “When” choose “Now” or “Schedule” with the date and time. You can also press “Save draft”.",
        ],
        paragraphs: [
          "Whasalia checks every 5 minutes, so a scheduled post may go out up to 5 minutes after the chosen time.",
        ],
      },
      {
        heading: "Share it to your status",
        steps: [
          "Open the message you received and tap the link.",
          "Tap “Share on WhatsApp” and choose “My status”.",
          "If your phone doesn't allow it, use “Download” and “Copy caption”, and upload it from WhatsApp's Updates tab.",
        ],
      },
      {
        heading: "Automatic posts",
        bullets: [
          "“When I create a product”: posts the new product with its photo 30 minutes after you create it.",
          "“When a sold-out product is back in stock”: at most once a day per product.",
          "“Weekly calendar”: you choose days and times; a day before, Whasalia picks the product you haven't posted for the longest and the AI writes the caption.",
          "In “Before automatic posts go out” you choose “I want to approve them” (they wait in “To approve” and we notify you) or “Publish directly”.",
          "In “Instructions for the AI captions” you tell it how to write, for example to be informal or to mention free delivery in Lima.",
        ],
      },
      {
        heading: "Statuses, permissions and credits",
        paragraphs: [
          "The “Scheduled”, “To approve” and “History” tabs organize your posts. Each one can be Draft, To approve, Scheduled, Publishing, Published, Failed or Cancelled; until it goes out, you can edit or cancel it. Creating and scheduling posts is for admins.",
          "Captions written by the AI use AI credits. In the calendar, if you have no credits left, a simple caption is used.",
        ],
      },
    ],
  },
  // Reports, notifications and account
  "el-panel-de-inicio": {
    title: "The Dashboard: widgets and customizing",
    summary: "The first thing you see when you log in: what matters most in your business today, in widgets you can add, remove and reorder, plus the checklist to get your account running.",
    sections: [
      {
        heading: "What the Dashboard shows",
        paragraphs: [
          "“Dashboard” is the first option in the side menu. It shows what matters most in your business today in cards called widgets: customers waiting for a reply, conversations handled, sales, the AI's work and your tasks. Agents see it if they have the “Dashboard” section in their permissions.",
        ],
      },
      {
        heading: "Customize your Dashboard",
        steps: [
          "Press “Customize”.",
          "Press “Add widget” and pick the ones you want. The list is grouped into Account, Customer service, Sales, Artificial intelligence and Team.",
          "Reorder them with “Move earlier” and “Move later”, or take one out with “Remove widget”. “Reset” goes back to the default Dashboard.",
          "Press “Done”.",
        ],
        paragraphs: ["Changes are saved just for you: each person on the team builds their own Dashboard."],
      },
      {
        heading: "The widgets",
        bullets: [
          "Account: “AI credits” (your balance, when they expire and access to your plan), “Connected accounts” and “Free WhatsApp replies” (how many of the month's free replies each number used).",
          "Customer service: “Conversations handled today”, “Active conversations”, “Unanswered”, “Messages today”, “Conversations by channel today” and “Conversations over time”.",
          "Sales: “New leads today”, “Open deals”, “Sales pipeline”, “Orders today”, “Today's schedule” and “Hot leads”.",
          "Artificial intelligence: “AI today”, with your agents' replies, the ones handed over to a person and the credits used that day.",
          "Team: “First response time” (this week vs last week), “Response time by day”, “My tasks”, “Recent activity” and “Quick actions”.",
        ],
      },
      {
        heading: "Which widgets each person sees",
        bullets: [
          "“AI credits” and “Free WhatsApp replies” are for owners and admins only.",
          "“Today's schedule” shows if your business uses bookings, and “Orders today” if it uses orders.",
          "“Hot leads” is for real estate.",
        ],
      },
      {
        heading: "Get your account running",
        paragraphs: [
          "Until you connect your first channel, “Get your account running” shows at the top of the Dashboard, with your progress and the next step: fill in your business details, create, train and test your AI agent, and connect a channel. Once you connect a channel, the checklist goes away.",
        ],
      },
    ],
  },
  "creditos-y-consumo": {
    title: "See your credits and what each action costs",
    summary: "In Settings → Credits you see your balance, when your credits expire, how many credits each automatic action uses and every movement on your account.",
    sections: [
      {
        heading: "Where to see them",
        paragraphs: [
          "Go to Settings → Credits. It's a tab for owners and admins only. At the top you see your plan and the “Your plan and billing” link, which opens your plan's details.",
        ],
      },
      {
        heading: "Your balance",
        bullets: [
          "“Available credits”: what you have left, with an estimate of how many AI replies it covers.",
          "When they expire: “… credits expire on …” or, on the monthly plan, “… credits renew on …”.",
          "If you're low on credits, or they ran out and your AI agents are paused, we also let you know at the top of the dashboard, with a “See plan” button.",
        ],
      },
      {
        heading: "What each action costs",
        paragraphs: [
          "In “What each action costs” you see how many credits each automatic thing uses and how many you used on each this month (“… used this month”). Replies your team writes never use credits.",
        ],
        bullets: [
          "AI replies and follow-ups, and its actions in the CRM: saved data, deals, tags, tasks or notes.",
          "Inbox tools: conversation summary, suggested reply, audio transcription and image or PDF reading.",
          "Comments answered with AI. Flows, automations, reminders and fixed comment replies are free.",
          "Post captions written by AI and messages sent from the MCP connector or through the API.",
          "Agent test messages and questions to Marian: on the monthly plan they say “Free with your plan”.",
        ],
      },
      {
        heading: "Activity",
        paragraphs: ["In “Activity” you see every credit coming in and going out, with its type:"],
        bullets: [
          "Free monthly: the free plan's credits, renewed every month. Gift: credits the Whasalia team gave you.",
          "Monthly plan: each month's plan credits.",
          "Extra credits: the ones you used after spending the month's credits.",
          "Usage: what automatic actions spent.",
          "Expiry: credits that expired unused.",
          "Purchase, Reversal and Adjustment: other changes to your balance.",
        ],
      },
      {
        heading: "If credits run out",
        paragraphs: [
          "On the free plan, your AI agents pause and messages keep arriving in the inbox for your team. On the monthly plan, the AI keeps going with extra credits up to your “Monthly extra usage limit”; the plans guide explains it.",
          "If the same channels (WhatsApp, Instagram or Facebook) are connected in several accounts to get more free credits, Whasalia may remove that account's credits and tells you with “Credits removed”. You can keep using the platform; with the monthly plan you get your credits every month and nothing is removed.",
        ],
      },
    ],
  },
  "facturacion-y-comprobantes": {
    title: "Payments, card, boletas and facturas",
    summary: "How the monthly plan is charged, where to download your boletas and facturas, how to change your card, what happens if a charge fails and how to cancel or resume.",
    sections: [
      {
        heading: "Where everything is",
        paragraphs: [
          "Go to Settings → Billing. It's a tab for owners and admins only. That's where the charges table is. “Your plan and billing” opens your plan's details: “Plan”, “Status”, “Price”, “Available credits” (with “See usage”), “Next billing date”, “Extra credits this month”, “Estimated next charge” and “Card”. The payment buttons and your “Billing details” are in that same window.",
        ],
      },
      {
        heading: "How you're charged",
        bullets: [
          "You pay by card, in soles, through Culqi. Prices include IGV; the current price is on the Pricing page.",
          "Each month there's a single charge: the month's plan and the extra credits you used the month before.",
          "That day you also get the new month's credits, and the previous month's expire.",
          "If your bank asks to verify the payment, its verification window opens. If you close it or the bank doesn't verify it, nothing is charged.",
        ],
      },
      {
        heading: "Billing details",
        paragraphs: [
          "We ask for them the first time you subscribe, and you change them in “Billing details”, inside “Your plan and billing”:",
        ],
        bullets: [
          "“Document”: DNI, RUC, CE or PA (passport), with its “Number”.",
          "“Name or company name”.",
          "“Email for receipts”, “Address”, “City” and “Phone”.",
          "Press “Save details”. Below you see whose name your receipts are issued to.",
        ],
      },
      {
        heading: "Boletas and facturas",
        paragraphs: [
          "Each charge gets a SUNAT electronic receipt: a factura if your document is a RUC, and a boleta if it's a DNI, CE or passport. In the charges table in Settings → Billing it shows in the “Receipt” column (“Boleta …” or “Factura …”): press it to download it. While it's being issued, it says “Processing”.",
          "The table also shows the date, the “Month paid”, the detail, the “Plan” amount, the “Extra” amount and the total. All amounts include IGV.",
        ],
      },
      {
        heading: "Change your card",
        steps: [
          "In Settings → Billing, open “Your plan and billing”.",
          "Press “Change card” and enter the new one in Culqi's secure window.",
        ],
      },
      {
        heading: "If a charge fails",
        paragraphs: [
          "If your card declines the renewal, the status changes to “Payment due” and admins get a notification. We try again every day. To keep the plan, open “Your plan and billing” and press “Pay now” before the date in the notice; you can use another card. If the charge can't go through, the plan ends and you go back to the free plan.",
        ],
      },
      {
        heading: "Cancel or resume",
        bullets: [
          "With “Cancel plan”, the plan stays active until the end of the paid month and the status says “Cancels at the end of the month”.",
          "That day only the extra credits you used are charged and you go back to the free plan, with 1 account per service.",
          "If you had more than one account of a service, the extra ones get 30 days before they disconnect. If you subscribe again, they reconnect.",
          "If you change your mind before that date, press “Resume subscription”.",
        ],
      },
      {
        heading: "Special plans",
        paragraphs: [
          "If you agreed on a special plan with Whasalia, we send you your own link to subscribe. Only the business's owner or an admin can use it. If you already have a plan, you move to the special plan from your next renewal.",
        ],
      },
    ],
  },
  "integraciones-de-whasalia": {
    title: "Integrations: what you can connect and how to turn it on",
    summary: "The online stores, ERP, CRM, calendars and developer tools that connect with Whasalia from Settings → Integrations.",
    sections: [
      {
        heading: "Where they are",
        paragraphs: [
          "Integrations are in Settings → Integrations. Only admins see and set them up. The page shows your business's active integrations, each with its settings.",
        ],
      },
      {
        heading: "What you can connect",
        bullets: [
          "Online stores: WooCommerce, VTEX and PrestaShop.",
          "ERP: Odoo.",
          "CRM: Zoho CRM.",
          "Calendar: Google Calendar and Calendly.",
          "Developers: API keys and Webhooks.",
        ],
      },
      {
        heading: "Turn on an integration",
        steps: [
          "In Settings → Integrations, press “New integration”.",
          "Press “Turn on” on the ones you'll use. The ones already in use say “Connected”.",
          "Press “Done”: each active integration adds its settings to the page.",
        ],
        paragraphs: [
          "Turning an integration off only hides it from the page: the connection isn't removed.",
        ],
      },
      {
        heading: "MCP connector",
        paragraphs: [
          "The connector for Claude, ChatGPT, Cursor and other AI assistants isn't in Integrations but in its own tab, Settings → MCP connector, because each team member connects their own.",
        ],
      },
      {
        heading: "n8n, Make, Zapier and other systems",
        paragraphs: [
          "They don't have their own integration: they connect with an API key and webhooks, which you'll find in the Developers group.",
        ],
      },
    ],
  },
  "conectar-tu-tienda-o-erp": {
    title: "Connect WooCommerce, VTEX, PrestaShop or Odoo",
    summary: "Bring your online store's or Odoo's products and orders into Whasalia, so your AI sells with your real price and stock, and send the orders made in chat there.",
    sections: [
      {
        heading: "What each one does",
        bullets: [
          "WooCommerce: brings products, prices, stock and orders, and sends the orders made in Whasalia to your store.",
          "VTEX: brings the catalog with price and stock, and orders.",
          "PrestaShop: brings products, stock and orders.",
          "Odoo: brings your products with price and stock, and sends Whasalia orders as quotations.",
        ],
        paragraphs: [
          "Products reach your catalog and imported orders reach Orders, linked to the contact with the same phone (or the same email, when the order has no phone). If that contact doesn't exist, it's created.",
        ],
      },
      {
        heading: "Connect",
        steps: [
          "In Settings → Integrations, press “New integration” and turn on your store or Odoo.",
          "On its card, press “Connect” and fill in the details. If you don't know where to get them, press “Where do I get these?”.",
          "Press “Save and test”: Whasalia tests the connection before saving it. If something fails, it tells you what to check.",
        ],
        paragraphs: [
          "Keys are stored encrypted and never shown again. To change something, press “Change details”; if you leave a key empty, the existing one is kept.",
        ],
      },
      {
        heading: "The details each one asks for",
        bullets: [
          "WooCommerce: “Store address”, “Consumer key” and “Consumer secret”. You create them in WordPress, under WooCommerce → Settings → Advanced → REST API → Add key, with Read permission, or Read/Write if you'll send orders to the store.",
          "VTEX: “VTEX account name” (the one in https://NAME.myvtex.com), “AppKey” and “AppToken”, plus the environment and store address if you want. The key is generated in the VTEX admin, under Account settings → Application keys, with a role that can read the catalog and orders (OMS).",
          "PrestaShop: “Store address” and “API key”. In PrestaShop, go to Advanced parameters → Webservice, enable the webservice and add a key with view permission on products, stock_availables, orders, customers and addresses. It needs PrestaShop 1.7 or newer.",
          "Odoo: “Store address” (your Odoo's), “Database”, “User (email)” and “API key”. The key is created in your Odoo profile → Account security → New API key. On Odoo Online, the external API is only on Odoo's Custom plan.",
        ],
      },
      {
        heading: "Automatic and manual sync",
        bullets: [
          "It syncs on its own: orders every 15 minutes and products every 6 hours. Odoo only syncs products.",
          "“Sync products” and “Import orders” do it right away; it runs in the background.",
          "The card shows the date of the last sync and its result: new products, updated ones and the ones no longer in the store, which are turned off.",
          "Imported orders never message the customer: they're a record for your team and your AI. In the order's details, “View in the store” opens it in your store.",
          "If the access details stop working, the card says “Check the connection” and doesn't sync on its own until you fix them.",
        ],
      },
      {
        heading: "Send Whasalia orders to WooCommerce",
        paragraphs: [
          "In the WooCommerce settings, choose under “Send orders made in Whasalia to the store”:",
        ],
        bullets: [
          "“No, only with the order’s button”: you send it yourself with “Send to WooCommerce”, in the order's details.",
          "“Yes, when confirmed or paid”: they're sent on their own when the order is confirmed or paid.",
          "“Yes, as soon as they are created”: they're sent on their own when created.",
          "In the automatic modes, Whasalia checks every 5 minutes and only sends orders created since you turned it on.",
          "The WooCommerce key must have Read/Write permission. In your store, the order takes stock and triggers what you have there, such as your emails or your invoicing.",
        ],
      },
      {
        heading: "Send orders to Odoo",
        paragraphs: [
          "In an order's details, press “Send to Odoo”: a quotation is created in Odoo and the order shows “Quotation created in Odoo”. VTEX and PrestaShop don't receive orders from Whasalia.",
        ],
      },
      {
        heading: "Pause or disconnect",
        bullets: [
          "“Pause syncing” stops the syncs without removing the connection. “Resume syncing” turns them back on.",
          "“Disconnect” stops syncing. Products and orders already imported stay in Whasalia.",
        ],
      },
    ],
  },
  "zoho-crm": {
    title: "Sync with Zoho CRM",
    summary: "Send your contacts, deals and closed chats to Zoho CRM, and bring back the changes made in Zoho. Free on every plan.",
    sections: [
      {
        heading: "What syncs",
        bullets: [
          "Every new Whasalia contact is created in Zoho as a Lead, without duplicates: it's matched by email and phone.",
          "Your pipeline deals become Zoho Deals with the stage you choose.",
          "Closing a chat can add a note in Zoho with the last message or the AI summary.",
          "If you want, Leads, Contacts and Deals changed in Zoho update Whasalia.",
        ],
      },
      {
        heading: "Connect",
        steps: [
          "In Settings → Integrations, press “New integration” and turn on Zoho CRM.",
          "Press “Connect with Zoho”, sign in with your Zoho account and grant the permission.",
          "Check the options below and press “Save”.",
        ],
        paragraphs: [
          "Your Zoho account needs Zoho CRM turned on; the free edition of Zoho CRM works. If Zoho says you don't have access to CRM, turn it on at crm.zoho.com or sign in with the account that has the CRM, and connect again.",
        ],
      },
      {
        heading: "Sync direction",
        bullets: [
          "“From Whasalia to Zoho”: contacts, tags, deals and closed chats go to Zoho.",
          "“From Zoho to Whasalia”: Leads, Contacts and Deals changed in Zoho update Whasalia.",
          "“Both ways”: both at once, without echoing the changes just sent.",
        ],
      },
      {
        heading: "Conversations",
        paragraphs: [
          "Choose what's sent to Zoho for each closed chat. Conversations only go from Whasalia to Zoho:",
        ],
        bullets: [
          "Nothing, only the contact data.",
          "A note with the last message and the link to the chat in Whasalia.",
          "A note with the AI summary, which uses the summary credit. If the business has no credits, the last message is sent and the note says so.",
        ],
      },
      {
        heading: "Contact fields and stages",
        bullets: [
          "Under “Contact fields” you choose which Whasalia field fills each Zoho Lead field: name, phone, email, company, the customer's source, the source detail or your custom fields. If Zoho's fields changed, press “Reload Zoho fields”.",
          "Zoho requires the last name (Last_Name): when a contact has no name, its phone is used.",
          "Under “Deal stages” you choose which Zoho Deal stage matches each stage of your pipeline. “Automatic” uses the stage with the same name.",
          "If the contact is still a Lead in Zoho, sending its deal converts it into a Contact, because in Zoho deals belong to contacts.",
        ],
      },
      {
        heading: "Status and full sync",
        bullets: [
          "Under “Status” you see the last sync, the queued changes, the ones that failed (with “Retry”) and the latest errors.",
          "“Sync everything” sends all your existing contacts and deals, and brings Zoho's if you receive changes. It runs in parts and resumes by itself if interrupted.",
          "Zoho limits each account's daily calls. When the limit is reached, the sync pauses and continues later.",
        ],
      },
      {
        heading: "Disconnect",
        paragraphs: [
          "“Disconnect” stops the sync. Data already sent stays in Zoho and in Whasalia. If Zoho stops accepting the connection, for example because access was revoked, press “Reconnect”.",
        ],
      },
    ],
  },
  "conector-mcp": {
    title: "Use Whasalia from Claude, ChatGPT or Cursor (MCP connector)",
    summary: "Connect your AI assistant to Whasalia to check the inbox, reply to customers or set up your business from the AI's chat, with your same permissions.",
    sections: [
      {
        heading: "Who can use it",
        bullets: [
          "Owners and admins always can.",
          "An agent only if an admin gives them the “MCP connector (Claude, ChatGPT…)” permission in Settings → Members → Permissions. Without it, they don't see the tab and can't pick the business when connecting.",
          "If you take the permission away, the apps that agent connected stop working at once.",
        ],
      },
      {
        heading: "Connect your app",
        steps: [
          "Go to Settings → MCP connector and press “Copy address”.",
          "Add it in your AI assistant (the steps for each one are below).",
          "Sign in to Whasalia when asked, choose the “Business” and press “Allow access”.",
        ],
      },
      {
        heading: "Steps in each app",
        bullets: [
          "Claude (web or desktop): Settings → Connectors → Add custom connector. Paste the address, save and press Connect.",
          "ChatGPT: Settings → Apps & connectors → Create, with developer mode on. Paste the address and pick OAuth as authentication.",
          "Claude Code: run the command shown under “How to connect” in the terminal, then /mcp to sign in.",
          "Cursor, n8n and others: add an HTTP MCP server with the address. If the app can't sign in, an admin creates an API key with the “MCP connector” permission and it's sent as Authorization: Bearer. The key acts as the person who created it.",
        ],
      },
      {
        heading: "What it can and can't do",
        bullets: [
          "Read what you see: inbox, contacts, catalog, appointments, orders and reports.",
          "Create and change what your role allows: contacts, tasks and deals; and if you're an admin, AI agents, FAQs, rules, automations and flows.",
          "Reply to your customers. In the chat these messages show “Sent from” and the app's name, followed by (MCP).",
          "It can't see or change your billing, members or channels, or send broadcasts.",
          "For an agent, the connector only offers what's in the sections they have open, and it can't change AI agents, automations or flows.",
        ],
      },
      {
        heading: "Credits",
        paragraphs: [
          "Reading and configuring are free. Each message sent from the connector uses 1 credit, and whatever already uses credits in Whasalia, such as the AI, follow-ups or reminders, keeps using them.",
        ],
      },
      {
        heading: "See and undo the changes",
        paragraphs: [
          "In Settings → MCP connector, “Changes made by the connector” lists what the connected apps did. Press “Undo” to revert a change; if it was already deleted or changed from the panel, you'll see “It no longer exists: it was deleted or changed from the panel.”. Sent messages can't be undone.",
          "An admin sees and undoes the whole team's changes; an agent, only their own.",
        ],
      },
      {
        heading: "Connected apps",
        paragraphs: [
          "Under “Connected apps” you see each app, who connected it and when it was last used. With “Disconnect”, the app loses access at once; to use it again it must be connected again. An admin sees and can disconnect the whole team's apps; an agent, only their own.",
        ],
      },
    ],
  },
}
