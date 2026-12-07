import type { AppLocale } from '@/i18n/config'
import { MARIAN_PATH } from './meta'

export { AGENTS_BASE, MARIAN_PATH, AGENTS_PAGE_PATHS } from './meta'

// Texts of the AI agents pages. Every claim here is live in the product
// (checked against src/lib/ai, src/lib/assistant and src/lib/mcp). Rules:
// no prices, no credit counts, «créditos» never «tokens», no «Próximamente».

export type Audience = 'owner' | 'team' | 'customer'

export interface Faq {
  q: string
  a: string
}

export interface AgentCard {
  id: string
  name: string
  tagline: string
  does: string[]
  where: string
  who: Audience[]
  /** Page with more detail (path without locale). */
  link?: { href: string; label: string }
}

export interface AgentsHubCopy {
  metaTitle: string
  metaDesc: string
  eyebrow: string
  h1: string
  intro: string
  cta: string
  ctaNote: string
  breadcrumb: string
  audienceLabel: Record<Audience, string>
  whoLabel: string
  whereLabel: string
  listTitle: string
  agents: AgentCard[]
  humanTitle: string
  humanIntro: string
  human: string[]
  creditsTitle: string
  credits: string
  pricingLink: string
  faqTitle: string
  faq: Faq[]
}

export interface Example {
  ask: string
  answer: string
  adminOnly?: boolean
}

export interface MarianCopy {
  metaTitle: string
  metaDesc: string
  eyebrow: string
  h1: string
  intro: string
  avatarAlt: string
  cta: string
  ctaNote: string
  back: string
  breadcrumb: string
  examplesTitle: string
  examplesIntro: string
  adminBadge: string
  examples: Example[]
  benefitsTitle: string
  benefits: { title: string; body: string }[]
  dayTitle: string
  day: { when: string; text: string }[]
  rolesTitle: string
  roles: { title: string; body: string }[]
  customersTitle: string
  customers: string[]
  privacyTitle: string
  privacy: { title: string; body: string }[]
  priceTitle: string
  price: string
  faqTitle: string
  faq: Faq[]
  othersTitle: string
  othersBody: string
  othersLink: string
}

const es: { hub: AgentsHubCopy; marian: MarianCopy } = {
  hub: {
    metaTitle: 'Agentes de IA de Whasalia: quién hace qué en tu negocio',
    metaDesc: 'Todos los agentes de IA de Whasalia: Marian en tu panel, agentes que atienden y venden por WhatsApp, Instagram y Messenger, seguimientos, CRM y el conector MCP.',
    eyebrow: 'Agentes de IA',
    h1: 'Los agentes de IA de Whasalia',
    intro:
      'En Whasalia la IA no es un solo bot: son varios ayudantes, cada uno con su chamba. Unos atienden a tus clientes, otros le ahorran trabajo a tu equipo y Marian te cuenta cómo va el negocio. Aquí ves qué hace cada uno, dónde trabaja y a quién ayuda.',
    cta: 'Crear cuenta gratis',
    ctaNote: 'Plan gratis para siempre, sin tarjeta.',
    breadcrumb: 'Agentes de IA',
    audienceLabel: { owner: 'Dueño del negocio', team: 'Tu equipo', customer: 'Tus clientes' },
    whoLabel: 'Ayuda a',
    whereLabel: 'Dónde trabaja',
    listTitle: 'Cada agente y lo que hace',
    agents: [
      {
        id: 'marian',
        name: 'Marian, tu asistente del panel',
        tagline: 'Le preguntas cómo va tu negocio y te responde con tus datos reales. También hace cambios, siempre con tu confirmación.',
        does: [
          '«¿Cómo va mi día?»: conversaciones, pedidos, ingresos, citas y leads nuevos, comparados con ayer.',
          'Te arma el reporte del día en PDF para descargar.',
          'Resuelve, asigna o etiqueta conversaciones, crea tareas, oportunidades, etiquetas y más, cuando tú lo confirmas.',
          'Solo ve lo que la persona que pregunta puede ver en el panel.',
        ],
        where: 'Dentro del panel de Whasalia, con el botón «Hablar con Marian».',
        who: ['owner', 'team'],
        link: { href: MARIAN_PATH, label: 'Conoce a Marian' },
      },
      {
        id: 'agents',
        name: 'Agentes de atención y ventas',
        tagline: 'Responden a tus clientes al toque, de día y de noche, con la personalidad, el tono y las reglas que tú defines.',
        does: [
          'Leen solos los datos de tu negocio: horarios, servicios, profesionales, catálogo y preguntas frecuentes. Si cambias un precio, usan el nuevo.',
          'Agendan, consultan y reprograman citas; buscan productos y comparten precios y fotos; toman pedidos y dicen en qué estado van.',
          'Atienden solo en tu horario si quieres, con un mensaje para cuando estás cerrado, y contestan en el idioma del cliente.',
          'Plantillas para empezar: recepcionista, vendedor, soporte y asesor inmobiliario. Antes de activarlos los pruebas en la pestaña Probar.',
        ],
        where: 'WhatsApp, Instagram, Messenger, Telegram y el chat de tu web.',
        who: ['customer', 'owner'],
        link: { href: '/ai-automation', label: 'Ver automatización con IA' },
      },
      {
        id: 'router',
        name: 'Recepcionista (enrutador)',
        tagline: 'Entiende qué busca el cliente y lo pasa al agente indicado, que responde en ese mismo momento.',
        does: [
          'Separa ventas, soporte, citas o lo que tú definas, cada tema con su propio agente.',
          'Cualquier agente puede pasarle la conversación a otro cuando el cliente cambia de tema.',
          'También puedes llegar a un agente desde el menú de bienvenida del canal o desde un flujo.',
        ],
        where: 'En los mismos canales que tus agentes.',
        who: ['customer', 'owner'],
      },
      {
        id: 'crm',
        name: 'IA que registra en el CRM',
        tagline: 'Mientras conversa, deja ordenado tu CRM sin que nadie tenga que copiar datos.',
        does: [
          'Guarda el correo, el teléfono y los campos personalizados que da el cliente.',
          'Abre y avanza su oportunidad según lo que significa cada etapa de tu embudo (tú se lo explicas con ✨).',
          'Pone las etiquetas que tú le enseñaste a usar y crea tareas para tu equipo.',
          'En inmobiliarias, completa el perfil del lead (operación, zona, presupuesto) y registra a los propietarios que quieren vender o alquilar.',
        ],
        where: 'En las conversaciones que atiende un agente con «Registrar en el CRM» activo.',
        who: ['owner', 'team'],
        link: { href: '/crm', label: 'Ver el CRM' },
      },
      {
        id: 'followups',
        name: 'Seguimientos con IA',
        tagline: 'Cuando un cliente deja de responder, la IA le escribe un mensaje corto a partir de la conversación, con la voz de tu agente.',
        does: [
          'Se activa cuando el cliente no contesta en el tiempo que eliges y se cancela si vuelve a escribir.',
          'Puedes usarlo solo en las conversaciones que atiende la IA o en las que atiende tu equipo.',
          'Ejemplo listo: un último mensaje antes de que se cierre la ventana de 24 horas de WhatsApp.',
          'Solo se envía si la ventana de mensajería sigue abierta.',
        ],
        where: 'En Seguimientos y como paso de tus automatizaciones.',
        who: ['customer', 'owner'],
      },
      {
        id: 'inbox',
        name: 'Asistente IA de la bandeja',
        tagline: 'Ayuda a tu equipo a entender y responder más rápido cada conversación.',
        does: [
          'Resumen de la conversación: puntos clave, intención del cliente, pendientes y siguiente paso sugerido.',
          'Sugerir respuesta o mejorar tu borrador; tú lo revisas y editas antes de enviar.',
          'Transcribe notas de voz (a pedido o automáticamente), también para que el agente de IA las pueda responder.',
          'Lee con un clic las imágenes y los PDF que manda el cliente, y le describe las imágenes al agente de IA.',
        ],
        where: 'En la bandeja compartida, dentro de cada conversación.',
        who: ['team', 'customer'],
        link: { href: '/shared-team-inbox', label: 'Ver la bandeja compartida' },
      },
      {
        id: 'templates',
        name: 'IA en los botones de tus plantillas',
        tagline: 'Le dices a tu agente qué hacer cuando el cliente presiona cada botón de una plantilla de WhatsApp.',
        does: [
          'Una regla por botón de respuesta rápida: el agente responde por WhatsApp siguiendo esa regla.',
          'No pasa por la revisión de Meta: la cambias aunque la plantilla ya esté aprobada.',
        ],
        where: 'En tus plantillas de WhatsApp, en conversaciones atendidas por un agente de IA.',
        who: ['customer', 'owner'],
      },
      {
        id: 'posts',
        name: 'IA para tus publicaciones',
        tagline: 'Escribe el texto de tus publicaciones y puede armar publicaciones automáticas de tus productos.',
        does: [
          '«Escribir con IA» a partir de tu idea o de un producto, con tus propias indicaciones.',
          'Publicaciones automáticas cuando agregas un producto, cuando vuelve a tener stock o en los días y horas que elijas; puedes pedir aprobarlas antes.',
        ],
        where: 'En Publicaciones, para Facebook, Instagram y tu estado de WhatsApp.',
        who: ['owner'],
      },
      {
        id: 'mcp',
        name: 'Conector MCP para tu propia IA',
        tagline: 'Conecta Claude, ChatGPT, Cursor u otra app compatible con MCP para que trabaje en Whasalia con tus mismos permisos.',
        does: [
          'Lee lo que tú ves: bandeja, contactos, catálogo, citas, pedidos y reportes.',
          'Crea y cambia lo que tu rol permite; los administradores deciden qué personas del equipo pueden usarlo.',
          'Todo queda registrado y muchos cambios se pueden deshacer con un clic.',
        ],
        where: 'En la app de IA que ya usas, conectada desde Configuración → Conector MCP.',
        who: ['owner', 'team'],
        link: { href: '/integrations/mcp', label: 'Ver el conector MCP' },
      },
    ],
    humanTitle: 'Siempre con una persona detrás',
    humanIntro: 'La IA atiende, pero tu equipo nunca pierde el control de la conversación.',
    human: [
      'Si el cliente escribe una de tus palabras clave o pide una persona, el agente deja de responder y pasa el chat a quien elijas: una persona, un grupo o el reparto automático.',
      'Quien queda asignado recibe una notificación; si no hay nadie, el chat aparece en «Atención requerida» y se avisa a los disponibles.',
      'Cuando alguien de tu equipo responde, la IA se pone en pausa en esa conversación.',
      'Cuando alguien comenta en tus publicaciones de Instagram o Facebook, una regla le responde y le escribe por privado; si contesta, la conversación sigue con tu agente de IA o tu equipo.',
    ],
    creditsTitle: '¿Cómo se paga la IA?',
    credits:
      'Las acciones automáticas de la IA usan créditos del plan de tu negocio; atender a mano no cuesta nada. Nunca ves costos de proveedores de IA ni cuentas raras: solo créditos. Marian es gratis con cualquier plan pagado. Revisa el detalle en la página de precios.',
    pricingLink: 'Ver precios',
    faqTitle: 'Preguntas frecuentes',
    faq: [
      {
        q: '¿Los agentes de IA inventan precios u horarios?',
        a: 'Leen los datos de tu negocio directo del sistema: horarios, servicios, catálogo y preguntas frecuentes. Si algo cambia en el panel, usan lo nuevo en la siguiente respuesta. Lo que no está en el sistema lo agregas en su entrenamiento.',
      },
      {
        q: '¿Qué diferencia hay entre Marian y un agente de IA?',
        a: 'Los agentes de IA hablan con tus clientes en tus canales. Marian habla contigo y con tu equipo dentro del panel: te cuenta cómo va el negocio y hace cambios cuando lo confirmas.',
      },
      {
        q: '¿Puedo tener varios agentes?',
        a: 'Sí. Puedes crear varios, cada uno con su nombre, personalidad e instrucciones, asignarlos a distintos canales y usar un recepcionista que pase cada cliente al agente indicado.',
      },
      {
        q: '¿Qué pasa si el cliente quiere hablar con una persona?',
        a: 'El agente pasa la conversación a tu equipo según la configuración que elijas, avisa a quien queda asignado y deja de responder mientras una persona atiende.',
      },
      {
        q: '¿Puedo conectar ChatGPT o Claude a Whasalia?',
        a: 'Sí, con el conector MCP. La app conectada trabaja con los permisos de la persona que la conectó, todo queda registrado y muchos cambios se pueden deshacer.',
      },
    ],
  },
  marian: {
    metaTitle: 'Marian: la asistente con IA dentro de tu panel de Whasalia',
    metaDesc: 'Pregúntale a Marian cómo va tu día, pídele el reporte en PDF o que resuelva tus chats. Usa tus datos reales, respeta tus permisos y siempre pide confirmar.',
    eyebrow: 'Asistente del panel',
    h1: 'Marian, tu asistente dentro de Whasalia',
    intro:
      'Marian vive en tu panel. Le escribes como a una compañera de trabajo y te responde con los datos reales de tu negocio: cómo va el día, qué chats siguen sin respuesta, qué tareas vencen hoy. Y si le pides un cambio, lo deja listo para que tú lo confirmes con un clic.',
    avatarAlt: 'Marian, la asistente de Whasalia',
    cta: 'Probar Whasalia gratis',
    ctaNote: 'Marian está incluida en todos los planes.',
    back: 'Todos los agentes de IA',
    breadcrumb: 'Marian',
    examplesTitle: 'Lo que puedes pedirle',
    examplesIntro: 'Escríbele con tus palabras. Estos son pedidos reales que Marian resuelve con las herramientas del panel:',
    adminBadge: 'Administradores',
    examples: [
      {
        ask: '¿Cómo va mi día?',
        answer: 'Te da lo más importante de hoy comparado con ayer: conversaciones, respondidas y sin responder, pedidos, ingresos, citas y tareas que vencen. Si eres administrador, también los leads nuevos con su origen (anuncio, publicación o enlace).',
      },
      {
        ask: 'Pásame el reporte del día en PDF',
        answer: 'Genera el reporte de hoy y te deja el botón de descarga debajo de su mensaje. Listo para compartir o archivar.',
      },
      {
        ask: '¿Qué conversaciones siguen sin responder?',
        answer: 'Te lista las conversaciones que esperan respuesta para que nadie se quede colgado.',
      },
      {
        ask: 'Resuelve estos chats',
        answer: 'Prepara un cambio por cada conversación y te muestra la lista. Confirmas todos a la vez y te dice cuáles quedaron listos.',
      },
      {
        ask: 'Mis tareas y mis citas de hoy',
        answer: 'Cada persona del equipo ve lo suyo: sus conversaciones pendientes, sus tareas y sus citas.',
      },
      {
        ask: 'Crea la etiqueta «Cliente VIP» y pónsela a Rosa',
        answer: 'Crea la etiqueta y la aplica al contacto, después de que confirmas.',
      },
      {
        ask: 'Arma un embudo de ventas con las etapas Nuevo, Cotizado y Cerrado',
        answer: 'Crea el embudo con sus etapas en un solo paso, sin entrar a la configuración.',
        adminOnly: true,
      },
      {
        ask: 'Agrega a las preguntas frecuentes que hacemos delivery los sábados',
        answer: 'Crea la pregunta frecuente y tus agentes de IA la usan desde la siguiente respuesta a tus clientes.',
        adminOnly: true,
      },
    ],
    benefitsTitle: 'Por qué Marian te ahorra tiempo',
    benefits: [
      {
        title: 'Datos reales, nunca inventados',
        body: 'Cada número sale del sistema en el momento en que preguntas. Si no puede obtener un dato, te lo dice en lugar de adivinar.',
      },
      {
        title: 'Responde y también hace',
        body: 'Asigna y resuelve conversaciones, crea contactos, tareas, oportunidades, etiquetas y respuestas rápidas. Los administradores además crean equipos, productos, embudos y preguntas frecuentes, y ajustan agentes de IA, automatizaciones y flujos.',
      },
      {
        title: 'Sin buscar entre menús',
        body: 'En vez de abrir reportes, filtros y pantallas, preguntas una vez y tienes la respuesta corta, con lo importante en negrita.',
      },
      {
        title: 'Sabe con quién habla',
        body: 'Conoce tu negocio, tu rubro, tu moneda y tu zona horaria, y adapta cada respuesta al rol de quien pregunta.',
      },
      {
        title: 'Cálida y en tu idioma',
        body: 'Habla en español o en inglés, con un trato cercano y profesional. Si le preguntas algo fuera del negocio, te responde breve y te regresa a lo tuyo.',
      },
      {
        title: 'Tus chats guardados',
        body: 'Retoma una conversación anterior desde el historial o empieza una «Nueva conversación» cuando cambias de tema.',
      },
    ],
    dayTitle: 'Un día con Marian',
    day: [
      { when: 'En la mañana', text: '«¿Cómo va mi día?» y en segundos sabes cuántos pedidos, citas y leads nuevos tienes frente a ayer.' },
      { when: 'Al mediodía', text: '«¿Qué chats siguen sin responder? Asígnaselos a Carla.» Revisas la lista, confirmas y listo.' },
      { when: 'En la tarde', text: '«Resuelve las conversaciones que ya se atendieron.» Un solo clic para confirmar todos los cambios.' },
      { when: 'Al cierre', text: '«Pásame el reporte del día en PDF.» Lo descargas y lo compartes con tu socio o tu equipo.' },
    ],
    rolesTitle: 'Para el dueño y para todo el equipo',
    roles: [
      {
        title: 'Dueños y administradores',
        body: 'Ven el negocio completo: ingresos, pedidos, leads por origen, oportunidades abiertas y el trabajo de todo el equipo. Pueden pedirle que configure lo que su rol permite.',
      },
      {
        title: 'Asesores y agentes',
        body: 'Ven sus propios números y su propio trabajo: sus conversaciones, sus tareas y sus citas. Marian les ayuda a organizarse sin enseñarles nada que no les corresponda.',
      },
    ],
    customersTitle: 'Cómo ayuda a tus clientes',
    customers: [
      'Tu equipo detecta al toque los chats sin responder, así que tus clientes esperan menos.',
      'Las preguntas frecuentes y las reglas de tus agentes de IA se actualizan en un mensaje, y tus clientes reciben respuestas más completas.',
      'Las tareas, etiquetas y oportunidades quedan al día, así nadie se olvida de llamar, cotizar o hacer seguimiento.',
    ],
    privacyTitle: 'Privacidad y control',
    privacy: [
      {
        title: 'Solo ve lo que tú puedes ver',
        body: 'Usa los mismos permisos del panel: tu rol, las secciones que tienes visibles, los módulos activos y tu alcance en la bandeja.',
      },
      {
        title: 'Nada cambia sin tu confirmación',
        body: 'Todo lo que cambia datos o envía un mensaje queda pendiente hasta que presionas «Confirmar». Si pides varios cambios, los confirmas todos juntos. La confirmación vence a los pocos minutos y solo vale para ti.',
      },
      {
        title: 'Registro y deshacer',
        body: 'Cada cambio que hace Marian queda registrado. Los administradores lo ven en Configuración → Conector MCP y pueden deshacer muchos cambios con un clic.',
      },
      {
        title: 'Historial privado',
        body: 'Tus conversaciones con Marian solo las ves tú. Se guardan 30 días desde el último mensaje y después se borran solas, y puedes borrarlas antes.',
      },
    ],
    priceTitle: '¿Cuánto cuesta?',
    price:
      'Con cualquier plan pagado, hablar con Marian es gratis e ilimitado. En el plan gratis, cada pregunta descuenta créditos de tu saldo, sin importar cuántos pasos necesite para responder. El reporte del día en PDF es gratis en todos los planes.',
    faqTitle: 'Preguntas frecuentes sobre Marian',
    faq: [
      {
        q: '¿Marian le responde a mis clientes?',
        a: 'No. Marian trabaja contigo y con tu equipo dentro del panel. A tus clientes los atienden tus agentes de IA y tu equipo. Si le pides que envíe un mensaje a un cliente, te lo muestra primero y solo lo envía cuando confirmas.',
      },
      {
        q: '¿Puede ver datos que mi rol no permite?',
        a: 'No. Marian usa los mismos permisos que tienes en el panel. Un asesor ve sus propios números y conversaciones; un administrador ve todo el negocio.',
      },
      {
        q: '¿Puede cambiar algo sin que yo lo sepa?',
        a: 'No. Todo cambio queda pendiente hasta que lo confirmas, y luego queda registrado. Los administradores pueden deshacer muchos cambios desde Configuración → Conector MCP.',
      },
      {
        q: '¿Se guardan mis conversaciones con Marian?',
        a: 'Sí, por 30 días desde el último mensaje, y solo las ves tú. Puedes retomarlas desde el historial, empezar una nueva o borrarlas cuando quieras.',
      },
      {
        q: '¿Cuánto cuesta usar a Marian?',
        a: 'Es gratis e ilimitada con cualquier plan pagado. En el plan gratis, cada pregunta usa créditos de tu saldo. El reporte del día en PDF es gratis siempre.',
      },
    ],
    othersTitle: 'Marian no trabaja sola',
    othersBody: 'Tus agentes de IA atienden a tus clientes, la IA de la bandeja ayuda a tu equipo y los seguimientos recuperan conversaciones. Conoce a todos.',
    othersLink: 'Ver todos los agentes de IA',
  },
}

const en: { hub: AgentsHubCopy; marian: MarianCopy } = {
  hub: {
    metaTitle: "Whasalia's AI agents: who does what in your business",
    metaDesc: 'Every AI agent in Whasalia: Marian in your panel, agents that answer and sell on WhatsApp, Instagram and Messenger, follow-ups, CRM and the MCP connector.',
    eyebrow: 'AI agents',
    h1: "Whasalia's AI agents",
    intro:
      "In Whasalia, AI isn't a single bot: it's a set of helpers, each with its own job. Some answer your customers, others save your team work, and Marian tells you how the business is doing. Here is what each one does, where it works and who it helps.",
    cta: 'Create a free account',
    ctaNote: 'Free-forever plan, no card needed.',
    breadcrumb: 'AI agents',
    audienceLabel: { owner: 'Business owner', team: 'Your team', customer: 'Your customers' },
    whoLabel: 'Helps',
    whereLabel: 'Where it works',
    listTitle: 'Each agent and what it does',
    agents: [
      {
        id: 'marian',
        name: 'Marian, your panel assistant',
        tagline: 'Ask her how your business is doing and she answers with your real data. She also makes changes, always after you confirm.',
        does: [
          '"How is my day going?": conversations, orders, income, bookings and new leads, compared with yesterday.',
          "Builds today's report as a PDF to download.",
          'Resolves, assigns or tags conversations, creates tasks, deals, tags and more, once you confirm.',
          'Only sees what the person asking can see in the panel.',
        ],
        where: 'Inside the Whasalia panel, with the "Talk to Marian" button.',
        who: ['owner', 'team'],
        link: { href: MARIAN_PATH, label: 'Meet Marian' },
      },
      {
        id: 'agents',
        name: 'Customer service and sales agents',
        tagline: 'They answer your customers right away, day and night, with the personality, tone and rules you set.',
        does: [
          'They read your business data on their own: hours, services, staff, catalog and FAQs. Change a price and they use the new one.',
          'They book, check and reschedule appointments; search products and share prices and photos; take orders and tell their status.',
          "They can work only during business hours, with a message for when you're closed, and answer in the customer's language.",
          'Templates to start from: receptionist, sales, support and real estate advisor. You try them in the Test tab before going live.',
        ],
        where: 'WhatsApp, Instagram, Messenger, Telegram and your website chat.',
        who: ['customer', 'owner'],
        link: { href: '/ai-automation', label: 'See AI automation' },
      },
      {
        id: 'router',
        name: 'Receptionist (router)',
        tagline: 'Understands what the customer wants and hands them to the right agent, who answers right then.',
        does: [
          'Splits sales, support, bookings or whatever you define, each topic with its own agent.',
          'Any agent can hand the conversation to another when the customer changes topic.',
          "Agents can also take over from the channel's welcome menu or from a flow.",
        ],
        where: 'On the same channels as your agents.',
        who: ['customer', 'owner'],
      },
      {
        id: 'crm',
        name: 'AI that updates the CRM',
        tagline: 'While it chats, it keeps your CRM in order, so nobody has to copy data by hand.',
        does: [
          'Saves the email, phone and custom fields the customer shares.',
          'Opens and moves their deal forward based on what each pipeline stage means (you explain it with ✨).',
          'Adds the tags you taught it to use and creates tasks for your team.',
          'For real estate, fills in the lead profile (operation, area, budget) and registers owners who want to sell or rent.',
        ],
        where: 'In conversations handled by an agent with "Record in the CRM" on.',
        who: ['owner', 'team'],
        link: { href: '/crm', label: 'See the CRM' },
      },
      {
        id: 'followups',
        name: 'AI follow-ups',
        tagline: "When a customer stops replying, the AI writes a short message from the conversation, in your agent's voice.",
        does: [
          "Fires when the customer doesn't reply within the time you choose and is cancelled if they write again.",
          'Use it only on conversations the AI handles or on those your team handles.',
          "Ready-made example: one last message before WhatsApp's 24-hour window closes.",
          'Only sent while the messaging window is still open.',
        ],
        where: 'In Follow-ups and as a step in your automations.',
        who: ['customer', 'owner'],
      },
      {
        id: 'inbox',
        name: 'Inbox AI assistant',
        tagline: 'Helps your team understand and answer each conversation faster.',
        does: [
          'Conversation summary: key points, customer intent, pending items and a suggested next step.',
          'Suggest a reply or improve your draft; you review and edit it before sending.',
          'Transcribes voice notes (on demand or automatically), also so the AI agent can answer them.',
          'Reads the images and PDFs the customer sends in one click, and describes the images to the AI agent.',
        ],
        where: 'In the shared inbox, inside each conversation.',
        who: ['team', 'customer'],
        link: { href: '/shared-team-inbox', label: 'See the shared inbox' },
      },
      {
        id: 'templates',
        name: 'AI on your template buttons',
        tagline: 'Tell your agent what to do when the customer taps each button of a WhatsApp template.',
        does: [
          'One rule per quick-reply button: the agent answers on WhatsApp following that rule.',
          "It isn't reviewed by Meta: change it even after the template is approved.",
        ],
        where: 'In your WhatsApp templates, in conversations handled by an AI agent.',
        who: ['customer', 'owner'],
      },
      {
        id: 'posts',
        name: 'AI for your posts',
        tagline: 'Writes the text of your posts and can create automatic posts for your products.',
        does: [
          '"Write with AI" from your idea or a product, with your own instructions.',
          'Automatic posts when you add a product, when it is back in stock or on the days and times you choose; you can require approval first.',
        ],
        where: 'In Posts, for Facebook, Instagram and your WhatsApp status.',
        who: ['owner'],
      },
      {
        id: 'mcp',
        name: 'MCP connector for your own AI',
        tagline: 'Connect Claude, ChatGPT, Cursor or another MCP-compatible app so it works in Whasalia with your own permissions.',
        does: [
          'Reads what you see: inbox, contacts, catalog, bookings, orders and reports.',
          'Creates and changes what your role allows; admins decide which team members may use it.',
          'Everything is logged and many changes can be undone in one click.',
        ],
        where: 'In the AI app you already use, connected from Settings → MCP connector.',
        who: ['owner', 'team'],
        link: { href: '/integrations/mcp', label: 'See the MCP connector' },
      },
    ],
    humanTitle: 'Always with a person behind it',
    humanIntro: 'The AI answers, but your team never loses control of the conversation.',
    human: [
      'If the customer writes one of your keywords or asks for a person, the agent stops answering and hands the chat to whoever you choose: a person, a team or automatic assignment.',
      'Whoever is assigned gets a notification; if nobody is, the chat shows up in "Attention required" and everyone available is notified.',
      'When someone on your team replies, the AI pauses on that conversation.',
      'When someone comments on your Instagram or Facebook posts, a rule replies and messages them privately; if they answer, the conversation continues with your AI agent or your team.',
    ],
    creditsTitle: 'How is the AI paid for?',
    credits:
      "The AI's automatic actions use credits from your business's plan; answering by hand costs nothing. You never see AI provider costs or odd units: only credits. Marian is free with any paid plan. See the details on the pricing page.",
    pricingLink: 'See pricing',
    faqTitle: 'Frequently asked questions',
    faq: [
      {
        q: 'Do the AI agents make up prices or hours?',
        a: "They read your business data straight from the system: hours, services, catalog and FAQs. If something changes in the panel, they use the new data in their next answer. Anything that isn't in the system goes in their training.",
      },
      {
        q: "What's the difference between Marian and an AI agent?",
        a: 'AI agents talk to your customers on your channels. Marian talks to you and your team inside the panel: she tells you how the business is doing and makes changes once you confirm.',
      },
      {
        q: 'Can I have several agents?',
        a: 'Yes. Create several, each with its own name, personality and instructions, assign them to different channels and use a receptionist that hands each customer to the right agent.',
      },
      {
        q: 'What if the customer wants to talk to a person?',
        a: 'The agent hands the conversation to your team the way you set it up, notifies whoever is assigned and stops answering while a person takes over.',
      },
      {
        q: 'Can I connect ChatGPT or Claude to Whasalia?',
        a: 'Yes, with the MCP connector. The connected app works with the permissions of the person who connected it, everything is logged and many changes can be undone.',
      },
    ],
  },
  marian: {
    metaTitle: 'Marian: the AI assistant inside your Whasalia panel',
    metaDesc: "Ask Marian how your day is going, get the PDF report or have her resolve your chats. Real data, your permissions, and she always asks before changing anything.",
    eyebrow: 'Panel assistant',
    h1: 'Marian, your assistant inside Whasalia',
    intro:
      "Marian lives in your panel. Write to her like you would to a coworker and she answers with your business's real data: how the day is going, which chats are still waiting, which tasks are due today. And if you ask for a change, she gets it ready for you to confirm in one click.",
    avatarAlt: "Marian, Whasalia's assistant",
    cta: 'Try Whasalia for free',
    ctaNote: 'Marian is included in every plan.',
    back: 'All AI agents',
    breadcrumb: 'Marian',
    examplesTitle: 'What you can ask her',
    examplesIntro: 'Write in your own words. These are real requests Marian handles with the panel tools:',
    adminBadge: 'Admins',
    examples: [
      {
        ask: 'How is my day going?',
        answer: "Today's highlights compared with yesterday: conversations, answered and unanswered, orders, income, bookings and tasks due. Admins also get new leads with their origin (ad, post or link).",
      },
      {
        ask: "Send me today's report as a PDF",
        answer: "Builds today's report and leaves a download button under her message. Ready to share or file.",
      },
      {
        ask: 'Which conversations are still unanswered?',
        answer: 'Lists the conversations waiting for a reply so nobody is left hanging.',
      },
      {
        ask: 'Resolve these chats',
        answer: 'Prepares one change per conversation and shows you the list. You confirm them all at once and she tells you which ones are done.',
      },
      {
        ask: 'My tasks and bookings for today',
        answer: 'Each team member sees their own: their pending conversations, their tasks and their bookings.',
      },
      {
        ask: 'Create the "VIP customer" tag and add it to Rosa',
        answer: 'Creates the tag and applies it to the contact, after you confirm.',
      },
      {
        ask: 'Set up a sales pipeline with the stages New, Quoted and Closed',
        answer: 'Creates the pipeline with its stages in one step, without opening the settings.',
        adminOnly: true,
      },
      {
        ask: 'Add to the FAQs that we deliver on Saturdays',
        answer: 'Creates the FAQ and your AI agents use it from their next answer to your customers.',
        adminOnly: true,
      },
    ],
    benefitsTitle: 'Why Marian saves you time',
    benefits: [
      {
        title: 'Real data, never made up',
        body: "Every number comes from the system the moment you ask. If she can't get something, she tells you instead of guessing.",
      },
      {
        title: 'She answers and she acts',
        body: 'Assigns and resolves conversations, creates contacts, tasks, deals, tags and quick replies. Admins also create teams, products, pipelines and FAQs, and adjust AI agents, automations and flows.',
      },
      {
        title: 'No digging through menus',
        body: 'Instead of opening reports, filters and screens, you ask once and get a short answer with the key figures in bold.',
      },
      {
        title: "She knows who she's talking to",
        body: "She knows your business, industry, currency and time zone, and tailors every answer to the role of whoever asks.",
      },
      {
        title: 'Warm and in your language',
        body: "She speaks Spanish or English, friendly and professional. Ask her something unrelated and she'll answer briefly and bring you back to business.",
      },
      {
        title: 'Your chats, saved',
        body: 'Pick up an earlier conversation from the history or start a "New conversation" when you switch topics.',
      },
    ],
    dayTitle: 'A day with Marian',
    day: [
      { when: 'Morning', text: '"How is my day going?" and in seconds you know your orders, bookings and new leads versus yesterday.' },
      { when: 'Midday', text: '"Which chats are still unanswered? Assign them to Carla." You review the list, confirm, done.' },
      { when: 'Afternoon', text: '"Resolve the conversations that were already handled." One click confirms every change.' },
      { when: 'Closing time', text: '"Send me today\'s report as a PDF." Download it and share it with your partner or team.' },
    ],
    rolesTitle: 'For the owner and the whole team',
    roles: [
      {
        title: 'Owners and admins',
        body: "See the whole business: income, orders, leads by origin, open deals and the whole team's work. They can ask her to set up whatever their role allows.",
      },
      {
        title: 'Advisors and agents',
        body: "See their own numbers and their own work: their conversations, tasks and bookings. Marian helps them stay organized without showing them anything that isn't theirs.",
      },
    ],
    customersTitle: 'How she helps your customers',
    customers: [
      'Your team spots unanswered chats right away, so your customers wait less.',
      "Your AI agents' FAQs and rules are updated in one message, so your customers get more complete answers.",
      'Tasks, tags and deals stay up to date, so nobody forgets to call back, send a quote or follow up.',
    ],
    privacyTitle: 'Privacy and control',
    privacy: [
      {
        title: 'She only sees what you can see',
        body: 'She uses the same permissions as the panel: your role, the sections visible to you, the active modules and your inbox scope.',
      },
      {
        title: 'Nothing changes without your confirmation',
        body: 'Anything that changes data or sends a message waits until you press "Confirm". Ask for several changes and you confirm them all together. The confirmation expires after a few minutes and only works for you.',
      },
      {
        title: 'Log and undo',
        body: "Every change Marian makes is logged. Admins see it in Settings → MCP connector and can undo many changes in one click.",
      },
      {
        title: 'Private history',
        body: 'Only you see your conversations with Marian. They are kept for 30 days after the last message and then deleted automatically, and you can delete them sooner.',
      },
    ],
    priceTitle: 'How much does it cost?',
    price:
      "With any paid plan, talking to Marian is free and unlimited. On the free plan, each question uses credits from your balance, however many steps she needs to answer. Today's PDF report is free on every plan.",
    faqTitle: 'Frequently asked questions about Marian',
    faq: [
      {
        q: 'Does Marian answer my customers?',
        a: 'No. Marian works with you and your team inside the panel. Your customers are handled by your AI agents and your team. If you ask her to send a message to a customer, she shows it to you first and only sends it once you confirm.',
      },
      {
        q: "Can she see data my role doesn't allow?",
        a: 'No. Marian uses the same permissions you have in the panel. An advisor sees their own numbers and conversations; an admin sees the whole business.',
      },
      {
        q: 'Can she change something without me knowing?',
        a: 'No. Every change waits until you confirm it, and is then logged. Admins can undo many changes from Settings → MCP connector.',
      },
      {
        q: 'Are my conversations with Marian saved?',
        a: 'Yes, for 30 days after the last message, and only you can see them. Pick them up from the history, start a new one or delete them whenever you want.',
      },
      {
        q: 'How much does Marian cost?',
        a: "She's free and unlimited with any paid plan. On the free plan, each question uses credits from your balance. Today's PDF report is always free.",
      },
    ],
    othersTitle: "Marian doesn't work alone",
    othersBody: 'Your AI agents answer your customers, the inbox AI helps your team and follow-ups win conversations back. Meet them all.',
    othersLink: 'See all AI agents',
  },
}

export const AGENTS_COPY: Record<AppLocale, { hub: AgentsHubCopy; marian: MarianCopy }> = { es, en }
