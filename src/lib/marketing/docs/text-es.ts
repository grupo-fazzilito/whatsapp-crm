import type { GlossaryText, HelpText } from './types'

export const GLOSSARY_ES: Record<string, GlossaryText> = {
  // Canales
  "whatsapp-business-api": {
    term: "WhatsApp Business API",
    short: "La conexión oficial de Meta para que un negocio atienda WhatsApp desde un sistema, con varias personas y con automatización.",
    body: [
      "La WhatsApp Business API es la forma oficial que ofrece Meta para conectar un número de WhatsApp a un software. A diferencia de la app del celular, permite que varias personas atiendan el mismo número, que una IA responda y que se envíen plantillas aprobadas.",
      "Whasalia se conecta solo por la API oficial de Meta (Cloud API), con el registro integrado de Meta dentro del panel. No usa WhatsApp Web ni apps no oficiales, así que el número no corre riesgo de bloqueo por eso.",
      "Para un negocio significa atender en equipo sin compartir un celular, guardar todo el historial en el CRM y medir los tiempos de respuesta.",
    ],
  },
  "cloud-api": {
    term: "Cloud API",
    short: "La versión de la WhatsApp Business API que Meta aloja en sus servidores; es la que usa Whasalia para conectar tu número.",
    body: [
      "La Cloud API es la WhatsApp Business API alojada por Meta. El negocio no instala servidores: Meta recibe y entrega los mensajes, y el software (en este caso Whasalia) los muestra y los responde.",
      "En Whasalia, todos los números de WhatsApp se conectan por Cloud API, ya sea en coexistencia con la app WhatsApp Business o como número solo API. En la pantalla de conexión la opción se llama «Solo API de WhatsApp (Cloud API)».",
      "Al ser la vía oficial, tienes las funciones de la API (plantillas, difusiones, botones) y las reglas de Meta, como la ventana de 24 horas.",
    ],
  },
  coexistencia: {
    term: "Coexistencia",
    short: "Usar el mismo número de WhatsApp a la vez en la app WhatsApp Business del celular y en Whasalia.",
    body: [
      "La coexistencia es una modalidad oficial de Meta: el número que ya usas en la app WhatsApp Business sigue funcionando en el celular y además queda conectado a la API. Al conectar, Meta te pide escanear un código QR desde la app WhatsApp Business.",
      "En Whasalia la eliges en Canales → Conectar canal → WhatsApp → «Coexistencia: app WhatsApp Business + Whasalia». Lo que respondes desde el celular aparece en la bandeja como «Enviado desde el celular», y en ese chat el agente de IA se pausa para no interrumpirte. Puedes traer tus contactos y el historial de chats (hasta 6 meses).",
      "Tiene límites de Meta: necesitas la app WhatsApp Business 2.24.17 o superior, debes abrir la app en el celular al menos una vez cada 14 días y las llamadas de WhatsApp siguen llegando al celular, no a Whasalia. Es ideal si no quieres cambiar de número.",
    ],
  },
  "registro-integrado": {
    term: "Registro integrado (Embedded Signup)",
    short: "La ventana oficial de Meta que conecta tu número de WhatsApp a Whasalia en minutos, sin trámites técnicos.",
    body: [
      "El registro integrado, o Embedded Signup, es el proceso de Meta para que un negocio conecte su número a un proveedor de la API desde la web del proveedor. Inicias sesión con Facebook, eliges o creas tu cuenta de WhatsApp Business y confirmas el número.",
      "En Whasalia empieza con el botón «Conectar WhatsApp»: se abre una ventana de Meta y, al terminar, el número aparece en Canales. Sirve tanto para coexistencia como para un número solo API.",
      "Evita copiar claves técnicas o configurar webhooks a mano. Existe una configuración manual para casos avanzados, pero la mayoría de negocios no la necesita.",
    ],
  },
  "numero-solo-api": {
    term: "Número solo API",
    short: "Un número de WhatsApp que funciona solo a través de Whasalia, sin la app en el celular, verificado con un código por SMS o llamada.",
    body: [
      "Un número solo API está registrado directamente en la API de WhatsApp. No se usa en la app del celular: todo el equipo y la IA atienden desde el sistema.",
      "En Whasalia lo eliges como «Solo API de WhatsApp (Cloud API)». Tienes que recibir un SMS o una llamada en ese número para verificarlo. Si el número ya está en WhatsApp, primero debes eliminar esa cuenta en la app, y el historial del celular no se trae.",
      "A cambio, recibes y contestas llamadas de WhatsApp desde la bandeja, tienes mayor capacidad de envío y no dependes de un celular. Es lo recomendado para equipos o para un número nuevo.",
    ],
  },
  "ventana-de-24-horas": {
    term: "Ventana de 24 horas",
    short: "El plazo en que puedes escribir mensajes libres a un cliente: hasta 24 horas después de su último mensaje.",
    body: [
      "WhatsApp, Instagram y Messenger solo permiten mensajes libres hasta 24 horas después del último mensaje del cliente. Pasado ese plazo, en WhatsApp solo puedes escribirle con una plantilla aprobada por Meta.",
      "Whasalia te avisa en la conversación cuando la ventana venció («Ventana vencida: usa una plantilla») y te deja elegir una plantilla con «Enviar plantilla». Los seguimientos automáticos pueden programarse para escribir antes de que cierre la ventana.",
      "Conocer la ventana evita mensajes que no se entregan y te ayuda a planear tus seguimientos.",
    ],
  },
  "chat-web": {
    term: "Chat web",
    short: "Un chat flotante que pones en tu sitio web; los mensajes llegan a la misma bandeja que WhatsApp e Instagram.",
    body: [
      "El chat web (o widget de chat) es una burbuja en la esquina de tu página donde los visitantes te escriben sin salir del sitio.",
      "En Whasalia lo creas en Canales → Conectar canal → Chat web. Eliges título, color, mensaje de bienvenida, posición, los sitios permitidos y qué datos pedir antes de chatear (nombre, correo, teléfono). Al final copias un código y lo pegas antes de </body> en tu web.",
      "Las conversaciones del chat web llegan a la bandeja compartida y un agente de IA puede atenderlas igual que en los demás canales.",
    ],
  },
  "instagram-y-messenger": {
    term: "Instagram y Messenger",
    short: "Los mensajes directos de tu cuenta profesional de Instagram y de tu página de Facebook, conectados juntos con Facebook y atendidos en la bandeja de Whasalia.",
    body: [
      "Instagram Direct y Messenger son los mensajes privados de Instagram y de las páginas de Facebook. Ambos se conectan con la API oficial de Meta.",
      "En Whasalia los dos se conectan con el mismo botón, «Continuar con Facebook»: en «Elige qué conectar» marcas las páginas (Messenger) y las cuentas de Instagram vinculadas a ellas, y pulsas «Conectar seleccionados». Cada página y cada cuenta de Instagram queda como un canal aparte, con su propio agente de IA.",
      "Así atiendes Instagram y Facebook junto a WhatsApp y Telegram, con el mismo equipo, los mismos agentes de IA y las respuestas automáticas a comentarios.",
    ],
  },
  "instagram-direct": {
    term: "Instagram Direct",
    short: "Los mensajes directos de tu cuenta profesional de Instagram, atendidos en la bandeja de Whasalia.",
    body: [
      "Instagram Direct es la bandeja de mensajes privados de Instagram. Una empresa puede conectarla a un sistema con la API oficial de Meta, si la cuenta es profesional y está vinculada a una página de Facebook.",
      "En Whasalia la conectas en Canales → Conectar canal → Instagram, con «Continuar con Facebook». Antes, en la app de Instagram, activa «Permitir acceso a los mensajes». Recibes textos, fotos, videos, audios y reacciones, y respondes desde la bandeja con tu equipo o un agente de IA.",
      "Puedes responder con mensajes libres hasta 24 horas después del último mensaje del cliente. Instagram no tiene plantillas: pasado ese plazo, debes esperar a que el cliente vuelva a escribir.",
    ],
  },
  messenger: {
    term: "Messenger",
    short: "Los mensajes privados de tu página de Facebook, atendidos en la bandeja de Whasalia.",
    body: [
      "Messenger es el chat de Facebook. Cuando alguien le escribe a tu página, el mensaje llega por Messenger. Se conecta a un sistema con la API oficial de Meta.",
      "En Whasalia lo conectas en Canales → Conectar canal → Messenger, con «Continuar con Facebook»: eliges las páginas que administras y pulsas «Conectar seleccionados». Cada página es un canal con su propio agente de IA.",
      "Como en Instagram, puedes responder con mensajes libres hasta 24 horas después del último mensaje del cliente. También puedes responder solo los comentarios de tus publicaciones de Facebook y escribirle por privado a quien comentó.",
    ],
  },
  "bot-de-telegram": {
    term: "Bot de Telegram",
    short: "Un bot de Telegram de tu negocio conectado a Whasalia para recibir y responder mensajes desde la bandeja.",
    body: [
      "Telegram permite crear bots gratis con @BotFather. Cada bot tiene un enlace (t.me/…) que tus clientes abren para escribirte.",
      "En Whasalia lo conectas en Canales → Conectar canal → Telegram: creas el bot en @BotFather, copias el token que te da, lo pegas en «Token del bot» y pulsas «Conectar». Recibes textos, fotos, audios, documentos y más, y respondes desde la bandeja con tu equipo o un agente de IA. Con Telegram Premium también puedes contestar los chats de tu cuenta personal a través del bot (Telegram Business).",
      "Es un canal sin aprobaciones, sin costo por mensaje y sin ventana de 24 horas. Eso sí, un bot no puede escribir primero: el cliente debe abrir el bot y escribirle.",
    ],
  },
  "tiktok": {
    term: "TikTok",
    short: "La conexión oficial de tu cuenta de TikTok Business con Whasalia para leer y responder los comentarios de tus videos.",
    body: [
      "Whasalia se conecta con la API oficial de TikTok. Conectas tu cuenta en Canales → Conectar canal → TikTok → «Continuar con TikTok», inicias sesión en TikTok y autorizas a Whasalia. Solo se pueden conectar cuentas de empresa (Business).",
      "Con la cuenta conectada ves los comentarios de tus videos en Automatizaciones → Comentarios → «Comentarios de tus publicaciones», los respondes como tu cuenta, los ocultas y creas reglas que responden solas: gratis con texto fijo o con IA usando créditos.",
      "Los mensajes directos de TikTok dependen de que TikTok habilite su API de mensajes para Whasalia; por ahora se trabaja con los comentarios.",
    ],
  },
  "telegram-business": {
    term: "Telegram Business",
    short: "La función de Telegram Premium que deja que tu bot conteste los chats de tu cuenta personal de Telegram.",
    body: [
      "Telegram Business es parte de Telegram Premium. Permite conectar un bot a tu cuenta personal para que atienda tus chats en tu nombre.",
      "En Whasalia activas Business Mode en @BotFather y luego, en Telegram, vas a Ajustes → Telegram Business → Chatbots y agregas tu bot. Tus chats llegan a la bandeja como un canal aparte llamado «Cuenta personal» y las respuestas salen con tu nombre. Lo que escribes desde el celular también se ve en la bandeja y pausa a la IA en ese chat.",
      "La cuenta personal cuenta como una segunda cuenta de Telegram, así que necesitas el plan mensual. El bot solo ve los mensajes nuevos, no los chats anteriores.",
    ],
  },
  "menu-de-bienvenida": {
    term: "Menú de bienvenida",
    short: "Las opciones que recibe un cliente al escribir por primera vez a un canal, para que lo atienda el agente de IA o la persona correcta.",
    body: [
      "Un menú de bienvenida pregunta al cliente qué busca (por ejemplo Productos, Soporte o Citas) antes de atenderlo. Así cada caso llega a quien corresponde.",
      "En Whasalia se configura por canal: en Canales, en la tarjeta del canal, pulsa «Configurar» en «Menú de bienvenida». Escribes la pregunta y hasta 10 opciones, y para cada una eliges quién la atiende: un agente de IA o tu equipo humano. En WhatsApp, hasta 3 opciones se envían como botones y de 4 a 10, como lista. En Telegram se envían como botones. En Instagram, Messenger y el chat web se adapta como respuestas rápidas o menú numerado.",
      "Si está activo, el menú tiene prioridad sobre el agente del canal en las conversaciones nuevas.",
    ],
  },
  // Bandeja
  "bandeja-compartida": {
    term: "Bandeja compartida",
    short: "Una sola bandeja donde todo tu equipo atiende los mensajes de WhatsApp, Instagram, Messenger, Telegram y el chat web.",
    body: [
      "Una bandeja compartida (shared inbox) junta las conversaciones de varios canales en un solo lugar y permite que varias personas las atiendan sin compartir celulares ni contraseñas.",
      "En Whasalia es la sección Bandeja. Tiene vistas (Todas, Mías, Sin asignar, Atención, Pospuestas, Resueltas), filtros por etiqueta y prioridad, asignación, transferencias, notas internas, menciones, respuestas rápidas y aviso de quién está viendo o escribiendo cada chat.",
      "Con una bandeja compartida ningún cliente se queda sin respuesta, se sabe quién atiende cada caso y se puede medir el trabajo del equipo.",
    ],
  },
  conversacion: {
    term: "Conversación",
    short: "El chat con un cliente en un canal; en Whasalia puede estar abierta, pendiente o resuelta, y también pospuesta.",
    body: [
      "Una conversación es el hilo de mensajes entre tu negocio y un cliente en un canal. Además de los mensajes, guarda quién la atiende, sus etiquetas y su historial de eventos.",
      "En Whasalia tiene tres estados: Abierta (en atención), Pendiente (abierta pero en espera) y Resuelta. Al resolverla puedes elegir un motivo de cierre. Si el cliente vuelve a escribir, se reabre sola. También puedes posponerla hasta una fecha o marcarla como no leída.",
      "Los estados ordenan el trabajo del día y alimentan los reportes: cuántas se resolvieron, por qué y en cuánto tiempo.",
    ],
  },
  asignacion: {
    term: "Asignación",
    short: "Indicar qué persona del equipo atiende una conversación.",
    body: [
      "Asignar una conversación es darle un responsable. Evita que dos personas respondan lo mismo o que nadie responda.",
      "En Whasalia puedes asignar a mano, tomar un chat, asignar varios a la vez con las acciones masivas o activar la asignación automática por turnos. Cuando un chat está asignado a otra persona, los demás deben pedir acceso para escribir.",
      "La asignación también define qué ve cada agente si su alcance de bandeja es «Solo las asignadas a él/ella».",
    ],
  },
  transferencia: {
    term: "Transferencia",
    short: "Pasar una conversación a otra persona o a un grupo de atención, con un motivo opcional.",
    body: [
      "Transferir es entregar un caso a quien puede resolverlo mejor, por ejemplo de ventas a soporte.",
      "En Whasalia usas el botón «Transferir» de la conversación, eliges «Persona» o «Equipo» y puedes escribir un motivo. Si transfieres a un grupo sin elegir persona, se asigna al siguiente miembro disponible por turnos; si nadie está disponible, queda en el grupo sin asignar. Quien la recibe tiene una notificación.",
      "El historial de la conversación muestra quién transfirió y a quién, así no se pierde el contexto.",
    ],
  },
  "nota-interna": {
    term: "Nota interna",
    short: "Un mensaje dentro de la conversación que solo ve tu equipo; el cliente nunca lo recibe.",
    body: [
      "Las notas internas sirven para dejar contexto, pedir ayuda o registrar acuerdos sin que el cliente lo vea.",
      "En Whasalia cambias la caja de respuesta de «Responder» a «Nota interna» y pulsas «Guardar nota». Puedes mencionar a un compañero con @. Dejar una nota nunca requiere pedir acceso, aunque el chat esté asignado a otra persona.",
      "Las notas quedan en el historial y se pueden incluir en el respaldo, así el siguiente que atienda sabe qué pasó.",
    ],
  },
  mencion: {
    term: "Mención",
    short: "Escribir @ y el nombre de un compañero en una nota interna para avisarle.",
    body: [
      "Una mención llama la atención de una persona concreta del equipo dentro de un chat.",
      "En Whasalia escribes @ en una nota interna y eliges al compañero. Recibe una notificación y puede abrir la conversación desde la campana o desde la página de notificaciones.",
      "Es la forma rápida de pedir una segunda opinión sin salir de la conversación ni usar otro chat interno.",
    ],
  },
  "deteccion-de-colisiones": {
    term: "Detección de colisiones",
    short: "Avisos en vivo de quién está viendo o escribiendo en un chat, y control de acceso para no responder dos veces.",
    body: [
      "En una bandeja compartida, una colisión es cuando dos personas responden al mismo cliente a la vez. La detección de colisiones lo evita mostrando la presencia de cada uno.",
      "En Whasalia ves avisos como «Ana está viendo» o «Ana está escribiendo…». Si el chat está asignado a otra persona, aparece «Pedir acceso para escribir» y la persona asignada elige «Permitir» o «Rechazar». Los administradores y el propietario pueden «Entrar sin pedir» y se avisa a la persona asignada. Si la persona asignada está marcada como no disponible, quien pide entra directo.",
      "Las notas internas nunca necesitan acceso, y al reasignar el chat se cierran los accesos anteriores. Así el cliente recibe una sola respuesta y cada caso tiene un responsable claro.",
    ],
  },
  posponer: {
    term: "Posponer",
    short: "Sacar una conversación de la bandeja hasta una fecha y hora; vuelve sola o antes si el cliente escribe.",
    body: [
      "Posponer (snooze) sirve para chats que no puedes resolver ahora, por ejemplo cuando esperas un dato o una fecha.",
      "En Whasalia pulsas «Posponer» y eliges En 1 hora, En 3 horas, Mañana a las 9:00, El lunes a las 9:00 o «Fecha y hora». La conversación pasa a la vista Pospuestas y vuelve a la bandeja con un aviso a esa hora. Si el cliente escribe antes, vuelve en el acto. Con «Reactivar ahora» la traes cuando quieras.",
      "Mantiene la bandeja limpia sin olvidar pendientes. Las conversaciones pospuestas nunca se cierran por inactividad.",
    ],
  },
  "motivo-de-cierre": {
    term: "Motivo de cierre",
    short: "La razón que se elige al resolver una conversación, por ejemplo «Pedido entregado»; Reportes cuenta cada motivo.",
    body: [
      "Un motivo de cierre clasifica por qué terminó cada atención: venta cerrada, consulta resuelta, spam, sin respuesta del cliente, etc.",
      "En Whasalia los administradores (y los agentes con el permiso «Grupos») crean la lista en Ajustes → Grupos de atención → Motivos de cierre. Al pulsar «Resolver», la persona elige uno en «¿Por qué se resuelve?» o «Resolver sin motivo». El cierre automático usa el motivo «Sin respuesta del cliente».",
      "En Reportes ves cuántas veces se usó cada motivo en el periodo, lo que muestra en qué se va el tiempo del equipo.",
    ],
  },
  "cierre-automatico": {
    term: "Cierre automático",
    short: "Resolver solas las conversaciones en las que el cliente no respondió después de un tiempo que eliges.",
    body: [
      "El cierre automático evita que la bandeja se llene de chats que ya no esperan nada del negocio.",
      "En Whasalia un administrador, o un agente con el permiso «Grupos», lo activa en Ajustes → Grupos de atención → «Cerrar chats inactivos», eligiendo 6, 12, 24, 48 o 72 horas, o 7 días. Viene apagado. Solo se cierran los chats donde el negocio escribió último y el cliente no contestó; si el cliente escribió último, nunca se cierran. Las conversaciones pospuestas tampoco.",
      "Se resuelven con el motivo «Sin respuesta del cliente» y el historial indica que se resolvió sola. Si el cliente vuelve a escribir, el chat se reabre.",
    ],
  },
  "acciones-masivas": {
    term: "Acciones masivas",
    short: "Cambiar varias conversaciones a la vez: asignar, transferir a un grupo, etiquetar, cambiar estado, resolver o marcar como leídas.",
    body: [
      "Las acciones masivas ahorran tiempo cuando hay que ordenar muchos chats, por ejemplo después de una campaña.",
      "En Whasalia pulsas «Seleccionar» en la bandeja, marcas las conversaciones (o «Seleccionar las N») y eliges: Asignar, Quitar asignación, Transferir a grupo, Etiquetar, Estado, Resolver, Marcar no leídas o Marcar leídas.",
      "Al etiquetar varios chats, la etiqueta también queda en el cliente de cada uno. Al terminar ves cuántas se actualizaron. Si alguna no se pudo cambiar, se indica.",
    ],
  },
  "firma-del-agente": {
    term: "Firma del agente",
    short: "El nombre de quien atiende al inicio de cada respuesta, para que el cliente sepa con quién habla.",
    body: [
      "Firmar las respuestas da un trato más personal y deja claro qué persona está atendiendo.",
      "En Whasalia un administrador, o un agente con el permiso «Grupos», elige en Ajustes → Grupos de atención → Firma del agente: No firmar, Con el nombre (Ana:) o Con nombre y apellido (Ana Pérez:). Viene apagada. El cliente ve el nombre en negrita arriba del mensaje. Cada agente puede apagar la firma en un mensaje con el botón «Firmar como…» de la caja de respuesta.",
      "No se firman los mensajes de la IA ni las plantillas. Se usa el nombre del perfil de cada persona.",
    ],
  },
  "encuesta-de-satisfaccion": {
    term: "Encuesta de satisfacción (CSAT)",
    short: "Una pregunta que recibe el cliente al resolver su chat para calificar la atención del 1 al 5.",
    body: [
      "CSAT (Customer Satisfaction) mide qué tan satisfechos quedan tus clientes después de cada atención.",
      "En Whasalia es gratis y viene apagada. Un administrador, o un agente con el permiso «Grupos», la activa en Ajustes → Grupos de atención → Encuesta de satisfacción → «Enviar la encuesta al resolver», y puede cambiar la pregunta. El cliente responde tocando una opción del 1 al 5 o escribiendo el número. Solo se envía si el cliente escribió en las últimas 24 horas, y no se envía si solo respondió la IA o si el motivo de cierre es spam.",
      "Los resultados salen en Reportes y en el reporte PDF. Se consideran satisfechos quienes calificaron 4 o 5.",
    ],
  },
  "respuestas-rapidas": {
    term: "Respuestas rápidas",
    short: "Mensajes guardados con un atajo que insertas escribiendo / en el chat.",
    body: [
      "Las respuestas rápidas evitan escribir lo mismo muchas veces: horarios, medios de pago, saludos.",
      "En Whasalia las creas en Ajustes → Respuestas rápidas con «Nueva respuesta»: un atajo, un título, el mensaje y hasta algunos archivos. Puedes usar variables como {nombre}, {negocio}, {agente} y {fecha}. En el chat escribes / y el atajo. Cada miembro crea las suyas; los administradores pueden compartirlas con todo el equipo.",
      "Dan respuestas más rápidas y consistentes. Son distintas de las plantillas de WhatsApp: no necesitan aprobación de Meta, pero solo se envían dentro de la ventana de 24 horas.",
    ],
  },
  // Equipo
  roles: {
    term: "Roles",
    short: "Propietario, Administrador y Agente: definen qué puede hacer cada persona en Whasalia.",
    body: [
      "Un rol agrupa permisos. En Whasalia hay tres: Propietario, Administrador y Agente. Quien crea el negocio queda como propietario, y puede haber más de uno.",
      "Los agentes atienden chats; los administradores además configuran el negocio, conectan canales, ven todas las conversaciones y manejan Facturación, Miembros, Integraciones y Respaldo. A cada agente le eliges qué secciones ve, qué conversaciones ve en la bandeja y si puede ver el teléfono y el correo de los clientes.",
      "Los usuarios son ilimitados en todos los planes y no se cobra por persona, así que puedes invitar a todo tu equipo con el rol que le corresponda.",
    ],
  },
  "grupo-de-atencion": {
    term: "Grupo de atención (equipo)",
    short: "Un grupo de personas del equipo, como Ventas o Soporte, para transferirle conversaciones y repartirlas automáticamente.",
    body: [
      "Un grupo de atención (también llamado equipo) junta a las personas que atienden un mismo tipo de consulta.",
      "En Whasalia los creas en Ajustes → Grupos de atención con «Nuevo grupo», con un nombre y sus miembros. Luego puedes transferir chats a un grupo, elegir el grupo que recibe la asignación automática y limitar a un agente a ver solo las conversaciones de sus grupos.",
      "Ordena la atención por áreas y permite medir cada una. No tiene que ver con las citas ni con Google Calendar.",
    ],
  },
  "asignacion-automatica": {
    term: "Asignación automática por turnos",
    short: "Repartir solo las conversaciones nuevas entre las personas disponibles, por turnos (round-robin) o a quien tenga menos chats abiertos.",
    body: [
      "La asignación automática reparte el trabajo sin que nadie tenga que hacerlo a mano. La modalidad por turnos (round-robin) da cada chat nuevo a la siguiente persona de la lista.",
      "En Whasalia un administrador la activa en Ajustes → Grupos de atención → Asignación automática. Elige el modo («Por turnos (round robin)» o «Al que tenga menos conversaciones abiertas») y el grupo que recibe las conversaciones. Se asigna cuando una conversación nueva recibe su primer mensaje y ningún agente de IA la atiende, o cuando la IA la pasa a una persona. Primero recibe quien lleva más tiempo sin una asignación.",
      "Solo reciben chats las personas marcadas como disponibles. Así la carga se reparte de forma justa y los clientes reciben respuesta antes.",
    ],
  },
  "alcance-de-bandeja": {
    term: "Alcance de bandeja",
    short: "Qué conversaciones ve un agente en la bandeja: todas, solo las asignadas a él o las de sus grupos.",
    body: [
      "El alcance de bandeja limita lo que cada agente ve, para que se concentre en lo suyo o para proteger información.",
      "En Whasalia se define en Ajustes → Miembros → Permisos, en «Qué conversaciones ve en la Bandeja»: Todas las conversaciones, Solo las asignadas a él/ella, o Las de sus grupos (y las asignadas a él/ella). También aplica a contadores, búsqueda, notificaciones y el Conector MCP. Se elige cuando la persona ya se unió al negocio, no al invitarla.",
      "Los administradores siempre ven todas las conversaciones.",
    ],
  },
  "secciones-visibles": {
    term: "Secciones visibles",
    short: "Las partes del panel que puede abrir cada agente: Bandeja, Contactos, Embudos, Reportes, Difusiones y más.",
    body: [
      "Las secciones visibles permiten dar a cada persona solo lo que necesita para su trabajo.",
      "En Whasalia se eligen al invitar a un agente o después en Ajustes → Miembros → Permisos, en «Qué puede ver». Hay secciones como Bandeja de entrada, Contactos, Embudos, Tareas, Pedidos y tienda, Agentes IA, Automatizaciones y flujos, Difusiones, Canales, Reportes, Plantillas de WhatsApp, Etiquetas, Grupos y Conector MCP. Su perfil y Soporte siempre están disponibles.",
      "Para plantillas, etiquetas y campos, la sección permite crearlos y cambiarlos; sin ella, el agente solo los usa. Los administradores ven todo el panel.",
    ],
  },
  disponibilidad: {
    term: "Disponibilidad",
    short: "El interruptor «Disponible» de cada persona: solo quienes están disponibles reciben conversaciones automáticas.",
    body: [
      "La disponibilidad indica si una persona está atendiendo en este momento.",
      "En Whasalia cada uno la cambia desde su menú de usuario con «Disponible». Apagada, no recibe conversaciones por asignación automática. Además, si alguien pide acceso a un chat asignado a una persona no disponible, entra directo sin esperar respuesta.",
      "Sirve para descansos, fines de turno o vacaciones, sin que los chats se queden esperando a quien no está.",
    ],
  },
  "permiso-datos-de-contacto": {
    term: "Permiso para ver datos de contacto",
    short: "Un permiso por agente que decide si ve el teléfono y el correo de los clientes o los ve ocultos.",
    body: [
      "Algunos negocios no quieren que todo el equipo pueda copiar los teléfonos y correos de sus clientes. Este permiso lo controla por persona.",
      "En Whasalia se configura al invitar a un agente o al editar sus permisos en Ajustes → Miembros, con «Ver teléfono y correo de los clientes». Viene activado. Apagado, el agente ve los datos ocultos (por ejemplo +51 9•• ••• 678 y a•••@gmail.com) en la bandeja, contactos, pedidos y Marian, y no puede cambiarlos. Igual puede responder los chats.",
      "El ocultamiento se aplica en el servidor, no solo en la pantalla. Los administradores siempre ven los datos completos.",
    ],
  },
  // IA
  "agente-de-ia": {
    term: "Agente de IA",
    short: "Un asistente virtual que responde a tus clientes en tus canales con la información de tu negocio y pasa el chat a una persona cuando hace falta.",
    body: [
      "Un agente de IA (o chatbot con IA) entiende lo que escribe el cliente y responde con datos reales del negocio, a cualquier hora.",
      "En Whasalia lo creas en Agentes IA con «Nuevo agente», partiendo de una plantilla (Recepcionista, Vendedor, Soporte, Recepción (enrutador) y otras) o en blanco. Defines nombre, personalidad, tono, idioma, instrucciones y habilidades: preguntas frecuentes, citas y reservas, catálogo, pedidos y pasar a una persona. Lee solo los datos del negocio, horarios, servicios, catálogo y preguntas frecuentes. Luego lo asignas a uno o más canales.",
      "Cada acción del agente usa créditos. Es distinto de Marian, la asistente para tu equipo: el agente de IA habla con tus clientes.",
    ],
  },
  marian: {
    term: "Marian",
    short: "La asistente de IA de Whasalia para el dueño y el equipo: responde cómo va el negocio y hace tareas en el sistema cuando se lo pides.",
    body: [
      "Marian es una asistente integrada en el panel. No habla con tus clientes: habla contigo y con tu equipo.",
      "La abres con el botón «Hablar con Marian» de la barra superior. Puedes preguntarle «¿Cómo va mi día?», pedirle los pedidos de hoy, las conversaciones sin responder o el reporte del día en PDF. También hace tareas como crear etiquetas, embudos, grupos de atención, productos, respuestas rápidas o preguntas frecuentes. Antes de cambiar algo siempre te pide confirmar.",
      "Trabaja con los mismos permisos de quien le escribe. Tus conversaciones con ella quedan en «Historial», solo para ti, durante 30 días desde el último mensaje. En el plan gratis cada pregunta usa créditos; con un plan pago es ilimitado.",
    ],
  },
  "paso-a-humano": {
    term: "Paso a humano",
    short: "Cuando el agente de IA deja de responder y entrega la conversación a una persona del equipo.",
    body: [
      "El paso a humano (handover) asegura que los casos que la IA no debe o no puede resolver lleguen a una persona.",
      "En Whasalia el agente pasa el chat cuando el cliente escribe alguna de las «Palabras para pasar con una persona» (requieren la habilidad «Pasar a una persona»), cuando la IA ve que hace falta una persona o cuando tus instrucciones lo indican. En «Al pasar a una persona, asignar a…» eliges un grupo, una persona o el reparto automático. Si nadie queda asignado, se avisa a todos los disponibles y el chat aparece en «Atención requerida».",
      "Al pasar el chat, y cuando una persona responde, la IA se pausa 12 horas en esa conversación para no interrumpir.",
    ],
  },
  "entrenamiento-del-agente": {
    term: "Entrenamiento del agente",
    short: "El texto donde le cuentas al agente de IA lo que no está en el sistema: políticas, entregas, formas de pago.",
    body: [
      "Entrenar a un agente es darle el contexto propio de tu negocio para que responda bien.",
      "En Whasalia lo haces en la pestaña Entrenamiento del agente. El agente ya lee solo los datos del negocio, horarios, servicios, profesionales, catálogo y preguntas frecuentes: la lista «Ya lo lee del sistema» muestra si cada uno está «Completo» o «Sin cargar», y «Este agente no lo ve» con el botón «Activar» cuando le falta la habilidad. En el cuadro escribes solo lo que falta, hasta 5.000 caracteres, y pulsas «Guardar entrenamiento». Si algo choca con lo del sistema, manda el sistema.",
      "Después pruébalo en la pestaña Probar con preguntas reales de tus clientes.",
    ],
  },
  "preguntas-frecuentes": {
    term: "Preguntas frecuentes",
    short: "Respuestas que tus agentes de IA usan tal cual para las dudas comunes de tus clientes.",
    body: [
      "Las preguntas frecuentes (FAQ) son respuestas fijas a lo que más te preguntan.",
      "En Whasalia están en Agentes IA → Preguntas frecuentes. Cada respuesta se usa tal cual y puedes limitarla a ciertos agentes. El agente con la habilidad «Preguntas frecuentes» las consulta antes de responder.",
      "Son la forma más directa de controlar lo que dice la IA sobre temas sensibles como precios, garantías o devoluciones.",
    ],
  },
  // Facturación
  credito: {
    term: "Crédito",
    short: "La unidad con que se paga el trabajo de la inteligencia artificial en Whasalia. Flujos, automatizaciones, recordatorios y respuestas fijas a comentarios son gratis.",
    body: [
      "En Whasalia solo se paga lo automático, y se mide en créditos. Atender a mano nunca cuesta nada, sin importar cuántas personas tenga tu equipo.",
      "Solo usa créditos lo que hace la IA: respuestas y acciones de la IA (respuestas, seguimientos con IA, resúmenes, respuestas sugeridas, datos guardados en el CRM), los comentarios respondidos con IA, la lectura de audios (por cada minuto o fracción), de imágenes (por imagen) y de PDF (por página), las llamadas atendidas por la IA y los mensajes enviados desde el conector MCP o la API. Detectar comentarios, responderlos con texto fijo, los flujos, las automatizaciones y los recordatorios de citas son gratis y siguen funcionando aunque no te queden créditos. La lista completa con el costo de cada acción está en Ajustes → Créditos, en «Cuánto cuesta cada acción».",
      "El plan gratis trae créditos gratis que se renuevan cada mes y el plan mensual incluye un paquete de créditos cada mes (la cantidad actual está en la página de Precios). Si se acaban, la IA se pausa y los mensajes llegan a la bandeja para tu equipo.",
    ],
  },
  "creditos-adicionales": {
    term: "Créditos adicionales",
    short: "Los créditos que se usan en el plan mensual después de gastar los del mes; se cobran proporcionalmente en la factura siguiente.",
    body: [
      "Los créditos adicionales evitan que la IA se detenga a mitad de mes cuando tienes más movimiento del previsto.",
      "En Whasalia, con el plan mensual, cuando se acaban los créditos del mes la IA sigue con créditos adicionales. Solo se cobra lo que usas, de forma proporcional, en tu próxima factura, hasta el límite de consumo extra que elijas.",
      "En Ajustes → Facturación → «Tu plan y facturación» ves cuántos créditos adicionales usaste este mes y el próximo cobro estimado.",
    ],
  },
  "limite-de-consumo-extra": {
    term: "Límite de consumo extra",
    short: "El máximo de créditos adicionales que tu negocio acepta pagar en un mes.",
    body: [
      "El límite de consumo extra te da control del gasto: nunca pagarás más créditos adicionales de los que elegiste.",
      "En Whasalia lo eliges en Ajustes → Facturación → «Tu plan y facturación», en «Límite de consumo extra al mes», y pulsas «Guardar límite». Al llegar al límite, las acciones automáticas se detienen hasta que subas el límite o empiece el mes siguiente.",
      "Mientras la IA está pausada, los mensajes siguen llegando a la bandeja y tu equipo puede atenderlos a mano sin costo.",
    ],
  },
  "plan-gratis": {
    term: "Plan gratis",
    short: "El plan gratis para siempre de Whasalia: todo el CRM, bandeja compartida y usuarios ilimitados, con 1 cuenta conectada por servicio.",
    body: [
      "Whasalia tiene un plan gratis sin fecha de fin. Incluye todo el CRM, la bandeja compartida, usuarios ilimitados, reportes, hasta 2 automatizaciones activas (entre automatizaciones, flujos y reglas de comentarios), que no usan créditos, y créditos gratis para la IA que se renuevan cada mes.",
      "Permite 1 cuenta conectada por servicio: 1 WhatsApp, 1 Instagram, 1 página de Facebook, y así con cada canal. Los reportes en PDF también son gratis. Probar tus agentes de IA usa créditos, las difusiones tienen un límite de envíos al mes y el catálogo en PDF lleva la marca de Whasalia. Exportar a CSV, descargar respaldos y el catálogo de WhatsApp son solo del plan pago.",
      "Si los mismos canales se conectan en varias cuentas para recibir más créditos gratis, Whasalia puede retirar los créditos de esas cuentas. Lo ves en el aviso «Créditos retirados».",
      "Es ideal para empezar. Cuando necesites más cuentas o más créditos de IA, te pasas al plan mensual.",
    ],
  },
  "plan-mensual": {
    term: "Plan mensual",
    short: "El plan pago de Whasalia en soles: un paquete de créditos cada mes, cuentas ilimitadas de cada servicio y créditos adicionales si se acaban.",
    body: [
      "El plan mensual se paga en soles con tarjeta, a través de Culqi, y se renueva cada mes. El precio actual está en la página de Precios.",
      "Incluye un paquete de créditos cada mes (la cantidad actual está en la página de Precios), cuentas ilimitadas de cada servicio, Marian y las pruebas de tus agentes sin gastar créditos, difusiones sin límite, catálogo en PDF sin marca de agua, catálogo de WhatsApp, exportaciones a CSV y respaldos. Los créditos del plan vencen en cada renovación: no se acumulan de un mes a otro. Si se acaban los créditos, siguen créditos adicionales que se cobran proporcionalmente en la factura siguiente, hasta tu límite de consumo extra. Te suscribes con el botón «Suscribirme» de la barra superior o en Ajustes → Facturación.",
      "No se cobra por usuario. Puedes cancelar cuando quieras y el plan sigue activo hasta el fin del periodo pagado.",
    ],
  },
  culqi: {
    term: "Culqi",
    short: "La pasarela de pagos peruana con la que Whasalia cobra el plan mensual con tarjeta, en soles.",
    body: [
      "Culqi es una pasarela de pagos de Perú que procesa pagos con tarjeta de crédito y débito.",
      "En Whasalia, al suscribirte se abre la ventana segura de Culqi: la primera vez completas tus datos de facturación (DNI o RUC, dirección y teléfono), escribes tu tarjeta y el plan queda activo al instante. Recibes tu comprobante por correo y puedes cambiar la tarjeta desde Facturación.",
      "Whasalia se vende solo en Perú, con precios en soles que incluyen IGV.",
    ],
  },
  "tarifas-de-meta": {
    term: "Tarifas de Meta",
    short: "Lo que Meta cobra por los mensajes de WhatsApp de la API, como las plantillas; Whasalia no añade recargo.",
    body: [
      "Meta cobra aparte ciertos mensajes enviados por la API de WhatsApp, según sus tarifas oficiales y el país de cada cliente. Las plantillas se cobran siempre.",
      "Ese cobro lo hace Meta directamente al negocio, con el medio de pago que agregas en WhatsApp Manager; Whasalia no añade ningún recargo. En Reportes, la sección WhatsApp (Meta) muestra una estimación de los mensajes que Meta cobra.",
      "Tenerlo en cuenta te ayuda a planear tus difusiones y seguimientos con plantillas.",
    ],
  },
  // CRM
  crm: {
    term: "CRM",
    short: "Un sistema para guardar y seguir a tus clientes: sus datos, conversaciones, ventas y tareas.",
    body: [
      "CRM (Customer Relationship Management) es el software donde un negocio registra a sus clientes y el estado de cada venta.",
      "En Whasalia el CRM está unido a los chats: cada conversación crea o actualiza un contacto, y desde el mismo chat puedes poner etiquetas, llenar campos personalizados, crear negocios en un embudo y programar tareas. El agente de IA también puede registrar datos en el CRM.",
      "Tener chats y CRM en un mismo lugar evita copiar datos a mano y muestra qué conversaciones terminan en ventas.",
    ],
  },
  contacto: {
    term: "Contacto",
    short: "La ficha de un cliente en Whasalia: nombre, teléfono, correo, etiquetas, campos personalizados y su historial.",
    body: [
      "Un contacto es una persona con la que tu negocio habla o quiere hablar.",
      "En Whasalia los contactos se crean solos cuando alguien escribe por un canal, o los agregas a mano o importándolos desde un archivo CSV en Contactos. Cada uno guarda sus datos, etiquetas, campos personalizados, origen, negocios y tareas.",
      "Si un mismo cliente te escribió por dos canales, puedes unir ambos contactos. La lista de Contactos no se exporta desde ahí: para sacar una copia, un administrador descarga un respaldo.",
    ],
  },
  etiqueta: {
    term: "Etiqueta",
    short: "Una marca de color para clasificar contactos y conversaciones, como «VIP» o «Mayorista».",
    body: [
      "Las etiquetas agrupan clientes por cualquier criterio útil para tu negocio.",
      "En Whasalia las crean los administradores y quienes tienen el permiso «Etiquetas», en Ajustes → Etiquetas o al vuelo desde un chat, y todo el equipo puede ponerlas. Una etiqueta puesta en un chat queda también en el contacto, y si la quitas del chat se quita del contacto. Si le indicas a la IA cuándo usar cada una, el agente las pone solo. Puedes filtrar la bandeja por etiqueta, etiquetar varios chats a la vez y enviar difusiones por etiquetas.",
      "Una buena lista de etiquetas convierte tu base de contactos en segmentos listos para vender.",
    ],
  },
  "campo-personalizado": {
    term: "Campo personalizado",
    short: "Un dato propio que agregas a la ficha de tus contactos, como fecha de cumpleaños o distrito.",
    body: [
      "Los campos personalizados guardan información que no viene por defecto en un CRM.",
      "En Whasalia los crea un administrador en Ajustes → Campos personalizados con «Agregar campo». Pueden ser de tipo Texto, Número, Fecha, Lista de opciones o Sí / No. El agente de IA puede llenarlos con lo que dice el cliente, y las difusiones pueden filtrar por su valor.",
      "Te permiten segmentar y personalizar mensajes con datos de tu negocio.",
    ],
  },
  "embudo-de-ventas": {
    term: "Embudo de ventas",
    short: "Las etapas por las que pasa una oportunidad de venta, de nuevo lead a ganada o perdida, vistas como un tablero.",
    body: [
      "Un embudo de ventas (pipeline) ordena las oportunidades según en qué paso están.",
      "En Whasalia están en Embudos. Al crear uno con «Nuevo embudo» se crean etapas predeterminadas, desde Nuevo lead hasta Ganado, que puedes renombrar, agregar o quitar con «Administrar embudo». Cada negocio es una tarjeta que arrastras entre etapas. Puedes tener varios embudos.",
      "Ver el embudo muestra dónde se traban las ventas y cuánto dinero hay en juego.",
    ],
  },
  negocio: {
    term: "Negocio (oportunidad)",
    short: "Una oportunidad de venta con un contacto, con valor y etapa en un embudo; termina como ganada o perdida.",
    body: [
      "En un CRM, un negocio (deal) es una venta posible con un cliente concreto.",
      "En Whasalia lo creas con «Crear negocio» desde el panel del chat o con «Agregar negocio» en el tablero del embudo. Lo mueves de etapa y al final lo marcas con «Marcar ganado» o «Marcar perdido», con su motivo. El agente de IA, con «Registrar en el CRM», puede abrir y avanzar negocios según lo que dice el cliente.",
      "Los negocios ganados cuentan en las ventas de Reportes y en el origen de clientes.",
    ],
  },
  etapa: {
    term: "Etapa",
    short: "Cada columna de un embudo de ventas, como «Nuevo lead», «Cotizado» o «Ganado».",
    body: [
      "Una etapa marca un paso del proceso comercial.",
      "En Whasalia las administras en Embudos → «Administrar embudo»: cambias el nombre, agregas o eliminas etapas. Para eliminar una etapa primero mueve o elimina sus negocios. Las automatizaciones y la IA pueden mover un negocio de etapa.",
      "Etapas claras hacen que todo el equipo entienda en qué va cada venta.",
    ],
  },
  tarea: {
    term: "Tarea",
    short: "Un pendiente con fecha y responsable, vinculado a un contacto, un chat o un negocio: llamar, cotizar, confirmar.",
    body: [
      "Las tareas evitan que los seguimientos dependan de la memoria.",
      "En Whasalia están en Tareas y también se crean desde un chat con «Crear tarea». Tienen título, fecha de vencimiento, prioridad, responsable, contacto y negocio. Las ves como Pendientes, Vencidas, Hoy, Próximas o Completadas, y recibes un aviso cuando están por vencer. Al completar una puedes «Programar un seguimiento».",
      "Un equipo con tareas al día no deja clientes esperando una llamada o una cotización.",
    ],
  },
  "origen-del-cliente": {
    term: "Origen del cliente",
    short: "Por dónde llegó un cliente la primera vez: un anuncio, una publicación, un enlace de campaña o de forma orgánica.",
    body: [
      "Conocer el origen permite saber qué campañas traen clientes y ventas.",
      "En Whasalia el origen se registra la primera vez que el cliente llega desde un anuncio de clic a WhatsApp, Messenger o Instagram, desde una publicación o desde un enlace de campaña; si no, es orgánico. Se ve en el contacto y en Reportes → Origen de clientes, que muestra clientes nuevos y ventas por tipo de origen y por enlace.",
      "También puedes usarlo como audiencia en difusiones y como condición en automatizaciones. Meta solo informa anuncios y publicaciones para chats que empiezan desde ahí.",
    ],
  },
  "enlace-de-campana": {
    term: "Enlace de campaña",
    short: "Un enlace que abre tu chat de WhatsApp, Instagram o Messenger y registra de qué campaña vino el cliente.",
    body: [
      "Un enlace de campaña identifica cada fuente de clientes: un influencer, un volante, una historia.",
      "En Whasalia los creas en Reportes → Enlaces de campaña con «Nuevo enlace». Cada enlace abre WhatsApp, Instagram o Messenger y Whasalia reconoce de dónde vino el cliente. Ves cuántos clics, chats, clientes y ventas trae cada uno, y puedes descargar su código QR.",
      "Así comparas campañas con datos reales en lugar de suposiciones.",
    ],
  },
  "codigo-qr": {
    term: "Código QR de campaña",
    short: "El código QR de un enlace de campaña, para imprimir en volantes, empaques o vitrinas y abrir tu chat con el origen registrado.",
    body: [
      "Un código QR permite que alguien abra un enlace apuntando la cámara del celular.",
      "En Whasalia cada enlace de campaña tiene su «Código QR» en Reportes → Enlaces de campaña. Quien lo escanea abre el chat del canal elegido y su origen queda registrado con ese enlace.",
      "Es la forma de medir cuántos clientes y ventas traen tus materiales impresos. No confundir con el QR que escaneas desde la app WhatsApp Business al conectar en coexistencia.",
    ],
  },
  "fusion-de-contactos": {
    term: "Fusión de contactos",
    short: "Unir dos contactos que son el mismo cliente, por ejemplo uno de WhatsApp y otro de Instagram, en una sola ficha.",
    body: [
      "Un mismo cliente puede escribirte por varios canales y quedar como dos contactos. Fusionarlos junta su historia.",
      "En Whasalia, desde la ficha del contacto, usas «Unir con otro contacto», buscas el otro y eliges qué valor conservar en cada dato. Todo el historial pasa al contacto que se queda y el otro se elimina.",
      "Así ves todas las conversaciones, negocios y pedidos del cliente en un solo lugar.",
    ],
  },
  "importar-contactos": {
    term: "Importar contactos",
    short: "Subir un archivo CSV con teléfonos para crear muchos contactos de una vez.",
    body: [
      "Importar sirve para traer a Whasalia la lista de clientes que ya tenías en Excel, en otro CRM o en tu celular.",
      "En Whasalia vas a Contactos → «Importar» y subes un CSV separado por comas. La columna «telefono» es obligatoria; «nombre», «correo» y «empresa» son opcionales (también se aceptan los encabezados en inglés phone, name, email y company). Ves una vista previa y confirmas con «Importar N contactos». Al final se indica cuántos se importaron y cuántos tuvieron error.",
      "Incluye el código de país en cada teléfono, por ejemplo +51 para Perú, para que el número coincida cuando el cliente te escriba por WhatsApp.",
    ],
  },
  "motivo-de-perdida": {
    term: "Motivo de pérdida",
    short: "La razón por la que se perdió un negocio, como «Precio» o «Eligió a la competencia»; se elige al marcarlo como perdido.",
    body: [
      "Registrar por qué se pierden las ventas muestra qué corregir: precios, tiempos de respuesta, stock o seguimiento.",
      "En Whasalia, al pulsar «Marcar perdido» en un negocio, eliges el motivo en «¿Por qué se perdió?» y puedes agregar un comentario; si eliges «Otro», el comentario es obligatorio. Vienen cinco motivos: Precio, Eligió a la competencia, Sin respuesta, No era el momento y Otro. Un administrador edita la lista en Embudos → «Administrar embudo» → «Motivos de pérdida», y con «Restablecer predeterminados» vuelve a la lista original.",
      "No confundir con el motivo de cierre, que se elige al resolver una conversación en la bandeja.",
    ],
  },
  "valor-ponderado": {
    term: "Valor ponderado",
    short: "El ingreso que puedes esperar de un embudo: el valor de cada negocio abierto multiplicado por la probabilidad de su etapa.",
    body: [
      "El valor total de un embudo suma todas las oportunidades como si se fueran a cerrar. El valor ponderado es más realista, porque un negocio recién llegado vale menos que uno en negociación.",
      "En Whasalia aparece arriba del tablero de Embudos. La primera etapa cuenta alrededor de 10 % y la probabilidad sube con cada etapa hasta 90 %; los ganados cuentan 100 % y los perdidos no se suman.",
      "Junto a él ves Negocios, Valor del embudo, Ticket promedio, Ganados este mes y Perdidos este mes.",
    ],
  },
  "prioridad-de-conversacion": {
    term: "Prioridad de conversación",
    short: "Baja, Normal, Alta o Urgente: marca qué chats atender primero en la bandeja.",
    body: [
      "La prioridad ayuda al equipo a atender primero los casos importantes, como un reclamo o un cliente grande, aunque no sean los más recientes.",
      "En Whasalia la cambias con «Cambiar prioridad» en la cabecera de la conversación. En la lista de la bandeja puedes filtrar por prioridad y ordenar con «Prioridad (urgentes primero)». El historial del chat muestra quién cambió la prioridad.",
      "Todas las conversaciones empiezan con prioridad Normal.",
    ],
  },
  "atencion-requerida": {
    term: "Atención requerida",
    short: "Los chats que esperan a una persona porque el agente de IA pasó la conversación al equipo.",
    body: [
      "Cuando la IA no puede resolver algo, o el cliente pide hablar con una persona, la conversación queda esperando a alguien del equipo.",
      "En Whasalia esos chats se juntan en la vista Atención de la bandeja. Debajo de «Bandeja», en el menú lateral, aparece «Atención requerida» con cuántos chats esperan; al pulsarlo abres esa vista. Si la conversación queda asignada a alguien, esa persona recibe la notificación «La IA pide una persona»; si no, la reciben las personas disponibles de su grupo o del equipo.",
      "El chat sale de esa vista cuando alguien del equipo responde o cuando la conversación se resuelve.",
    ],
  },
  "agenda-automatica": {
    term: "Agenda automática (Enviar agenda)",
    short: "Enviar al cliente los días y horas libres para que elija su cita tocando opciones en el chat, sin la IA y sin créditos.",
    body: [
      "La agenda automática permite que el cliente reserve solo, sin ir y venir de mensajes para encontrar un horario.",
      "En Whasalia, con las reservas activas, pulsas «Enviar agenda» en la caja de respuesta del chat. Eliges el «Servicio» (o «Que el cliente elija») y «Quién atiende» (o «Cualquiera con horario libre»); en inmobiliarias, también «Qué se visita». El cliente toca el día y la hora, y la cita aparece en el chat y en tus reservas.",
      "No usa la IA ni gasta créditos. En WhatsApp solo se puede enviar dentro de la ventana de 24 horas.",
    ],
  },
  "llamadas-de-whatsapp": {
    term: "Llamadas de WhatsApp",
    short: "Llamadas de voz que tus clientes hacen a tu número de WhatsApp y que tu equipo contesta desde el navegador.",
    body: [
      "Con las llamadas activadas, tus clientes ven el botón de llamar en tu chat de WhatsApp, igual que con cualquier contacto.",
      "En Whasalia un administrador las activa en Canales, en el recuadro «Llamadas de WhatsApp» de la tarjeta del número, con «Activar llamadas». La llamada suena en el panel de las personas que ven esa conversación, y la primera que pulsa «Contestar» la atiende con el micrófono de su computadora.",
      "Meta solo las permite en números conectados únicamente a la API (no en coexistencia) y con un límite de mensajes de 2.000 destinatarios únicos al día o más.",
    ],
  },
  // Ventas
  catalogo: {
    term: "Catálogo",
    short: "La lista de tus productos o servicios con precios, fotos, variantes y stock, que usan la IA y la tienda online.",
    body: [
      "El catálogo es la fuente de lo que vendes.",
      "En Whasalia lo administras en la sección de productos (su nombre depende de tu tipo de negocio): precios, fotos, existencias, variantes, categorías y atributos. Puedes cargarlo uno por uno o importarlo desde un archivo CSV o Excel. Los agentes de IA lo usan para responder y enviar fotos, la tienda online lo muestra, los pedidos toman sus precios y puedes descargarlo como catálogo en PDF. Con el plan mensual también puedes sincronizarlo con el catálogo de WhatsApp.",
      "Un catálogo al día hace que la IA responda bien sin tener que repetir precios en sus instrucciones.",
    ],
  },
  "tienda-online": {
    term: "Tienda online",
    short: "Tu catálogo como tienda web: el cliente arma su carrito, completa sus datos y el pedido llega a Whasalia.",
    body: [
      "Una tienda online permite vender sin que el cliente tenga que escribir para cada producto.",
      "En Whasalia la configuras en Tienda online: aspecto, perfiles de envío, recojo en tienda, cargos adicionales y reglas de stock, y luego usas «Publicar tienda». Los pedidos llegan a Pedidos, y el cliente sigue el suyo en una página propia donde ve el estado y cómo pagar.",
      "Se activa con los módulos de productos y pedidos.",
    ],
  },
  pedido: {
    term: "Pedido",
    short: "Una compra registrada en Whasalia, hecha por el chat, en la tienda online o anotada por tu equipo.",
    body: [
      "Un pedido reúne productos, cantidades, precios, entrega y pago.",
      "En Whasalia los ves en Pedidos: los que toma el agente de IA con la habilidad «Pedidos», los de la tienda online y los que registra tu equipo con «Nuevo pedido». Los confirmas, avanzas su estado y verificas el pago. Los métodos de pago que se muestran al cliente se configuran en Configuración del negocio → Pedidos y pagos, y los pagos se verifican a mano.",
      "Tener los pedidos junto al chat evita perder ventas entre mensajes.",
    ],
  },
  reserva: {
    term: "Reserva o cita",
    short: "Un turno agendado con un cliente en tus horarios libres, por el chat o por tu equipo.",
    body: [
      "Las reservas ordenan la agenda de negocios que atienden con cita: clínicas, salones, restaurantes, academias.",
      "En Whasalia se activan con el módulo «Citas y reservas» y su sección se llama según tu negocio (Citas, Reservas, Turnos o Clases). La disponibilidad se calcula con tu horario de atención y lo ya agendado. El agente de IA con la habilidad «Citas y reservas» consulta, agenda y reprograma, y puedes enviar la agenda al cliente para que elija día y hora tocando opciones, sin IA y sin gastar créditos.",
      "Se puede sincronizar con Google Calendar o usar Calendly.",
    ],
  },
  "recordatorio-de-cita": {
    term: "Recordatorio de cita",
    short: "Un mensaje automático antes de cada cita con los botones «Confirmo» y «Cambiar fecha».",
    body: [
      "Los recordatorios reducen las inasistencias.",
      "En Whasalia se configuran en Automatizaciones → Recordatorios: agregas los que quieras (hasta 10) y eliges cuánto antes sale cada uno, de 30 minutos a 48 horas, de media hora en media hora; puedes eliminar cualquiera y escribir su propio texto. Al empezar vienen «24 horas antes», «4 horas antes» y «2 horas antes». Se envían solos antes de cada cita confirmada o pendiente; si se agenda con poca anticipación, solo sale el más cercano. «Confirmo» marca la asistencia y «Cambiar fecha» le deja al cliente elegir otro horario. Si el cliente no escribió en las últimas 24 horas, sale con una plantilla aprobada de WhatsApp.",
      "Los recordatorios son gratis: no usan créditos.",
    ],
  },
  "google-calendar": {
    term: "Google Calendar",
    short: "La integración que crea tus citas como eventos de Google Calendar y no ofrece a los clientes tus horarios ocupados.",
    body: [
      "Google Calendar es el calendario de Google que muchos equipos ya usan.",
      "En Whasalia lo activas en Ajustes → Integraciones y eliges el modo: «Un calendario general» para todo el negocio, o «Uno por profesional», en el que cada persona conecta el suyo en Ajustes → Perfil → «Mi Google Calendar». Las citas se crean como eventos y los horarios ocupados no se ofrecen a los clientes.",
      "Así evitas citas cruzadas entre Whasalia y tu calendario personal.",
    ],
  },
  calendly: {
    term: "Calendly",
    short: "La integración con Calendly para que tu agente de IA ofrezca y reserve los horarios de tu cuenta.",
    body: [
      "Calendly es una herramienta de agendamiento en línea.",
      "En Whasalia la conectas en Ajustes → Integraciones → «Nueva integración» → Calendly. El agente de IA ofrece y reserva tus horarios de Calendly, y las citas agendadas allí aparecen en Whasalia.",
      "Útil si ya organizas tu agenda en Calendly y no quieres cambiarla.",
    ],
  },
  "modulos-del-negocio": {
    term: "Módulos del negocio",
    short: "Las funciones que activas según tu tipo de negocio: citas y reservas, profesionales, servicios, productos y pedidos.",
    body: [
      "Cada negocio vende distinto. Los módulos muestran solo lo que te sirve.",
      "En Whasalia, al elegir tu tipo de negocio se activan sus módulos recomendados. Puedes cambiarlos en Ajustes → Configuración del negocio → Industria y módulos: Citas y reservas, Profesionales y agenda, Servicios, Productos, Pedidos y otros. Allí también cambias cómo se llaman las cosas (por ejemplo, Citas o Turnos).",
      "Los módulos activos definen qué secciones ves y qué puede hacer la IA.",
    ],
  },
  // Marketing
  "plantilla-de-whatsapp": {
    term: "Plantilla de WhatsApp",
    short: "Un mensaje aprobado por Meta que puedes enviar en cualquier momento, incluso fuera de la ventana de 24 horas.",
    body: [
      "Las plantillas (message templates) son la única forma de iniciar o retomar una conversación de WhatsApp fuera de la ventana de 24 horas. Meta las revisa antes de aprobarlas y las clasifica como Marketing, Utilidad o Autenticación.",
      "En Whasalia las creas en Ajustes → Plantillas con «Nueva plantilla»: encabezado, mensaje con variables, pie y hasta 10 botones. Ves cómo las verá el cliente y las envías a Meta. Su estado puede ser Borrador, En revisión, Aprobada o Rechazada. Solo las aprobadas se pueden enviar, desde un chat, una difusión, una automatización o un recordatorio.",
      "Meta cobra las plantillas según sus tarifas oficiales; Whasalia no añade recargo.",
    ],
  },
  difusion: {
    term: "Difusión",
    short: "Un envío masivo de una plantilla de WhatsApp a muchos contactos, elegidos por etiqueta, campo, origen o un archivo CSV.",
    body: [
      "Una difusión (broadcast) envía el mismo mensaje a una lista de clientes, por ejemplo para una oferta o un aviso.",
      "En Whasalia se crean en Difusiones con «Nueva difusión», en cuatro pasos: Plantilla, Audiencia (todos los contactos, por etiquetas, por campo personalizado, por origen o subiendo un CSV), Personalizar las variables y Enviar. Antes de enviar ves el alcance estimado. Luego sigues el estado de cada destinatario: enviado, entregado, leído, respondió o falló.",
      "Las respuestas llegan a la bandeja como conversaciones normales. Las difusiones no usan créditos de Whasalia; el plan gratis tiene un límite mensual de envíos y el plan mensual no tiene límite. Meta cobra cada plantilla enviada según sus tarifas.",
    ],
  },
  "seguimiento-automatico": {
    term: "Seguimiento automático",
    short: "Un mensaje que se envía solo cuando el cliente no respondió en el tiempo que elijas.",
    body: [
      "Los seguimientos recuperan conversaciones que se enfriaron, sin que nadie tenga que recordarlo.",
      "En Whasalia son automatizaciones con el disparador «El cliente no respondió»: eliges el tiempo, los canales y si aplica a chats de la IA, de personas o de ambos. Si el cliente escribe, el seguimiento se cancela. Hay opciones como «Último aviso antes de que cierre la ventana (23 h)» y el paso «Seguimiento con IA», que redacta el mensaje según la conversación. Pasadas las 24 horas, en WhatsApp solo se puede usar una plantilla.",
      "Cada mensaje enviado por una automatización usa 1 crédito; si lo redacta la IA, cuenta como acción de IA.",
    ],
  },
  automatizacion: {
    term: "Automatización",
    short: "Una regla que hace algo sola cuando pasa un evento: enviar un mensaje, etiquetar, asignar, crear un negocio.",
    body: [
      "Una automatización une un disparador con una o más acciones.",
      "En Whasalia están en Automatizaciones y funcionan en WhatsApp, Instagram, Messenger, Telegram y el chat web. Los disparadores son Mensaje nuevo recibido, Primer mensaje del contacto, Coincide con palabra clave, Contacto nuevo creado, Conversación asignada, Etiqueta agregada, Programada (en los días y la hora que elijas, para los contactos con una etiqueta), El cliente no respondió y Llega desde un anuncio o enlace. Los pasos pueden enviar un mensaje o una plantilla, agregar o quitar una etiqueta, asignar, actualizar un campo, crear un negocio, esperar, evaluar una condición, enviar un webhook, cerrar la conversación o hacer un seguimiento con IA. Hay plantillas para empezar rápido.",
      "Cada mensaje que envía una automatización usa 1 crédito.",
    ],
  },
  flujo: {
    term: "Flujo",
    short: "Una conversación guiada con botones y ramas, en todos tus canales, para menús, preguntas frecuentes o filtrar antes de pasar a una persona.",
    body: [
      "Un flujo (o chatbot de botones) lleva al cliente por opciones predefinidas.",
      "En Whasalia se crean en Automatizaciones → Flujos, desde una plantilla o desde cero, en un editor visual de pasos; la sección está en Beta. Funcionan en WhatsApp, Instagram, Messenger, Telegram y el chat web, con botones, listas o un menú de texto numerado. Se activa con una palabra clave, con el primer mensaje del cliente o solo de forma manual. Puedes ver las últimas ejecuciones con el registro de cada paso.",
      "Los flujos son gratis: no usan créditos, salvo los pasos que usan IA.",
    ],
  },
  "respuesta-automatica-a-comentarios": {
    term: "Respuesta automática a comentarios",
    short: "Responder solo los comentarios de tus publicaciones de Instagram y Facebook y escribirle por privado a quien comentó.",
    body: [
      "Muchas ventas empiezan con un «¿precio?» en un comentario. Responderlos a tiempo y llevarlos al privado es clave.",
      "En Whasalia se configuran en Automatizaciones → Comentarios con reglas: para cualquier comentario o uno con una palabra clave, en una publicación o en todas. Whasalia responde el comentario con uno de los textos que escribiste, elegido al azar, y le escribe por privado a la persona; la conversación sigue en la bandeja. Cada persona recibe respuesta una sola vez por publicación. También puedes ver los comentarios de tus publicaciones y responderlos a mano, sin costo.",
      "Responder con texto fijo es gratis, con o sin plan. Si activas «Responder con IA», la IA escribe cada respuesta según el comentario y usa créditos por comentario; sin créditos se envía tu texto fijo.",
    ],
  },
  // Reportes
  reportes: {
    term: "Reportes",
    short: "Las métricas de atención y ventas de Whasalia: tiempos de respuesta, volumen, desempeño por agente, uso de la IA y ventas.",
    body: [
      "Los reportes muestran cómo atiende tu equipo y qué resultados da.",
      "En Whasalia, la sección Reportes tiene Atención, Volumen, Equipo, IA, Ventas y, para administradores, Origen de clientes, Enlaces de campaña y WhatsApp (Meta). Incluye tiempo de primera respuesta, porcentaje dentro de la meta (SLA), motivos de cierre y satisfacción del cliente. Los agentes ven «Mi desempeño» con sus propios números.",
      "Puedes descargar el reporte en PDF gratis en todos los planes. Exportar tablas a CSV es del plan pago.",
    ],
  },
  "tiempo-de-primera-respuesta": {
    term: "Tiempo de primera respuesta",
    short: "Cuánto tarda un cliente en recibir la primera respuesta desde que empieza a escribir.",
    body: [
      "El tiempo de primera respuesta (first response time) es la métrica que más siente el cliente.",
      "En Whasalia se mide por sesión de atención: desde el inicio de la sesión hasta la primera respuesta de una persona o de la IA. Reportes muestra la mediana y también la primera respuesta humana, que solo cuenta respuestas de personas, en total y por agente.",
      "Bajar este tiempo suele subir las ventas: el cliente que espera, pregunta en otro lado.",
    ],
  },
  sla: {
    term: "SLA (meta de respuesta)",
    short: "El tiempo máximo que tu negocio se pone como meta para responder; Reportes muestra cuántas sesiones se respondieron dentro de él.",
    body: [
      "SLA (Service Level Agreement) es un compromiso de servicio. En atención al cliente suele ser una meta de tiempo de primera respuesta.",
      "En Whasalia la meta viene en 15 minutos y un administrador la cambia en Reportes → Ajustes de reportes → «Meta de primera respuesta (minutos)». Reportes muestra cuántas sesiones se respondieron dentro de la meta y cuántas siguen sin respuesta después de ella.",
      "Una meta clara le da al equipo un objetivo concreto y te avisa cuándo reforzar turnos.",
    ],
  },
  respaldo: {
    term: "Respaldo",
    short: "Un archivo ZIP con tus conversaciones, contactos, productos, automatizaciones y plantillas en CSV; es del plan pago.",
    body: [
      "Un respaldo te deja guardar una copia de tus datos fuera de la plataforma.",
      "En Whasalia lo descarga un administrador en Ajustes → Respaldo: eliges qué incluir y un rango de fechas (vacío para todo), si incluir las notas internas, y pulsas «Descargar respaldo». Los datos van en CSV que se abren en Excel o Google Sheets; los archivos de los chats van como enlace.",
      "Exportar y descargar respaldos está incluido en el plan mensual. El reporte PDF, en cambio, es gratis para todos.",
    ],
  },
  // Desarrolladores
  "api-rest": {
    term: "API REST",
    short: "La interfaz para que tus sistemas (n8n, Make, Zapier, tu ERP o tu código) lean y escriban datos en Whasalia.",
    body: [
      "Una API REST permite que dos programas se comuniquen por internet con peticiones estándar.",
      "En Whasalia, un administrador crea las claves en Ajustes → Integraciones → «Nueva integración» → Claves de API, con los permisos justos y, si quiere, un vencimiento. Cada clave pertenece a tu negocio y se muestra una sola vez. Con ella lees y cambias contactos, conversaciones, reservas, catálogo, pedidos y CRM, hasta 120 peticiones por minuto. La documentación está en la página de Documentación de la API.",
      "Cada mensaje enviado por la API usa 1 crédito; leer y crear datos es gratis.",
    ],
  },
  webhook: {
    term: "Webhook",
    short: "Un aviso automático que Whasalia envía a tu URL cuando pasa algo, como un mensaje nuevo.",
    body: [
      "Un webhook es una llamada que un sistema hace a otro en el momento en que ocurre un evento, sin que el otro tenga que preguntar.",
      "En Whasalia los configuras en Ajustes → Integraciones → Webhooks: eliges la URL y los eventos. Cada aviso es un POST con JSON firmado con HMAC-SHA256, y si falla se reintenta a 1 min, 5 min, 30 min, 2 h, 6 h y 24 h. Ves las últimas entregas de cada URL y, tras 20 fallos seguidos, el endpoint se desactiva solo y se avisa a los administradores. Las automatizaciones también tienen el paso «Enviar webhook».",
      "Sirve para llevar datos de Whasalia a tu ERP, tu hoja de cálculo o cualquier otro sistema al instante.",
    ],
  },
  "conector-mcp": {
    term: "Conector MCP",
    short: "Conecta Claude, ChatGPT u otro asistente de IA a Whasalia, con los mismos permisos que tienes en el panel.",
    body: [
      "MCP (Model Context Protocol) es un estándar para que los asistentes de IA usen herramientas externas.",
      "En Whasalia lo encuentras en Ajustes → Conector MCP. Copias la dirección del conector y la agregas en tu app (Claude, ChatGPT, Claude Code, Cursor, n8n y otras); te pide iniciar sesión en Whasalia y elegir el negocio. Cada persona conecta el suyo con los permisos de su rol. Los propietarios y administradores siempre pueden; un agente, solo si un administrador le da el permiso «Conector MCP» en Ajustes → Miembros → Permisos. Todo lo que hace queda en un registro donde puedes deshacer los cambios.",
      "Así puedes consultar o actualizar tu CRM desde tu asistente de IA de siempre. Cada mensaje enviado a un cliente desde el conector usa 1 crédito.",
    ],
  },
  // Ajustes y permisos
  propietario: {
    term: "Propietario",
    short: "El rol más alto de un negocio en Whasalia: puede hacer todo, incluso manejar a los administradores y a otros propietarios.",
    body: [
      "El propietario es el responsable del negocio en Whasalia. Quien crea el negocio queda como propietario, y puede haber más de uno.",
      "Solo un propietario puede invitar administradores, cambiar el rol de un administrador o de otro propietario, nombrar nuevos propietarios y quitar a administradores o propietarios del negocio. Lo hace en Ajustes → Miembros, con el selector de rol de cada persona. Un negocio siempre necesita al menos un propietario: al último no se le puede quitar ni cambiar el rol.",
      "Como los administradores, el propietario ve todo el panel, todas las conversaciones y los datos completos de los clientes.",
    ],
  },
  "permisos-de-configuracion": {
    term: "Permisos de configuración",
    short: "Permisos que se dan a un agente, uno por uno, para cambiar plantillas, etiquetas, campos, grupos o la configuración del negocio, o para usar el Conector MCP.",
    body: [
      "Un agente usa lo que el negocio ya tiene configurado, pero no lo cambia. Los permisos de configuración le abren partes concretas de esa configuración.",
      "En Whasalia están en el grupo «Configuración» de «Qué puede ver», al invitar a un agente o en Ajustes → Miembros → Permisos: «Plantillas de WhatsApp», «Etiquetas», «Campos personalizados», «Grupos», «Configuración del negocio» y «Conector MCP (Claude, ChatGPT…)». Con cada uno, el agente puede crear y cambiar eso mismo; sin él, solo lo usa.",
      "Nunca vienen incluidos en «Todo»: se marcan uno por uno. Créditos, Facturación, Integraciones, Respaldo y Miembros siguen siendo solo de administradores.",
    ],
  },
  "nombres-personalizados": {
    term: "Nombres personalizados",
    short: "Cómo llama tu negocio a su equipo, sus servicios, sus reservas y sus clientes, por ejemplo Turnos o Pacientes.",
    body: [
      "Cada rubro usa sus propias palabras: una clínica atiende pacientes, un restaurante toma reservas y una barbería da turnos.",
      "En Whasalia se cambian en Ajustes → Configuración del negocio → Industria y módulos, en «Nombres personalizados»: Equipo, Servicio, Reserva y Cliente, cada uno en singular y en plural. Si dejas uno vacío, se usa el nombre sugerido para tu tipo de negocio.",
      "Así tu equipo ve en el panel el vocabulario de siempre, por ejemplo en el menú lateral.",
    ],
  },
  "fechas-especiales": {
    term: "Fechas especiales",
    short: "Feriados, cierres o días con un horario distinto al de siempre, para que la agenda y la IA los respeten.",
    body: [
      "El horario semanal no lo cubre todo: feriados, un inventario o un día que abres más tarde.",
      "En Whasalia las agregas en Ajustes → Configuración del negocio → Horarios, en «Fechas especiales»: eliges la fecha, si está «Cerrado todo el día» o abre con otro horario, y un motivo opcional, por ejemplo «Día festivo».",
      "Tus agentes de IA las tienen en cuenta: no ofrecen citas cuando estás cerrado y, si ese día tienes otro horario, ofrecen solo ese.",
    ],
  },
  "negocio-workspace": {
    term: "Negocio (espacio de trabajo)",
    short: "Cada negocio de tu cuenta tiene sus propios canales, contactos, equipo, configuración, plan y créditos.",
    body: [
      "Con una sola cuenta de Whasalia puedes administrar más de un negocio, por ejemplo dos locales o dos marcas.",
      "En Whasalia cambias de negocio pulsando su nombre, arriba en el menú lateral, y creas otro con «Crear negocio». Cada negocio tiene sus propios canales, contactos, equipo y configuración, y también su propio plan y sus propios créditos. Quien lo crea queda como propietario.",
      "Así los clientes y las conversaciones de un negocio no se mezclan con los de otro.",
    ],
  },
  "respuesta-rapida-compartida": {
    term: "Respuesta rápida compartida",
    short: "Una respuesta rápida que un administrador pone a disposición de todo el equipo.",
    body: [
      "Las respuestas rápidas pueden ser personales o compartidas. Una personal solo la ve y la usa quien la creó; una compartida la usa todo el equipo.",
      "En Whasalia, al crear o editar una respuesta en Ajustes → Respuestas rápidas, un administrador marca «Compartir con todo el equipo». En la lista cada una dice «Compartida» o «Personal». Solo los administradores pueden compartir respuestas y cambiar o borrar las compartidas.",
      "Sirven para que todos respondan igual lo de siempre: horarios, medios de pago o la dirección del local.",
    ],
  },
  // IA, continuación
  recepcionista: {
    term: "Recepcionista (agente enrutador)",
    short: "Un agente de IA que entiende qué busca el cliente y pasa la conversación al agente que atiende ese tema.",
    body: [
      "Cuando tienes varios agentes, por ejemplo uno de ventas y otro de soporte, el recepcionista recibe al cliente y decide a quién le toca.",
      "En Whasalia lo creas con la plantilla «Recepción (enrutador)» o activando la habilidad «Recepcionista» en un agente. Para decidir, lee el campo «Qué atiende este agente» de los demás. En «Puede transferir a» eliges a cuáles puede pasar la conversación; si no eliges ninguno, puede transferir a todos los agentes activos que no sean recepcionistas.",
      "El agente que recibe la conversación responde en ese mismo momento, sin que el cliente tenga que volver a escribir.",
    ],
  },
  "transferencia-entre-agentes": {
    term: "Transferencia entre agentes",
    short: "Cuando un agente de IA pasa la conversación a otro agente de IA que atiende mejor ese tema.",
    body: [
      "Un cliente puede empezar preguntando por un producto y terminar pidiendo soporte. Con las transferencias, cada tema lo responde el agente preparado para eso.",
      "En Whasalia se configura en la pestaña Configuración del agente, en «Puede transferir a». Si el cliente pregunta por algo que atiende otro agente, le pasa la conversación y ese agente responde de inmediato y sigue atendiendo el chat. En la conversación queda la línea «Transferida» con los nombres de los dos agentes.",
      "Es distinto del paso a humano: la conversación sigue con la IA. Tu equipo también puede cambiar el agente de un chat en «Agente IA», en el panel del contacto.",
    ],
  },
  "registro-de-ia": {
    term: "Registro de IA",
    short: "El historial de cada respuesta de tus agentes de IA, con lo que entendieron y con qué confianza.",
    body: [
      "Para mejorar un agente necesitas ver qué respondió y por qué. El registro guarda cada respuesta.",
      "En Whasalia está en Agentes IA → Registro de IA. Cada fila muestra lo que dijo el cliente, lo que respondió la IA, la intención detectada, la confianza en porcentaje y el canal, con un enlace a «Abrir conversación». Puedes filtrar por agente, intención y fechas.",
      "Si ves respuestas con poca confianza o intenciones mal detectadas, completa el entrenamiento o agrega una pregunta frecuente.",
    ],
  },
  intencion: {
    term: "Intención",
    short: "Lo que el cliente quiere en un mensaje, por ejemplo saber un precio, reservar o hacer un pedido, según lo detecta la IA.",
    body: [
      "Detrás de cada mensaje hay una intención: no es lo mismo «¿a cuánto?» que «quiero cancelar mi cita».",
      "En Whasalia el agente de IA detecta la intención de cada mensaje y la guarda en el Registro de IA: Saludo, Pregunta frecuente, Info del negocio, Info de servicio, Precios, Disponibilidad, Reserva, Cancelación, Catálogo, Pedido, Pasó a humano, Transferencia a otro agente, Emergencia, Fuera de horario, Despedida u Otro.",
      "Filtrar por intención te dice qué preguntan más tus clientes y en qué temas conviene reforzar al agente.",
    ],
  },
  "habilidades-del-agente": {
    term: "Habilidades del agente",
    short: "Lo que un agente de IA puede hacer además de conversar: responder preguntas frecuentes, agendar, mostrar el catálogo, tomar pedidos, pasar a una persona o enrutar.",
    body: [
      "Las habilidades deciden qué herramientas usa el agente. Un agente sin la habilidad de citas no agenda, aunque le pregunten.",
      "En Whasalia se activan en la pestaña Configuración del agente, en «Habilidades»: «Preguntas frecuentes», «Citas y reservas», «Catálogo», «Pedidos», «Pasar a una persona» y «Recepcionista». En la pestaña Entrenamiento, la lista «Ya lo lee del sistema» marca «Este agente no lo ve» cuando falta una habilidad, con el botón «Activar».",
      "Las «Palabras para pasar con una persona» solo funcionan si el agente tiene la habilidad «Pasar a una persona».",
    ],
  },
  "reglas-de-ia-por-boton": {
    term: "Reglas de IA por botón",
    short: "Lo que hace tu agente de IA cuando el cliente presiona un botón de respuesta rápida de una plantilla de WhatsApp.",
    body: [
      "Una plantilla puede terminar con botones como «Quiero más info» o «No me interesa». Las reglas le dicen al agente qué hacer con cada uno.",
      "En Whasalia están en el editor de cada plantilla, en Ajustes → Plantillas, en «Qué hace la IA cuando presionan cada botón». Escribes una regla por botón, por ejemplo «Envíale el catálogo de casacas y pregúntale qué talla busca», y pulsas «Guardar reglas de la IA».",
      "Son opcionales y Meta no las revisa, así que puedes cambiarlas aunque la plantilla ya esté aprobada. Funcionan en las conversaciones que atiende un agente de IA.",
    ],
  },
  "resumen-de-conversacion": {
    term: "Resumen de conversación",
    short: "Un resumen hecho con IA de un chat: puntos clave, intención del cliente, pendientes y siguiente paso sugerido.",
    body: [
      "Leer un chat largo para entender un caso toma tiempo, sobre todo cuando lo recibes de un compañero.",
      "En Whasalia pulsas «Resumir» en la cabecera de la conversación y luego «Generar resumen». Se arma con los mensajes del chat; las notas internas no se usan. El resumen queda guardado en la conversación con la fecha y quién lo generó, y puedes «Copiar resumen» o «Regenerar».",
      "Cada resumen que se genera usa créditos.",
    ],
  },
  "respuesta-sugerida": {
    term: "Respuesta sugerida",
    short: "Un borrador de respuesta que la IA escribe en la caja del chat para que la persona lo revise antes de enviarlo.",
    body: [
      "La respuesta sugerida ayuda a tu equipo a contestar más rápido sin perder el control de lo que se envía.",
      "En Whasalia está en la caja de respuesta de la bandeja. Con la caja vacía el botón dice «Sugerir respuesta»; si ya escribiste algo, dice «Mejorar mi borrador con IA» y reescribe tu texto. Usa la información del negocio y la personalidad del agente de IA del chat. Nunca se envía sola: la revisas, la editas y la envías tú.",
      "Cada sugerencia usa créditos.",
    ],
  },
  "transcripcion-de-audios": {
    term: "Transcripción de audios",
    short: "Convertir en texto las notas de voz de tus clientes, para tu equipo y para que el agente de IA pueda responderlas.",
    body: [
      "Muchos clientes prefieren mandar audios. Transcribirlos permite leerlos rápido y que la IA los entienda.",
      "En Whasalia, la opción «Transcribir audios entrantes automáticamente» viene activada: cada nota de voz que llega se convierte en texto. También puedes pulsar «Transcribir» en un audio y luego «Ver transcripción». Solo los administradores cambian la opción, en «Ajustes del asistente IA», dentro de «Resumir» en cualquier chat.",
      "Cada audio transcrito usa créditos por cada minuto o fracción. Ver de nuevo una transcripción ya hecha no vuelve a usarlos.",
    ],
  },
  "pausa-de-la-ia": {
    term: "Pausa de la IA",
    short: "El tiempo en que el agente de IA deja de responder en un chat porque lo atiende una persona.",
    body: [
      "Si una persona y la IA responden a la vez, el cliente recibe mensajes cruzados. La pausa lo evita.",
      "En Whasalia la IA se pausa 12 horas en una conversación cuando alguien del equipo responde desde la bandeja, cuando pulsa «Tomar conversación», cuando el agente pasa el chat a una persona o, con coexistencia, cuando respondes desde la app de WhatsApp Business del celular. Durante la pausa, el panel del contacto muestra «IA en pausa hasta las…» con la hora.",
      "Al terminar las 12 horas la IA vuelve a responder sola. Para que vuelva antes, pulsa «Devolver a la IA».",
    ],
  },
  // Ventas, reservas y rubros
  variante: {
    term: "Variante",
    short: "Una versión de un producto, como una talla o un color, con su propio SKU, precio y existencias.",
    body: [
      "Las variantes evitan crear un producto distinto por cada talla, color o porción.",
      "En Whasalia activas «Tiene variantes» al editar un producto y agregas cada una con su nombre y sus opciones (por ejemplo, talla M). Cada variante puede tener su propio SKU, precio y existencias; si dejas el precio vacío, usa el del producto. En «Nuevo pedido» eliges la variante al agregar el producto.",
      "Con variantes, la IA y tus clientes ven todo junto y el stock se controla por cada versión.",
    ],
  },
  "atributo-de-producto": {
    term: "Atributo de producto",
    short: "Un dato que describe tus productos, como la marca o los alérgenos, y que la IA usa para buscar y filtrar.",
    body: [
      "Los atributos ordenan lo que vendes con datos propios de tu rubro: marca, material, dormitorios, alérgenos.",
      "En Whasalia los ves en Ajustes → Configuración del negocio → Industria y módulos, en «Atributos de productos». Tu tipo de negocio trae algunos «del sector» y puedes agregar los tuyos: texto, número, lista de una o varias opciones, o Sí / No. Si marcas «Filtrable», los clientes y la IA pueden filtrar por ese dato.",
      "Así la IA responde preguntas como «¿tienes algo vegetariano?» sin que lo escribas en sus instrucciones.",
    ],
  },
  "perfil-de-envio": {
    term: "Perfil de envío",
    short: "Una regla de costo de envío de la tienda online: gratis, precio fijo, por peso o pago en destino.",
    body: [
      "El perfil de envío define cuánto paga el cliente para recibir su pedido de la tienda online.",
      "En Whasalia los creas en Tienda online → Envíos con «Nuevo perfil». Hay cuatro tipos: «Gratis», «Precio fijo por envío», «Por peso» (con rangos en kg) y «Pago de envío en destino», en el que el cliente le paga al courier o a la agencia al recibir. Cada perfil puede tener un tiempo de entrega y un monto de «Envío gratis desde». El cliente elige uno en el checkout.",
      "Para publicar la tienda necesitas al menos un perfil activo o el recojo en tienda.",
    ],
  },
  "metodo-de-pago": {
    term: "Método de pago",
    short: "Una forma en que tu cliente te paga, como un QR de billetera, una transferencia o efectivo, que verificas a mano.",
    body: [
      "Los métodos de pago le dicen al cliente cómo pagarte después de hacer su pedido.",
      "En Whasalia los agregas en Ajustes → Configuración del negocio → Pedidos y pagos. Los tipos son «Código QR (billetera)», «Transferencia bancaria», «Efectivo», «Tarjeta contra entrega» y «Otro», con sus instrucciones y, si quieres, la imagen del QR. Con «Pedir comprobante», al cliente se le pide una captura del pago.",
      "Whasalia no cobra estos pagos por ti: llegan directo a tu cuenta y tu equipo los verifica.",
    ],
  },
  "comprobante-de-pago": {
    term: "Comprobante de pago",
    short: "La captura del pago que envía el cliente para que tu equipo lo verifique y marque el pedido como pagado.",
    body: [
      "El comprobante evita dar por pagado un pedido sin haberlo revisado.",
      "En Whasalia, si el método de pago pide comprobante, el pedido queda en «Esperando comprobante». Cuando el cliente envía la imagen por el chat, se guarda en el pedido, el pago pasa a «Por verificar» y la conversación se marca como no leída. En el detalle del pedido ves el «Comprobante de pago» y pulsas «Marcar como pagado».",
      "El filtro «Por verificar» de Pedidos te muestra los pagos que faltan revisar.",
    ],
  },
  "lista-de-espera": {
    term: "Lista de espera",
    short: "Los clientes que pidieron que les avises por WhatsApp cuando un producto agotado vuelva a tener stock.",
    body: [
      "La lista de espera convierte un «no hay» en una venta futura.",
      "En Whasalia el cliente toca «Notifícame disponibilidad» en un producto agotado de tu tienda online y queda en Lista de espera. Cuando repones el stock, pulsas «Avisar» o «Avisar a todos» y le llega un WhatsApp. Si pasaron más de 24 horas desde su último mensaje, el aviso sale con la plantilla «Notificar llegada de stock».",
      "Aparece en el menú con los módulos de productos y pedidos.",
    ],
  },
  "catalogo-en-pdf": {
    term: "Catálogo en PDF",
    short: "Tu catálogo descargable, armado con un diseño en Whasalia o subido por ti, que la IA puede enviar por el chat.",
    body: [
      "Muchos clientes piden «el catálogo» para verlo con calma o reenviarlo.",
      "En Whasalia lo preparas en Tienda online → Catálogo: eliges diseño, productos, qué datos se ven, textos y formas de pago, o subes tu propio PDF. Lo descargan tu equipo y tus clientes desde la tienda. Con «Enviar el PDF cuando un cliente pide el catálogo», el agente de IA lo manda por el chat; si tu tienda está publicada, comparte el enlace de la tienda.",
      "En el plan gratis el PDF lleva al pie «Generado por Whasalia.com»; con el plan pago sale sin esa marca.",
    ],
  },
  "catalogo-de-whatsapp": {
    term: "Catálogo de WhatsApp",
    short: "Tus productos dentro de tu WhatsApp, con el ícono de tienda, el carrito y las fichas, cargados desde Whasalia.",
    body: [
      "El catálogo de WhatsApp permite que el cliente vea tus productos y arme un carrito sin salir del chat.",
      "En Whasalia lo conectas en Tienda online → WhatsApp con el enlace del feed de productos, que configuras una vez en Meta Commerce Manager. Meta lee tus productos cada hora. Whasalia es la fuente principal: lo que edites directo en Meta se reemplaza. Los carritos que te envían llegan a Pedidos.",
      "El feed de productos es una exportación de tu catálogo y está incluido en el plan pago.",
    ],
  },
  profesional: {
    term: "Profesional",
    short: "Una persona que atiende citas en tu negocio, con sus días, su horario y los servicios que realiza.",
    body: [
      "Registrar a cada profesional permite ofrecer solo los horarios en que de verdad puede atender.",
      "En Whasalia se activan con el módulo «Profesionales y agenda» y su sección se llama según tu negocio (por ejemplo, Doctores, Barberos o Terapeutas). Cada uno tiene su perfil, su disponibilidad, sus ausencias y los servicios que realiza. Puedes vincularlo a un miembro del equipo con «Usuario del CRM» para que conecte su propio Google Calendar.",
      "La IA solo ofrece horarios libres de los profesionales marcados como «Disponible para reservas».",
    ],
  },
  servicio: {
    term: "Servicio",
    short: "Lo que ofreces con precio y duración, que la IA informa y agenda, y que puedes mostrar en tu tienda online.",
    body: [
      "Un servicio es una cita con contenido: un corte, una consulta, una clase.",
      "En Whasalia se activan con el módulo «Servicios» y su sección se llama según tu negocio (Servicios, Tratamientos o Cursos). Cada uno tiene nombre, categoría, precio (o «Precio «desde»») y duración. Si está «Activo», la IA lo ofrece, y la cita dura lo que dura el servicio.",
      "También puedes mostrarlo en tu tienda online para que el cliente lo reserve o lo pague desde ahí.",
    ],
  },
  "capacidad-por-horario": {
    term: "Capacidad por horario",
    short: "Cuántas reservas se aceptan al mismo tiempo cuando no se asignan a una persona del equipo, por ejemplo las mesas.",
    body: [
      "En un restaurante no se reserva con una persona, sino un lugar. La capacidad dice cuántas reservas caben en el mismo horario.",
      "En Whasalia se configura en Ajustes → Configuración del negocio → Industria y módulos, en «Máximo de reservas por horario». Aparece con el módulo de reservas en los tipos de negocio en que las reservas no se asignan a un profesional.",
      "Cuando un horario llega al máximo, deja de ofrecerse a los clientes.",
    ],
  },
  captacion: {
    term: "Captación",
    short: "Un propietario que quiere vender o alquilar su inmueble con tu inmobiliaria, registrado en Whasalia.",
    body: [
      "En una inmobiliaria, captar propiedades es tan importante como venderlas.",
      "En Whasalia, con el tipo de negocio Inmobiliaria, aparece la sección Captación. La IA registra a los propietarios desde el chat, o tu equipo crea una con «Nueva captación». Cada una pasa por los estados Nueva, Contactado, Evaluada, Firmada, Descartada y Publicada, y se ve como tablero o lista.",
      "Con «Publicar como propiedad», un administrador crea la propiedad en el catálogo con sus datos y fotos.",
    ],
  },
  "perfil-del-lead": {
    term: "Perfil del lead",
    short: "Lo que busca un cliente inmobiliario (operación, zona, presupuesto, tipo de propiedad) con un puntaje de 0 a 100.",
    body: [
      "El perfil del lead resume qué busca el cliente para mostrarle propiedades que le sirvan.",
      "En Whasalia lo ves en el panel del contacto dentro del chat, en inmobiliarias. La IA lo completa mientras conversa y tu equipo lo puede editar: operación, zonas, tipo de propiedad, presupuesto, dormitorios, financiamiento, plazo y si quiere alertas de nuevas propiedades. El puntaje sube con datos completos, presupuesto, financiamiento, plazo e interacción.",
      "En «Coincidencias» ves las propiedades activas que encajan y las envías con «Enviar al chat».",
    ],
  },
  "asignacion-de-leads": {
    term: "Asignación de leads",
    short: "Reglas que asignan cada lead inmobiliario calificado a un agente o a un grupo según operación, zona y presupuesto.",
    body: [
      "La asignación de leads lleva cada cliente al asesor que conoce esa zona o ese tipo de operación.",
      "En Whasalia se configura en Ajustes → Configuración del negocio → Asignación de leads, en inmobiliarias. Cada regla tiene condiciones y un destino: «Un agente» o «Un equipo (por turnos)». Se evalúan de arriba hacia abajo y gana la primera que coincide. Solo se asignan conversaciones que aún no tienen responsable.",
      "Solo los administradores cambian las reglas.",
    ],
  },
  "categoria-de-plantilla": {
    term: "Categoría de plantilla",
    short: "El tipo de plantilla de WhatsApp que pide Meta: Marketing, Utilidad o Autenticación.",
    body: [
      "Meta clasifica cada plantilla según para qué sirve. La categoría define cómo la revisa y cómo la cobra.",
      "En Whasalia la eliges en el editor de la plantilla, en Ajustes → Plantillas: «Marketing» para promociones y novedades, «Utilidad» para confirmaciones, recordatorios y pedidos, y «Autenticación» para códigos de verificación. En las de autenticación Meta escribe el texto y tú solo eliges en cuántos minutos vence el código.",
      "Meta puede cambiar la categoría si considera que el contenido corresponde a otra. Meta cobra por conversación según su tarifa.",
    ],
  },
  "limite-de-difusiones": {
    term: "Límite de difusiones del plan gratis",
    short: "La cantidad máxima de envíos de difusión por mes del plan gratis; con el plan mensual no hay límite.",
    body: [
      "Cada contacto que recibe una difusión cuenta como un envío. Los envíos que fallan no cuentan.",
      "En Whasalia el plan gratis tiene un límite de envíos de difusión por ciclo mensual, que empieza cada mes en la fecha en que creaste tu cuenta. En Difusiones ves cuántos envíos llevas y cuándo vuelve a cero el conteo. Si una difusión va a más contactos de los que te quedan, eliges menos contactos o te suscribes al plan.",
      "Con el plan mensual los envíos de difusión no tienen límite. Las difusiones no usan créditos de Whasalia.",
    ],
  },
  disparador: {
    term: "Disparador",
    short: "El evento que pone en marcha una automatización o un flujo: un mensaje, una palabra clave, una etiqueta, una hora.",
    body: [
      "Toda automatización empieza con un disparador; después vienen los pasos.",
      "En Whasalia una automatización puede empezar con «Mensaje nuevo recibido», «Primer mensaje del contacto», «Coincide con palabra clave», «Contacto nuevo creado», «Conversación asignada», «Etiqueta agregada», «Programada», «El cliente no respondió» o «Llega desde un anuncio o enlace». Un flujo se activa con una palabra clave, con el primer mensaje del cliente o solo de forma manual.",
      "Varios disparadores se afinan: en «Etiqueta agregada» eliges la etiqueta, en «Conversación asignada» a quién se asignó y en «Programada» los días, la hora y los contactos.",
    ],
  },
  ejecucion: {
    term: "Ejecución",
    short: "Cada vez que una automatización o un flujo corre para un cliente, con el registro de lo que hizo.",
    body: [
      "Una ejecución es una pasada completa: el disparador ocurrió y Whasalia hizo los pasos.",
      "En Whasalia la lista de Automatizaciones muestra cuántas ejecuciones lleva cada una y cuándo fue la última; con «Ver registros» abres cada ejecución con su estado (correcta, parcial o fallida) y sus pasos. En un flujo, «Ejecuciones» muestra las 50 más recientes con su estado: Activa, Completada, Transferida, Tiempo agotado, Pausada por un agente o Fallida, y las variables capturadas.",
      "Revisar las ejecuciones es la forma más rápida de saber por qué algo no se envió.",
    ],
  },
  "menu-numerado": {
    term: "Menú numerado",
    short: "Una forma de mostrar las opciones de un flujo como texto con números, para que el cliente responda con el número.",
    body: [
      "Los botones y las listas son cómodos, pero tienen límites de cantidad y de largo. El menú numerado envía las opciones como texto: «1. …», «2. …».",
      "En Whasalia lo eliges en los pasos «Enviar botones» y «Enviar lista» de un flujo, en «Cómo se muestra» → «Texto numerado». Acepta hasta 10 opciones. El cliente responde con el número (1, 2, «dos», «opción 2») o con el nombre de la opción, y en «Así lo verá el cliente» ves el mensaje antes de guardarlo.",
      "Con botones o con lista el cliente también puede escribir el número o el nombre de la opción en lugar de tocarla.",
    ],
  },
  "estado-de-whatsapp": {
    term: "Estado de WhatsApp (publicar)",
    short: "Publicar en tu estado de WhatsApp con ayuda de Whasalia: te envía la foto o el video con el texto, listos para compartir.",
    body: [
      "Meta no permite publicar estados de WhatsApp por API, así que ningún sistema puede subirlos directamente.",
      "En Whasalia eliges «Estado de WhatsApp» como destino en Publicaciones. A la hora de la publicación, Whasalia envía la foto o el video con el texto a los números que configuraste, desde tu WhatsApp, con un enlace a una página con «Compartir en WhatsApp», «Descargar» y «Copiar texto».",
      "Si pasaron más de 24 horas desde que ese número le escribió a tu negocio, el aviso sale con la plantilla «Estado listo para publicar», que debe estar aprobada por Meta.",
    ],
  },
  "publicacion-programada": {
    term: "Publicación programada",
    short: "Una publicación que Whasalia envía sola en la fecha y hora que eliges.",
    body: [
      "Programar te deja preparar el contenido con tiempo y olvidarte del resto.",
      "En Whasalia, en Publicaciones → «Nueva publicación», eliges «Programar» y la fecha y hora. La ves en la pestaña «Programadas» hasta que sale y luego pasa al «Historial». Whasalia revisa cada 5 minutos, así que puede salir hasta 5 minutos después de la hora elegida.",
      "Mientras no haya salido puedes editarla o cancelarla.",
    ],
  },
  "calendario-de-publicaciones": {
    term: "Calendario de publicaciones",
    short: "Días y horas en que Whasalia publica sola uno de tus productos, con un texto escrito por la IA.",
    body: [
      "Publicar seguido mantiene vivo tu negocio, pero quita tiempo. El calendario lo hace por ti con tu catálogo.",
      "En Whasalia se activa en Publicaciones → «Automático y ajustes» → «Calendario semanal»: eliges días y horas, dónde publicar y el formato. Un día antes, Whasalia elige el producto que hace más tiempo no publicas y la IA escribe el texto siguiendo tus «Indicaciones para los textos de la IA».",
      "El texto de la IA usa créditos; si no te quedan, se usa un texto simple. Si elegiste aprobar lo automático, cada publicación queda «Por aprobar» antes de salir.",
    ],
  },
  // Reportes, notificaciones y cuenta
  "sesion-de-atencion": {
    term: "Sesión de atención",
    short: "Cada vez que un cliente vuelve a escribir para que lo atiendan; es la base con la que Reportes mide los tiempos de respuesta.",
    body: [
      "Una misma conversación puede tener muchas sesiones: el cliente escribe hoy por un pedido y la próxima semana por otro. Medir por sesión evita que un chat antiguo distorsione tus tiempos.",
      "En Whasalia una sesión empieza con el primer mensaje del cliente cuando no hay una sesión abierta: después de 24 horas de silencio desde la última respuesta o después de resolver la conversación. Una sesión sin responder sigue abierta hasta que alguien responde.",
      "Con las sesiones se calculan la primera respuesta, el porcentaje respondido dentro de tu meta (SLA), las sesiones respondidas por la IA o por personas y las sesiones sin respuesta. Lo explica «¿Cómo se calculan estas métricas?», en Reportes.",
    ],
  },
  "tasa-de-derivacion": {
    term: "Tasa de derivación",
    short: "El porcentaje de conversaciones que la IA pasó a una persona del equipo.",
    body: [
      "La tasa de derivación muestra cuánto resuelve la IA sola y cuánto necesita a tu equipo.",
      "En Whasalia la ves en Reportes → IA como «Tasa de derivación a personas», con el número de conversaciones derivadas, y por cada agente de IA en «Por agente de IA». En el Panel, el widget «IA hoy» muestra las derivadas a una persona en el día.",
      "Una tasa alta puede indicar que a la IA le falta información: completa las preguntas frecuentes, el catálogo o las instrucciones del agente IA.",
    ],
  },
  "conversion-a-pedido": {
    term: "Conversión a pedido",
    short: "Qué parte de las conversaciones del periodo terminó en un pedido.",
    body: [
      "La conversión a pedido mide qué tan bien tus chats se convierten en ventas.",
      "En Whasalia aparece en Reportes → Ventas. Cuenta las conversaciones con mensajes del cliente en el periodo que tienen un pedido no cancelado, frente al total de conversaciones del periodo.",
      "Si muchos pedidos quedan pendientes o cancelados, revisa el seguimiento y los métodos de pago.",
    ],
  },
  "horas-pico": {
    term: "Horas pico",
    short: "Los días y las horas en que más mensajes te escriben tus clientes.",
    body: [
      "Conocer tus horas pico te ayuda a decidir cuándo reforzar al equipo o dejar que la IA atienda.",
      "En Whasalia están en Reportes → Volumen, en el mapa de calor «Horas pico»: mensajes recibidos por día de la semana y hora, con la zona horaria de tu negocio. «Hora más ocupada» te dice el momento con más mensajes del periodo.",
      "Si un canal crece mucho, quizá convenga asignarle un agente de IA o un grupo de atención propio.",
    ],
  },
  "comprobante-electronico": {
    term: "Boleta o factura electrónica",
    short: "El comprobante electrónico de SUNAT que recibes por cada cobro del plan mensual: factura con RUC y boleta con DNI, CE o pasaporte.",
    body: [
      "En Perú cada pago lleva su comprobante electrónico. Si quieres usar el gasto en la contabilidad de tu empresa, necesitas factura con su RUC.",
      "En Whasalia el tipo sale del documento de tus «Datos de facturación»: con RUC se emite factura; con DNI, CE o pasaporte (PA), boleta. Sale a nombre del «Nombre o razón social» que escribiste.",
      "En Ajustes → Facturación, la tabla de cobros muestra cada comprobante en la columna «Comprobante» («Boleta …» o «Factura …») y lo descargas desde ahí. Mientras se emite, dice «En proceso».",
    ],
  },
  "vencimiento-de-creditos": {
    term: "Vencimiento de créditos",
    short: "La fecha hasta la que puedes usar tus créditos; los del plan mensual vencen al renovarse el plan y no se acumulan.",
    body: [
      "Los créditos tienen fecha de vencimiento: los que no usas a tiempo se pierden.",
      "En Whasalia, los créditos del plan mensual y los créditos adicionales vencen cada vez que se renueva el plan: ese día recibes los créditos del nuevo mes, sin sumar los que sobraron. En el plan gratis, los créditos gratis se renuevan cada mes en la fecha en que creaste tu cuenta: lo que sobró vence y vuelves a tener la cantidad completa.",
      "En Ajustes → Créditos ves cuántos créditos vencen y cuándo («… créditos vencen el …» o, con el plan, «… créditos se renuevan el …»). En «Movimientos», los que vencieron aparecen como «Vencimiento».",
    ],
  },
  "widget-del-panel": {
    term: "Widget del Panel",
    short: "Cada tarjeta del Panel de Whasalia: un número, un gráfico o una lista que eliges ver al entrar.",
    body: [
      "Los widgets te muestran de un vistazo qué pasa hoy en tu negocio, sin abrir los reportes.",
      "En Whasalia hay widgets de cuenta, atención, ventas, inteligencia artificial y equipo, como «Sin responder», «Conversaciones atendidas hoy», «Pedidos hoy» o «Mis tareas». Con «Personalizar» los agregas, los quitas y los ordenas; los cambios son solo para ti.",
      "Algunos dependen de tu rol y tus módulos: «Créditos de IA» y «Respuestas gratis de WhatsApp» son solo para administradores, «Agenda de hoy» necesita reservas, «Pedidos hoy» necesita pedidos y «Leads calientes» es para inmobiliarias.",
    ],
  },
  "miembro-desactivado": {
    term: "Miembro desactivado",
    short: "Una persona del equipo que ya no puede entrar a tu negocio, pero cuyo historial se conserva y a la que puedes reactivar.",
    body: [
      "Desactivar sirve cuando alguien deja de trabajar contigo, por un tiempo o para siempre, y quieres cortar su acceso sin perder lo que hizo.",
      "En Whasalia se hace en Ajustes → Miembros con «Desactivar». La persona ya no puede abrir el negocio (tampoco con el Conector MCP), sus conversaciones abiertas quedan sin asignar y su historial se conserva. En la lista aparece como «Desactivado» y con «Reactivar» vuelve a entrar, sin una nueva invitación.",
      "Un administrador puede desactivar agentes; a administradores y propietarios solo los desactiva un propietario. Nadie puede desactivarse a sí mismo.",
    ],
  },
  // Integraciones y API
  woocommerce: {
    term: "WooCommerce",
    short: "La tienda online de WordPress; Whasalia sincroniza sus productos y pedidos, y le puede enviar los pedidos hechos por chat.",
    body: [
      "WooCommerce convierte un sitio de WordPress en una tienda online, con su catálogo, su carrito y sus pedidos.",
      "En Whasalia lo conectas en Ajustes → Integraciones con la dirección de tu tienda y una clave de la API REST de WooCommerce (Consumer key y Consumer secret); no hay que instalar ningún plugin. Tus productos, con precio, stock, fotos y variantes, llegan a tu catálogo y se actualizan cada 6 horas; los pedidos de tu web llegan a Pedidos cada 15 minutos.",
      "Es la única tienda a la que Whasalia también envía pedidos: con el botón «Enviar a WooCommerce» del pedido o solos, apenas se crean o al confirmarse o pagarse. En tu tienda descuentan stock y disparan lo que tengas configurado allí, como tus correos o tu facturación.",
    ],
  },
  vtex: {
    term: "VTEX",
    short: "Plataforma de comercio electrónico para tiendas grandes; Whasalia importa su catálogo con precio y stock, y sus pedidos.",
    body: [
      "VTEX es una plataforma de e-commerce que usan tiendas con catálogos grandes.",
      "En Whasalia la conectas en Ajustes → Integraciones con el nombre de tu cuenta VTEX y el AppKey y el AppToken de una clave de aplicación que pueda leer el catálogo y los pedidos (OMS). El catálogo se actualiza cada 6 horas y los pedidos cada 15 minutos.",
      "Los datos van de VTEX a Whasalia: los pedidos hechos por chat no se crean en VTEX.",
    ],
  },
  prestashop: {
    term: "PrestaShop",
    short: "Software de tienda online; Whasalia importa sus productos, su stock y sus pedidos.",
    body: [
      "PrestaShop es un software de tienda online que se instala en tu propio servidor o hosting.",
      "En Whasalia lo conectas en Ajustes → Integraciones con la dirección de tu tienda y una clave del webservice de PrestaShop que pueda ver productos, stock, pedidos, clientes y direcciones. Necesita PrestaShop 1.7 o más reciente.",
      "Los productos se actualizan cada 6 horas y los pedidos cada 15 minutos. Los pedidos hechos por chat no se envían a PrestaShop.",
    ],
  },
  odoo: {
    term: "Odoo",
    short: "ERP del que Whasalia trae tus productos y al que envía los pedidos del chat como cotizaciones.",
    body: [
      "Odoo es un sistema de gestión (ERP) con ventas, inventario, facturación y otras áreas del negocio.",
      "En Whasalia lo conectas en Ajustes → Integraciones con la dirección de tu Odoo, la base de datos, tu usuario (correo) y una clave de API de Odoo. Tus productos llegan al catálogo con precio y stock, y se actualizan cada 6 horas.",
      "En cada pedido de Whasalia, el botón «Enviar a Odoo» crea una cotización en Odoo. En Odoo Online, la API externa solo está en el plan Personalizado de Odoo; con Odoo instalado no hay esa restricción.",
    ],
  },
  "zoho-crm": {
    term: "Zoho CRM",
    short: "CRM externo con el que Whasalia sincroniza tus contactos, negocios y chats cerrados, en uno o en ambos sentidos.",
    body: [
      "Zoho CRM es un CRM en la nube que muchas empresas usan para gestionar sus ventas.",
      "En Whasalia lo conectas en Ajustes → Integraciones con «Conectar con Zoho». Cada contacto nuevo se crea en Zoho como Lead, sin duplicar; tus negocios del embudo pasan a Deals con la etapa que elijas, y al cerrar un chat se puede agregar una nota en Zoho. Si quieres, los cambios hechos en Zoho también vuelven a Whasalia.",
      "La integración es gratis en todos los planes. Solo la nota con el resumen de la IA usa el crédito del resumen.",
    ],
  },
  "permisos-de-clave-api": {
    term: "Permisos de una clave de API",
    short: "Lo que una clave de API puede leer o cambiar en tu negocio: todo, o solo contactos, conversaciones, mensajes, catálogo, pedidos, reservas, CRM o el Conector MCP.",
    body: [
      "Darle a cada clave solo los permisos que necesita limita lo que podría hacer alguien que la consiga.",
      "En Whasalia los eliges al crear la clave, en «Permisos»: «Lectura total», «Lectura y escritura total», «Contactos y etiquetas», «Conversaciones y mensajes (lectura)», «Enviar mensajes», «Catálogo», «Pedidos», «Reservas / citas», «CRM: oportunidades, tareas, equipo» y «Conector MCP». Un permiso de un recurso deja leerlo y cambiarlo.",
      "Para enviar mensajes hace falta «Enviar mensajes» o «Lectura y escritura total». «Conector MCP» no viene incluido en «Lectura y escritura total»: hay que marcarlo aparte.",
    ],
  },
  "registro-del-conector": {
    term: "Registro del conector MCP",
    short: "La lista de cambios que hicieron en tu negocio las apps conectadas por MCP, con un botón para deshacer cada uno.",
    body: [
      "Cuando una IA hace cambios por ti, conviene ver qué cambió y poder revertirlo.",
      "En Whasalia está en Ajustes → Conector MCP, en «Cambios hechos por el conector». Cada línea dice qué app hizo qué, por ejemplo crear una etiqueta o pausar una automatización. Con «Deshacer» se borra lo que se creó o se vuelven los datos de antes, y el cambio queda marcado como «Deshecho».",
      "Se pueden deshacer los cambios en agentes de IA, preguntas frecuentes, automatizaciones, flujos, respuestas rápidas, reglas de comentarios, reglas de los botones de plantillas, etiquetas y embudos; los mensajes enviados no. Un administrador ve y deshace los cambios de todos; un agente, solo los suyos.",
    ],
  },
  sincronizacion: {
    term: "Sincronización",
    short: "La copia automática de datos entre Whasalia y otro sistema, como tu tienda online, tu ERP o tu CRM.",
    body: [
      "Sincronizar evita tener que copiar a mano los mismos datos en dos sistemas.",
      "En Whasalia, con WooCommerce, VTEX y PrestaShop los productos se actualizan cada 6 horas y los pedidos cada 15 minutos; con Odoo, solo los productos. Con «Sincronizar productos» e «Importar pedidos» lo haces al momento. Los productos que ya no están en la tienda se desactivan, y los pedidos importados no le escriben al cliente.",
      "Con «Pausar sincronización» la detienes sin perder la conexión. Si los datos de acceso dejan de valer, la integración muestra «Revisa la conexión» y no se vuelve a sincronizar sola hasta que los corrijas. Con Zoho CRM, en cambio, eliges la dirección: de Whasalia a Zoho, de Zoho a Whasalia o en ambos sentidos.",
    ],
  },
}

export const HELP_ES: Record<string, HelpText> = {
  "crear-cuenta-y-primeros-pasos": {
    title: "Crear tu cuenta y primeros pasos",
    summary: "Crea tu cuenta gratis de Whasalia y deja lista la atención con IA: datos del negocio, agente, canal y equipo.",
    sections: [
      {
        heading: "Crear la cuenta",
        steps: [
          "Entra a whasalia.com y pulsa «Regístrate gratis».",
          "Escribe tu nombre completo, el nombre del negocio, el tipo de negocio, tu país, tu correo y una contraseña.",
          "Pulsa «Enviar código» y escribe el código de 6 dígitos que llega a tu correo.",
          "Listo: entras al panel. Si aparecen «Continuar con Google» o «Continuar con Facebook», también puedes registrarte con esa cuenta y luego completar los datos del negocio.",
        ],
      },
      {
        heading: "El asistente «Configura tu negocio»",
        paragraphs: [
          "Al entrar se abre el asistente «Configura tu negocio», que te pide lo más importante paso a paso: tu negocio, contacto, horario, qué vendes, preguntas frecuentes y tu agente de IA. Si prefieres hacerlo después, pulsa «Lo configuraré luego» y retómalo desde el Panel con «Continuar configuración».",
        ],
      },
      {
        heading: "Qué incluye la cuenta gratis",
        paragraphs: [
          "El plan gratis no vence. Incluye todo el CRM, la bandeja compartida, usuarios ilimitados, reportes, hasta 2 automatizaciones activas (entre automatizaciones, flujos y reglas de comentarios), que no usan créditos, 1 cuenta conectada por servicio y créditos gratis para la IA que se renuevan cada mes.",
        ],
      },
      {
        heading: "Sigue la lista «Pon en marcha tu cuenta»",
        paragraphs: ["En el Panel verás una lista de pasos con su avance. Te recomendamos este orden:"],
        steps: [
          "Completa los datos de tu negocio: horarios, teléfono y dirección, para que la IA responda bien.",
          "Crea tu agente de IA desde una plantilla.",
          "Entrénalo con lo que debe saber de tu negocio.",
          "Pruébalo chateando como si fueras un cliente.",
          "Conecta tu WhatsApp, Instagram, Messenger o chat web.",
          "Asigna tu agente al canal.",
        ],
      },
      {
        heading: "Elige tus módulos",
        paragraphs: [
          "Según el tipo de negocio que elegiste se activan módulos recomendados. Puedes cambiarlos en Ajustes → Configuración del negocio → Industria y módulos: Citas y reservas, Profesionales y agenda, Servicios, Productos, Pedidos y otros. Allí también cambias cómo se llaman las cosas en tu negocio.",
        ],
      },
      {
        heading: "Invita a tu equipo",
        paragraphs: [
          "En Ajustes → Miembros pulsa «Invitar». No se cobra por usuario, así que puedes sumar a todos los que atienden. Más detalles en la guía de equipo y permisos.",
        ],
      },
    ],
  },
  "conectar-whatsapp": {
    title: "Conectar WhatsApp (coexistencia y número nuevo)",
    summary: "Conecta tu número de WhatsApp a Whasalia con la API oficial de Meta: conservando la app WhatsApp Business del celular (coexistencia) o como número solo API.",
    sections: [
      {
        heading: "Antes de empezar",
        bullets: [
          "Necesitas ser administrador del negocio en Whasalia.",
          "Ten a mano tu cuenta de Facebook: Meta te pedirá iniciar sesión y elegir o crear tu cuenta de WhatsApp Business.",
          "Whasalia usa solo la API oficial de Meta (Cloud API) con su registro integrado. No usa WhatsApp Web ni apps no oficiales.",
          "Un número solo puede estar conectado en un negocio de Whasalia a la vez.",
          "En el plan gratis puedes conectar 1 número de WhatsApp. Con el plan mensual conectas los que quieras: cada número tiene su propia tarjeta en Canales, su agente de IA y su menú de bienvenida.",
        ],
      },
      {
        heading: "Elige cómo conectar tu número",
        bullets: [
          "Coexistencia: app WhatsApp Business + Whasalia. Para el número que ya usas en la app WhatsApp Business. Sigue funcionando en el celular y además llega a Whasalia. Traes tus contactos y el historial de chats (hasta 6 meses). Necesitas la app WhatsApp Business 2.24.17 o superior y abrirla al menos una vez cada 14 días.",
          "Límites de Meta en coexistencia: las llamadas de WhatsApp siguen llegando al celular; máximo 20 mensajes por segundo; no se sincronizan grupos, mensajes temporales ni de una sola vista; las listas de difusión quedan en solo lectura; y se desvinculan los dispositivos vinculados, como WhatsApp Web.",
          "Solo API de WhatsApp (Cloud API): el número funciona solo en Whasalia, sin la app. Puedes recibir y contestar llamadas de WhatsApp desde la bandeja y tienes más capacidad de envío (hasta 80 mensajes por segundo). Se verifica con un código por SMS o llamada. Si el número ya está en WhatsApp, primero debes eliminar esa cuenta en la app; el historial del celular no se trae.",
        ],
      },
      {
        heading: "Pasos",
        steps: [
          "Ve a Canales y pulsa «Conectar canal».",
          "Elige WhatsApp.",
          "En «¿Cómo quieres conectar tu número?», elige «Coexistencia: app WhatsApp Business + Whasalia» o «Solo API de WhatsApp (Cloud API)».",
          "Solo API: si tu número ya tiene verificación en dos pasos, escribe su PIN de 6 dígitos en «PIN de verificación en dos pasos (opcional)». Si no tiene, Whasalia crea uno y lo guarda cifrado.",
          "Opcional: en «Agente de IA» elige el agente que responderá en este número, o deja «Sin agente (solo humanos)».",
          "Pulsa «Conectar WhatsApp». Se abre una ventana de Meta: inicia sesión con Facebook y elige o crea tu cuenta de WhatsApp Business y el número.",
          "En coexistencia, escanea con la app WhatsApp Business el código QR que te muestra Meta. En solo API, escribe el código que llega por SMS o llamada.",
          "Al terminar, Whasalia confirma la conexión y el número aparece en Canales.",
        ],
      },
      {
        heading: "Después de conectar",
        bullets: [
          "En coexistencia, mantén la app abierta unos minutos: llegan tus contactos y el historial de chats, marcado como «Historial importado». Lo que respondes desde el celular aparece en la bandeja como «Enviado desde el celular (WhatsApp Business)».",
          "Agente de IA: en la tarjeta del número, elígelo en «Agente de IA». Con «Sin agente (solo humanos)» atiende solo tu equipo. Cuando alguien responde desde la bandeja o, en coexistencia, desde el celular, la IA se pausa en esa conversación.",
          "Menú de bienvenida: pulsa «Configurar» en la tarjeta para que el cliente elija una opción al escribir por primera vez y lo atienda el agente o la persona que elegiste.",
          "Para enviar plantillas, agrega un método de pago en WhatsApp Manager. Meta cobra las plantillas según sus tarifas oficiales; Whasalia no añade recargo.",
          "Llamadas: en un número solo API, el recuadro «Llamadas de WhatsApp» de la tarjeta tiene «Activar llamadas». Las llamadas suenan en la bandeja y se contestan desde el navegador. Meta pide que el número tenga un límite de mensajes de 2.000 destinatarios únicos al día o más.",
          "Con «Editar», en el menú de la tarjeta, cambias el nombre y el propósito del canal (por ejemplo Ventas o Soporte).",
        ],
      },
      {
        heading: "Qué recibes y qué puedes enviar",
        bullets: [
          "Recibes textos, fotos, videos, audios y notas de voz, documentos, stickers, ubicaciones, respuestas a botones, reacciones y pedidos hechos desde el catálogo de WhatsApp.",
          "Desde la bandeja envías texto, imágenes, videos, audios y PDF de hasta 16 MB, y puedes reaccionar a los mensajes.",
          "Los mensajes con opciones, como el menú de bienvenida, se envían con botones o listas de WhatsApp.",
          "Si el cliente llega desde un anuncio de clic a WhatsApp o desde un enlace de campaña, Whasalia guarda ese origen en el contacto.",
        ],
      },
      {
        heading: "Ventana de 24 horas y plantillas",
        paragraphs: [
          "Puedes escribir mensajes libres hasta 24 horas después del último mensaje del cliente. En la conversación ves cuánto tiempo queda.",
          "Cuando la ventana vence, la caja de respuesta muestra «Ventana vencida: usa una plantilla». Pulsa «Enviar plantilla», elige una plantilla aprobada y completa sus variables. Las plantillas se crean en Ajustes → Plantillas y Meta las revisa antes de aprobarlas. También sirven para escribirle primero a un cliente y para las difusiones.",
        ],
      },
      {
        heading: "Pausar o reactivar el canal",
        paragraphs: [
          "Si necesitas dejar de atender por un canal un tiempo sin eliminarlo, un administrador abre el menú de su tarjeta en Canales y pulsa «Pausar». Funciona igual en todos los canales.",
          "Mientras el canal está «En pausa», Whasalia ignora lo que llega por él (mensajes, comentarios y llamadas), no responde (ni la IA, ni los flujos, ni las automatizaciones) y no se puede enviar nada desde la bandeja por ese canal. La tarjeta lo explica con un aviso. Lo que llegó durante la pausa no aparece después en la bandeja.",
          "Para volver a atender, pulsa «Reactivar» en el mismo menú.",
        ],
      },
      {
        heading: "Desconectar y problemas comunes",
        bullets: [
          "Para desconectar un número, abre el menú de su tarjeta y pulsa «Eliminar». Las conversaciones se conservan marcadas como «cuenta desconectada»; si vuelves a conectar el mismo número, regresan a él.",
          "«No se pudo cargar el SDK de Facebook»: desactiva el bloqueador de anuncios o de contenido en Whasalia y vuelve a intentarlo.",
          "«Se canceló la conexión con Facebook» o «No recibimos la cuenta de WhatsApp desde Facebook»: la ventana de Meta se cerró antes de terminar. Empieza de nuevo y completa todos los pasos.",
          "El número ya está conectado: un número solo puede estar en un negocio de Whasalia. Elimínalo primero del otro negocio.",
          "La tarjeta muestra «Error» con un aviso de que no se pudo registrar el número: revisa el PIN de verificación en dos pasos, elimina el canal y vuelve a conectarlo.",
          "Coexistencia: si ves «No se pudo solicitar el historial de chats», los mensajes nuevos igual llegan. Recuerda abrir la app al menos una vez cada 14 días.",
          "No puedes enviar plantillas: revisa que estén aprobadas en Ajustes → Plantillas y que tu cuenta tenga un método de pago en WhatsApp Manager.",
        ],
      },
    ],
  },
  "conectar-instagram": {
    title: "Conectar Instagram",
    summary: "Recibe y responde en la bandeja de Whasalia los mensajes directos de tu cuenta profesional de Instagram, y responde solo los comentarios de tus publicaciones.",
    sections: [
      {
        heading: "Requisitos",
        bullets: [
          "Ser administrador del negocio en Whasalia.",
          "Una cuenta profesional de Instagram vinculada a una página de Facebook que tú administres.",
          "En la app de Instagram, con la cuenta del negocio, ve a Configuración → Mensajes y respuestas a historias → Herramientas conectadas y activa «Permitir acceso a los mensajes». Sin esto, los mensajes directos no llegan a Whasalia.",
          "Una cuenta de Instagram solo puede estar conectada en un negocio de Whasalia a la vez.",
          "En el plan gratis puedes conectar 1 cuenta de Instagram; con el plan mensual, las que quieras.",
        ],
      },
      {
        heading: "Pasos",
        steps: [
          "Ve a Canales y pulsa «Conectar canal».",
          "Elige Instagram.",
          "Pulsa «Continuar con Facebook», inicia sesión y acepta los permisos. Si Facebook te pregunta qué páginas compartir, marca la página vinculada a tu Instagram.",
          "De vuelta en Whasalia, en «Elige qué conectar», marca la cuenta (aparece como Instagram @usuario debajo de su página). Si quieres, marca también la página para atender Messenger.",
          "Opcional: escribe un propósito y elige el agente de IA.",
          "Pulsa «Conectar seleccionados». La cuenta aparece en Canales.",
        ],
      },
      {
        heading: "Qué recibes y qué puedes enviar",
        bullets: [
          "Recibes textos, fotos, videos, audios, archivos y reacciones. Las respuestas a tus historias llegan como mensajes de texto.",
          "Whasalia muestra el nombre y el @usuario del cliente cuando Meta los comparte.",
          "Desde la bandeja envías texto, imágenes, videos, audios y PDF de hasta 16 MB, y puedes reaccionar a los mensajes. Instagram muestra el texto tal cual, sin negritas.",
          "Los mensajes con opciones, como el menú de bienvenida, se ven como respuestas rápidas (hasta 13); con más opciones, como un menú numerado.",
          "Si el cliente llega desde un anuncio o un enlace de campaña, Whasalia guarda ese origen en el contacto.",
          "Comentarios: en Automatizaciones → Comentarios creas reglas que responden los comentarios de tus publicaciones y le escriben por privado a quien comentó. El mensaje privado se envía una sola vez por comentario, dentro de los 7 días (regla de Meta). Responder con texto fijo es gratis; con «Responder con IA», cada comentario respondido usa créditos.",
        ],
      },
      {
        heading: "Ventana de 24 horas",
        paragraphs: [
          "Puedes responder con mensajes libres hasta 24 horas después del último mensaje del cliente. En la conversación ves cuánto tiempo queda.",
          "Instagram no tiene plantillas. Cuando la ventana vence, la caja de respuesta muestra «Ventana vencida: espera a que el cliente escriba»: solo podrás responder cuando el cliente vuelva a escribir.",
        ],
      },
      {
        heading: "Agente de IA y menú de bienvenida",
        bullets: [
          "En la tarjeta de la cuenta, en Canales, elige el agente en «Agente de IA». Puedes usar un agente distinto en cada canal, o «Sin agente (solo humanos)».",
          "Con «Configurar» en «Menú de bienvenida», el cliente elige una opción al escribir por primera vez y lo atiende el agente o la persona que elegiste.",
          "Cuando alguien del equipo responde, la IA se pausa en esa conversación.",
        ],
      },
      {
        heading: "Desconectar y volver a conectar",
        bullets: [
          "Para desconectar, abre el menú de la tarjeta y pulsa «Eliminar». Las conversaciones se conservan marcadas como «cuenta desconectada»; si vuelves a conectar la misma cuenta, regresan a ella. Las reglas de comentarios de esa cuenta se reactivan solas.",
          "Para volver a conectar, por ejemplo para dar un permiso nuevo, elimina la cuenta y conéctala otra vez con «Continuar con Facebook». Mientras siga conectada aparece como «Ya conectado» y no se puede marcar.",
        ],
      },
      {
        heading: "Problemas comunes",
        bullets: [
          "Los mensajes directos no llegan: activa «Permitir acceso a los mensajes» en la app de Instagram (mira los requisitos).",
          "«Sin cuenta de Instagram profesional vinculada.»: cambia la cuenta a profesional en Instagram y vincúlala a tu página de Facebook. Luego conecta de nuevo.",
          "«Tu cuenta de Facebook no administra ninguna página (o no la seleccionaste).»: en la ventana de Facebook marca la página vinculada a tu Instagram, o pide acceso de administrador a esa página.",
          "«Cancelaste el inicio de sesión o no concediste los permisos necesarios.»: vuelve a intentarlo y acepta todos los permisos que pide Facebook.",
          "«La sesión de Facebook expiró o no se encontraron páginas.»: tienes 15 minutos para elegir qué conectar. Empieza otra vez desde «Conectar canal».",
          "«Conectado en otro negocio»: esa cuenta ya está en otro negocio de Whasalia. Elimínala allí primero.",
          "La tarjeta muestra un aviso de suscripción del webhook, o los mensajes dejan de salir con un error de token o de permisos: elimina la cuenta y conéctala de nuevo con «Continuar con Facebook».",
          "Las reglas de comentarios dicen «Falta permiso: vuelve a conectar la cuenta en Canales»: elimina la cuenta y conéctala de nuevo para dar el permiso de comentarios.",
        ],
      },
    ],
  },
  "conectar-messenger": {
    title: "Conectar Messenger (página de Facebook)",
    summary: "Recibe y responde en la bandeja de Whasalia los mensajes de tu página de Facebook, y responde solo los comentarios de tus publicaciones.",
    sections: [
      {
        heading: "Requisitos",
        bullets: [
          "Ser administrador del negocio en Whasalia.",
          "Administrar en Facebook la página que quieres atender.",
          "Una página solo puede estar conectada en un negocio de Whasalia a la vez.",
          "En el plan gratis puedes conectar 1 página de Facebook; con el plan mensual, las que quieras.",
        ],
      },
      {
        heading: "Pasos",
        steps: [
          "Ve a Canales y pulsa «Conectar canal».",
          "Elige Messenger.",
          "Pulsa «Continuar con Facebook», inicia sesión y acepta los permisos. Si Facebook te pregunta qué páginas compartir, marca las que quieres atender.",
          "De vuelta en Whasalia, en «Elige qué conectar», marca Messenger en cada página. Si la página tiene una cuenta de Instagram vinculada, también puedes marcarla. Con «Seleccionar todo» marcas todas las disponibles.",
          "Opcional: escribe un propósito y elige el agente de IA.",
          "Pulsa «Conectar seleccionados». Cada página aparece en Canales como un canal aparte.",
        ],
      },
      {
        heading: "Qué recibes y qué puedes enviar",
        bullets: [
          "Recibes textos, fotos, videos, audios, archivos y ubicaciones. Whasalia muestra el nombre del cliente cuando Meta lo comparte.",
          "Desde la bandeja envías texto, imágenes, videos, audios y PDF de hasta 16 MB. Messenger muestra el texto tal cual, sin negritas. En Messenger no se puede reaccionar a los mensajes desde Whasalia.",
          "Los mensajes con opciones, como el menú de bienvenida, se ven como respuestas rápidas (hasta 13); con más opciones, como un menú numerado.",
          "Si el cliente llega desde un anuncio o un enlace de campaña, Whasalia guarda ese origen en el contacto.",
          "Comentarios: en Automatizaciones → Comentarios creas reglas que responden los comentarios de tus publicaciones de Facebook y le escriben por privado a quien comentó. El mensaje privado se envía una sola vez por comentario, dentro de los 7 días (regla de Meta). Responder con texto fijo es gratis; con «Responder con IA», cada comentario respondido usa créditos.",
        ],
      },
      {
        heading: "Ventana de 24 horas",
        paragraphs: [
          "Puedes responder con mensajes libres hasta 24 horas después del último mensaje del cliente. En la conversación ves cuánto tiempo queda.",
          "Messenger no tiene plantillas en Whasalia. Cuando la ventana vence, la caja de respuesta muestra «Ventana vencida: espera a que el cliente escriba»: solo podrás responder cuando el cliente vuelva a escribir.",
        ],
      },
      {
        heading: "Agente de IA y menú de bienvenida",
        bullets: [
          "En la tarjeta de la página, en Canales, elige el agente en «Agente de IA». Cada página puede tener su propio agente, o «Sin agente (solo humanos)».",
          "Con «Configurar» en «Menú de bienvenida», el cliente elige una opción al escribir por primera vez y lo atiende el agente o la persona que elegiste.",
          "Cuando alguien del equipo responde, la IA se pausa en esa conversación.",
        ],
      },
      {
        heading: "Desconectar y volver a conectar",
        bullets: [
          "Para desconectar, abre el menú de la tarjeta y pulsa «Eliminar». Las conversaciones se conservan marcadas como «cuenta desconectada»; si vuelves a conectar la misma página, regresan a ella. Las reglas de comentarios de esa página se reactivan solas.",
          "Para volver a conectar, por ejemplo para dar un permiso nuevo, elimina la página y conéctala otra vez con «Continuar con Facebook». Mientras siga conectada aparece como «Ya conectado» y no se puede marcar.",
        ],
      },
      {
        heading: "Problemas comunes",
        bullets: [
          "«Tu cuenta de Facebook no administra ninguna página (o no la seleccionaste).»: en la ventana de Facebook marca la página, o pide acceso de administrador a esa página.",
          "«Cancelaste el inicio de sesión o no concediste los permisos necesarios.»: vuelve a intentarlo y acepta todos los permisos que pide Facebook.",
          "«La sesión de Facebook expiró o no se encontraron páginas.»: tienes 15 minutos para elegir qué conectar. Empieza otra vez desde «Conectar canal».",
          "«Conectado en otro negocio»: esa página ya está en otro negocio de Whasalia. Elimínala allí primero.",
          "La tarjeta muestra un aviso de suscripción del webhook, o los mensajes dejan de salir con un error de token o de permisos: elimina la página y conéctala de nuevo con «Continuar con Facebook».",
          "Las reglas de comentarios dicen «Falta permiso: vuelve a conectar la cuenta en Canales»: elimina la página y conéctala de nuevo para dar el permiso de comentarios.",
        ],
      },
    ],
  },
  "instalar-chat-web": {
    title: "Instalar el chat web en tu sitio",
    summary: "Agrega un chat flotante a tu página web y atiende esas conversaciones en la misma bandeja que WhatsApp e Instagram.",
    sections: [
      {
        heading: "Crear el chat",
        steps: [
          "Ve a Canales y pulsa «Conectar canal».",
          "Elige Chat web.",
          "Completa el título del chat, el color, el mensaje de bienvenida y la posición (abajo a la derecha o a la izquierda).",
          "En «Sitios permitidos» escribe tus dominios, uno por línea. Si lo dejas vacío, el chat funciona en cualquier sitio.",
          "En «Datos a pedir antes de chatear» marca si quieres pedir nombre, correo o teléfono.",
          "Pulsa «Conectar».",
        ],
      },
      {
        heading: "Pegar el código en tu web",
        paragraphs: [
          "Al terminar verás el código para tu sitio web. Cópialo y pégalo antes de la etiqueta de cierre </body> en todas las páginas donde quieras el chat. Si usas un creador de páginas, búscalo como código personalizado o script del sitio.",
          "Para cambiar el aspecto después, usa «Configurar widget» en la tarjeta del canal.",
        ],
      },
      {
        heading: "Atender los mensajes",
        bullets: [
          "Las conversaciones llegan a la Bandeja con el ícono del chat web.",
          "Puedes asignar un agente de IA al canal para que responda a cualquier hora.",
          "Los datos que pide el formulario quedan en la ficha del contacto.",
        ],
      },
    ],
  },
  "conectar-tiktok": {
    title: "Conectar TikTok",
    summary: "Conecta tu cuenta de TikTok Business con la autorización oficial de TikTok y responde los comentarios de tus videos desde Whasalia, a mano o con reglas automáticas.",
    sections: [
      {
        heading: "Requisitos",
        bullets: [
          "Ser administrador del negocio en Whasalia.",
          "Una cuenta de empresa de TikTok. Si es personal, cámbiala en TikTok: Perfil → ☰ → Ajustes y privacidad → Cuenta → Cambiar a cuenta de empresa.",
          "Una cuenta de TikTok solo puede estar conectada en un negocio de Whasalia a la vez.",
          "En el plan gratis puedes conectar 1 cuenta de TikTok; con el plan mensual, las que quieras.",
        ],
      },
      {
        heading: "Conectar la cuenta",
        steps: [
          "En Whasalia ve a Canales, pulsa «Conectar canal» y elige TikTok.",
          "Pulsa «Continuar con TikTok». Se abre TikTok.",
          "Inicia sesión con tu cuenta de empresa y acepta los permisos: información de la cuenta, videos y comentarios.",
          "Vuelves a Whasalia y ves la tarjeta de TikTok con el nombre y la foto de tu cuenta.",
        ],
      },
      {
        heading: "Ver y responder comentarios",
        steps: [
          "Ve a Automatizaciones → Comentarios → «Comentarios de tus publicaciones».",
          "Elige tu cuenta de TikTok y uno de tus videos.",
          "Verás los comentarios en vivo, marcados como Sin responder, Respondido u Oculto.",
          "Escribe tu respuesta: se publica en TikTok como tu cuenta. También puedes ocultar un comentario y volver a mostrarlo.",
        ],
      },
      {
        heading: "Respuestas automáticas",
        bullets: [
          "En Automatizaciones → Comentarios crea una regla con palabras clave (por ejemplo «precio» o «info») y elige a qué videos aplica, o a todos.",
          "Con texto fijo, responder es gratis. Si activas «Responder con IA», la IA escribe cada respuesta con la información de tu negocio y usa créditos.",
          "En TikTok la respuesta es pública, en el comentario; no se envía un mensaje privado.",
        ],
      },
      {
        heading: "Desconectar o volver a autorizar",
        paragraphs: [
          "Puedes desconectar la cuenta desde su tarjeta en Canales. Si TikTok pide volver a autorizar (por ejemplo, porque venció el permiso), la tarjeta lo indica: pulsa «Actualizar conexión» y vuelve a aceptar en TikTok.",
          "Los mensajes directos de TikTok dependen de que TikTok habilite su API de mensajes para Whasalia; por ahora se trabaja con los comentarios.",
        ],
      },
    ],
  },
  "conectar-telegram": {
    title: "Conectar Telegram",
    summary: "Conecta el bot de Telegram de tu negocio en minutos y atiende sus chats en la bandeja. Con Telegram Premium, también los chats de tu cuenta personal (Telegram Business).",
    sections: [
      {
        heading: "Requisitos",
        bullets: [
          "Ser administrador del negocio en Whasalia.",
          "Una cuenta de Telegram para crear el bot con @BotFather. Es gratis y no necesita aprobaciones.",
          "Un bot solo puede estar conectado en un negocio de Whasalia a la vez. Si el bot estaba conectado a otro programa, dejará de recibir mensajes allí.",
          "En el plan gratis puedes conectar 1 cuenta de Telegram; con el plan mensual, las que quieras.",
        ],
      },
      {
        heading: "Crear el bot y conectarlo",
        steps: [
          "En Telegram, abre @BotFather y escribe /newbot. En Whasalia tienes el botón «Abrir @BotFather».",
          "Ponle un nombre (por ejemplo «Tienda Ana») y un usuario que termine en «bot» (por ejemplo TiendaAnaBot).",
          "BotFather te responde con un token, parecido a 123456789:AAH… Cópialo completo.",
          "En Whasalia ve a Canales, pulsa «Conectar canal» y elige Telegram.",
          "Pega el token en «Token del bot». Opcional: cambia el nombre, escribe un propósito y elige el agente de IA.",
          "Pulsa «Conectar». Verás el «Enlace de tu bot» (t.me/…): compártelo en tu web y redes para que tus clientes te escriban.",
        ],
      },
      {
        heading: "Qué recibes y qué puedes enviar",
        bullets: [
          "El cliente abre el enlace de tu bot y le escribe. Un bot no puede escribir primero: solo responde a quien ya le escribió.",
          "Recibes textos, fotos, videos, videomensajes, GIF, notas de voz, audios, documentos, stickers, ubicaciones y contactos compartidos.",
          "Solo se atienden chats privados: los mensajes de grupos y canales de Telegram no llegan a la bandeja.",
          "Desde la bandeja envías texto, imágenes, videos, audios y PDF de hasta 16 MB. Se respetan las negritas y cursivas.",
          "Los mensajes con opciones, como el menú de bienvenida, se ven como botones de Telegram.",
        ],
      },
      {
        heading: "Sin ventana de 24 horas",
        paragraphs: [
          "Telegram no tiene ventana de respuesta ni plantillas: puedes responder a un cliente cuando quieras, aunque haya escrito hace días. Telegram no cobra por los mensajes.",
          "Si el cliente bloqueó el bot, tus mensajes no se entregan.",
        ],
      },
      {
        heading: "Agente de IA y menú de bienvenida",
        bullets: [
          "En la tarjeta del bot, en Canales, elige el agente en «Agente de IA», o «Sin agente (solo humanos)».",
          "Con «Configurar» en «Menú de bienvenida», el cliente elige una opción al escribir por primera vez y lo atiende el agente o la persona que elegiste.",
          "Cuando alguien del equipo responde, la IA se pausa en esa conversación.",
        ],
      },
      {
        heading: "Responder desde tu cuenta personal (Telegram Business)",
        paragraphs: [
          "Con Telegram Premium, tu bot puede contestar los chats de tu cuenta personal de Telegram. Esos chats llegan a la bandeja como un canal aparte llamado «Cuenta personal», y las respuestas salen con tu nombre.",
        ],
        steps: [
          "En la tarjeta del bot, abre «Responder desde tu cuenta personal (Telegram Business)».",
          "En @BotFather, abre tu bot → Bot Settings → Business Mode y actívalo.",
          "En tu Telegram, ve a Ajustes → Telegram Business → Chatbots, agrega tu bot, elige qué chats atiende y activa «Responder a mensajes».",
          "Listo: aparece el canal «Cuenta personal» en Canales. Si conectaste el bot antes de esta función, pulsa primero «Actualizar conexión» en la tarjeta del bot.",
        ],
        bullets: [
          "La cuenta personal cuenta como una segunda cuenta de Telegram: necesitas el plan mensual. En el plan gratis no se crea ese canal.",
          "Lo que escribes desde tu celular también se ve en la bandeja y pausa a la IA en ese chat.",
          "El bot solo ve los mensajes nuevos, no los chats anteriores.",
          "El canal empieza con el mismo agente de IA del bot; puedes cambiarlo en su tarjeta.",
        ],
      },
      {
        heading: "Desconectar y problemas comunes",
        bullets: [
          "Para desconectar, abre el menú de la tarjeta del bot y pulsa «Eliminar». El bot deja de enviar mensajes a Whasalia y también se elimina su canal «Cuenta personal». Las conversaciones se conservan marcadas como «cuenta desconectada»; si vuelves a conectar el mismo bot, regresan a él.",
          "El token no es válido: copia el token completo que te dio @BotFather, con los números, los dos puntos y el resto.",
          "Generaste un token nuevo en @BotFather: en la tarjeta del bot pulsa «Editar» y pégalo en «Nuevo token de acceso». Debe ser del mismo bot; si es de otro, conéctalo como un canal nuevo.",
          "No llegan los chats de tu cuenta personal: revisa que Business Mode esté activo en @BotFather y pulsa «Actualizar conexión» en la tarjeta del bot.",
          "La tarjeta dice «El bot no tiene permiso para responder»: en Telegram → Telegram Business → Chatbots, activa «Responder a mensajes».",
          "Un cliente no recibe tus mensajes: puede que haya bloqueado el bot.",
        ],
      },
    ],
  },
  "invitar-equipo-y-permisos": {
    title: "Invitar a tu equipo y darle permisos",
    summary: "Suma a tu equipo sin costo por usuario y decide qué puede ver y hacer cada persona: rol, secciones, conversaciones y datos de contacto.",
    sections: [
      {
        heading: "Roles",
        bullets: [
          "Propietario: puede hacer todo. Quien crea el negocio queda como propietario, y puede haber más de uno. Solo un propietario invita administradores, cambia el rol de administradores y propietarios, y los quita del negocio.",
          "Administrador: configura el negocio, conecta canales, ve todo el panel y todas las conversaciones, maneja Créditos, Facturación, Integraciones y Respaldo, e invita y quita agentes.",
          "Agente: atiende chats y ve solo las secciones que le des.",
        ],
      },
      {
        heading: "Invitar a una persona",
        steps: [
          "Ve a Ajustes → Miembros y pulsa «Invitar».",
          "Escribe el correo de la persona y elige el rol: Agente o, si eres propietario, también Administrador.",
          "Si es Agente, marca en «Qué puede ver» las secciones que podrá abrir (o «Todo») y decide si puede ver el teléfono y el correo de los clientes.",
          "Envía la invitación. Le llega un correo con el enlace para unirse.",
        ],
        paragraphs: [
          "Mientras no la acepte, la invitación aparece en «Invitaciones pendientes», en la misma pestaña, con su fecha de vencimiento. Qué conversaciones ve en la Bandeja se elige después, en «Permisos», cuando la persona ya se unió.",
        ],
      },
      {
        heading: "Cambiar los permisos de un agente",
        paragraphs: ["En Ajustes → Miembros, pulsa «Permisos» junto a la persona. Puedes cambiar:"],
        bullets: [
          "Qué puede ver: las secciones del panel, agrupadas en Principal, Negocio, Herramientas y Configuración. «Todo» marca todas las secciones para ver, pero ningún permiso de configuración (Plantillas de WhatsApp, Etiquetas, Campos personalizados, Grupos, Configuración del negocio y Conector MCP): esos se dan uno por uno. Con uno de ellos el agente puede crear y cambiar eso mismo; sin él, solo lo usa. Su perfil y Soporte siempre están disponibles.",
          "Qué conversaciones ve en la Bandeja: Todas las conversaciones, Solo las asignadas a él/ella, o Las de sus grupos (y las asignadas a él/ella). También aplica a contadores, búsqueda, notificaciones y el Conector MCP.",
          "Ver teléfono y correo de los clientes: viene activado. Apagado, la persona ve esos datos ocultos (por ejemplo +51 9•• ••• 678 y a•••@gmail.com) en la bandeja, contactos, pedidos y Marian, y no puede cambiarlos. Igual puede responder los chats. Se aplica en el servidor.",
        ],
      },
      {
        heading: "Ver no siempre es cambiar",
        paragraphs: [
          "En Agentes IA, Automatizaciones y flujos, Difusiones, Canales, Catálogo y Publicaciones, el agente que tiene la sección ve todo, pero crear o cambiar es de los administradores. El detalle está en la tabla de permisos por rol.",
        ],
      },
      {
        heading: "Cambiar el rol, desactivar o quitar a alguien",
        bullets: [
          "En Ajustes → Miembros, el selector de cada persona cambia su rol. Un administrador solo maneja agentes; un propietario puede nombrar propietarios, administradores o agentes.",
          "«Desactivar» corta el acceso de una persona sin quitarla: ya no puede entrar a este negocio (tampoco con el Conector MCP), sus conversaciones abiertas quedan sin asignar y su historial se conserva. En la lista aparece como «Desactivado»; con «Reactivar» vuelve a entrar, sin una nueva invitación.",
          "Un administrador puede desactivar agentes; a administradores y propietarios solo los desactiva un propietario. Nadie puede desactivarse a sí mismo.",
          "Al quitar a alguien del negocio, las conversaciones que tenía asignadas quedan sin asignar, para que ninguna se quede sin atender.",
          "Cada uno puede irse con «Salir del negocio», menos los propietarios.",
          "Un negocio siempre necesita al menos un propietario: al último no se le puede quitar ni cambiar el rol.",
        ],
      },
      {
        heading: "Bueno saber",
        bullets: [
          "Los administradores siempre ven todas las conversaciones y los datos completos de los clientes.",
          "Los usuarios son ilimitados en todos los planes, también en el gratis.",
          "Marian y el Conector MCP trabajan con los mismos permisos de la persona que los usa.",
        ],
      },
    ],
  },
  "grupos-de-atencion-y-asignacion-automatica": {
    title: "Grupos de atención y asignación automática",
    summary: "Agrupa a tu equipo por áreas, como Ventas o Soporte, y reparte las conversaciones nuevas por turnos entre quienes están disponibles.",
    sections: [
      {
        heading: "Crear un grupo de atención",
        steps: [
          "Ve a Ajustes → Grupos de atención.",
          "Pulsa «Nuevo grupo».",
          "Escribe el nombre (por ejemplo, Ventas), una descripción opcional y elige sus miembros.",
          "Guarda.",
        ],
        paragraphs: ["Con los grupos puedes transferir chats a un área completa y limitar a un agente a ver solo las conversaciones de sus grupos."],
      },
      {
        heading: "Activar la asignación automática",
        steps: [
          "En Ajustes → Grupos de atención, busca «Asignación automática».",
          "En Modo, elige «Por turnos (round robin)» o «Al que tenga menos conversaciones abiertas».",
          "En «Grupo que recibe las conversaciones», elige un grupo o «Todos los miembros».",
        ],
        paragraphs: [
          "Se asigna cuando una conversación nueva recibe su primer mensaje y ningún agente de IA la atiende, o cuando la IA la pasa a una persona. Primero recibe quien lleva más tiempo sin una asignación.",
        ],
      },
      {
        heading: "Disponibilidad",
        paragraphs: [
          "Solo las personas disponibles reciben conversaciones automáticas. Cada uno cambia la suya desde su menú de usuario con el interruptor «Disponible». En Ajustes → Grupos de atención ves quién está disponible.",
        ],
      },
      {
        heading: "Transferir a un grupo",
        paragraphs: [
          "En una conversación pulsa «Transferir», elige «Equipo» y el grupo. Si no eliges persona, se asigna al siguiente miembro disponible del grupo por turnos; si nadie está disponible, queda en el grupo sin asignar.",
        ],
      },
      {
        heading: "Quién puede cambiarlo",
        paragraphs: ["Los administradores, y los agentes a quienes se les dio el permiso «Grupos». Con ese permiso también cambian, en la misma pestaña, el cierre automático, los motivos de cierre, la encuesta de satisfacción y la firma del agente."],
      },
    ],
  },
  "atender-en-la-bandeja": {
    title: "Atender en la bandeja compartida",
    summary: "Cómo responder, ordenar y cerrar conversaciones en la Bandeja: vistas, filtros, prioridad, etiquetas, notas, menciones, transferencias, motivos de cierre, posponer, archivos, búsqueda y acciones masivas.",
    sections: [
      {
        heading: "Vistas y estados",
        bullets: [
          "Vistas: Todas, Mías, Sin asignar, Atención (chats que esperan a una persona), Pospuestas y Resueltas.",
          "Cuando hay chats esperando a una persona, debajo de «Bandeja», en el menú lateral, aparece «Atención requerida» con cuántos son. Al pulsarlo abres la vista Atención.",
          "Estados de una conversación: Abierta, Pendiente y Resuelta. Si el cliente escribe en una resuelta, se reabre sola.",
        ],
      },
      {
        heading: "Filtrar y ordenar",
        bullets: [
          "Por canal: «Todos los canales» o una cuenta conectada.",
          "Por estado: «Abiertas y pendientes», solo Abierta o solo Pendiente.",
          "Por «Etiquetas». Con «Incluir etiquetas del contacto» también aparecen los chats cuyo cliente tiene esa etiqueta.",
          "Por «Prioridad».",
          "Ordena por «Más recientes», «Prioridad (urgentes primero)» o «Esperando respuesta (más antiguo primero)».",
        ],
      },
      {
        heading: "Prioridad y etiquetas del chat",
        bullets: [
          "En la cabecera de la conversación, con «Cambiar prioridad» eliges Baja, Normal, Alta o Urgente. Todas empiezan en Normal.",
          "Con el botón «Etiquetas», debajo de la cabecera, pones o quitas etiquetas. Cada etiqueta que pones en el chat también queda en el cliente, y si la quitas del chat, se quita del cliente.",
          "Para crear una etiqueta nueva desde ahí, escribe su nombre en «Buscar o crear etiqueta». Solo los administradores y quienes tienen el permiso «Etiquetas» pueden crearlas.",
        ],
      },
      {
        heading: "Responder y colaborar",
        bullets: [
          "Escribe en la caja de respuesta. Escribe / para insertar una respuesta rápida. Shift+Enter hace un salto de línea.",
          "Con el clip adjuntas imágenes, video, audio o PDF de hasta 16 MB.",
          "Sobre un mensaje puedes «Responder» citándolo, «Copiar» su texto y, en WhatsApp e Instagram, «Reaccionar» con un emoji.",
          "Cambia a «Nota interna» para dejar un mensaje que solo ve tu equipo. Escribe @ para mencionar a un compañero; recibe una notificación.",
          "Si usas reservas, el botón «Enviar agenda» de la caja de respuesta manda al cliente los horarios libres para que elija su cita tocando opciones, sin la IA y sin créditos.",
          "Si la ventana de 24 horas venció, pulsa «Enviar plantilla» y elige una plantilla aprobada.",
          "Para pasar el chat a otra persona o a un grupo, pulsa «Transferir» y, si quieres, escribe un motivo.",
        ],
      },
      {
        heading: "Resolver, posponer y marcar como no leído",
        steps: [
          "Para cerrar un caso, pulsa «Resolver». Si tu negocio tiene motivos de cierre, elige uno en «¿Por qué se resuelve?» o usa «Resolver sin motivo».",
          "Para dejarlo para después, pulsa «Posponer» y elige En 1 hora, En 3 horas, Mañana a las 9:00, El lunes a las 9:00 o «Fecha y hora». Vuelve a esa hora con un aviso, o antes si el cliente escribe.",
          "Para recordarte revisarlo, usa «Marcar como no leído».",
        ],
        paragraphs: ["Los motivos de cierre los crea un administrador en Ajustes → Grupos de atención → Motivos de cierre, y Reportes cuenta cuántas veces se usó cada uno."],
      },
      {
        heading: "Archivos y búsqueda dentro de una conversación",
        paragraphs: [
          "La pestaña «Archivos», junto a «Chat», junta todas las imágenes, videos, audios y documentos de la conversación, con quién los envió. Puedes «Abrir» o «Descargar» cada uno.",
          "Pulsa «Buscar en esta conversación» y escribe. No importan las tildes ni las mayúsculas: «credito» encuentra «Crédito». Con Enter vas a la coincidencia anterior (más antigua) y con Shift+Enter a la siguiente (más reciente). Esc cierra la búsqueda.",
        ],
      },
      {
        heading: "Cuando el número de WhatsApp ya no está conectado",
        paragraphs: [
          "Si el chat era de un número de WhatsApp que desconectaste, arriba de la conversación ves un aviso con «Continuar desde» y el número conectado que elijas. Al pulsarlo se abre el chat con el mismo cliente en ese número; si pasaron más de 24 horas desde su último mensaje, se abre la lista de plantillas. El chat anterior queda como historial.",
        ],
      },
      {
        heading: "Acciones masivas",
        steps: [
          "En la lista de la bandeja, pulsa «Seleccionar».",
          "Marca las conversaciones, o usa «Seleccionar las N».",
          "Elige una acción: Asignar, Quitar asignación, Transferir a grupo, Etiquetar, Estado, Resolver, Marcar no leídas o Marcar leídas.",
        ],
      },
      {
        heading: "La IA en el chat",
        bullets: [
          "Si un agente de IA atiende el chat, pulsa «Tomar conversación» para responder tú: la IA queda en pausa 12 horas. «Devolver a la IA» la reactiva.",
          "«Resumir», en la cabecera, y «Sugerir respuesta», en la caja de respuesta, te ayudan a entender y contestar más rápido. En audios, imágenes y PDF tienes «Transcribir» y «Leer con IA».",
        ],
      },
      {
        heading: "Notificaciones",
        paragraphs: [
          "La campana muestra menciones, asignaciones, transferencias, pedidos de acceso, avisos de la IA y más. Desde ahí activas el sonido y los avisos del escritorio. Con «Ver todas las notificaciones» abres la página completa, con filtros por periodo, por tipo y «Solo sin leer».",
        ],
      },
    ],
  },
  "trabajar-en-equipo-sin-chocar": {
    title: "Trabajar en equipo sin chocar: presencia y pedir acceso",
    summary: "Whasalia muestra quién está viendo o escribiendo en cada chat y pide permiso antes de escribir en uno asignado a otra persona, para que el cliente reciba una sola respuesta.",
    sections: [
      {
        heading: "Presencia en vivo",
        bullets: [
          "Arriba de la conversación verás quién la tiene abierta: «Ana está viendo».",
          "Cuando alguien escribe, aparece «Ana está escribiendo…».",
          "En un chat sin asignar cualquiera puede escribir; si dos personas escriben a la vez, Whasalia les avisa para que se pongan de acuerdo.",
        ],
      },
      {
        heading: "Escribir en un chat asignado a otra persona",
        steps: [
          "Abre el chat. Verás que otra persona lo está atendiendo y el botón «Pedir acceso para escribir».",
          "Pulsa el botón. La persona asignada recibe la solicitud y elige «Permitir» o «Rechazar».",
          "Si te da acceso, verás «Puedes escribir» y ya puedes responder.",
        ],
      },
      {
        heading: "Reglas",
        bullets: [
          "Los administradores y el propietario pueden pulsar «Entrar sin pedir». Se avisa a la persona asignada.",
          "Si la persona asignada está marcada como no disponible, quien pide acceso entra directo.",
          "Las notas internas nunca necesitan acceso: siempre puedes dejar una.",
          "Si el chat se reasigna, se cierran todos los accesos dados antes.",
        ],
      },
      {
        heading: "Por qué importa",
        paragraphs: [
          "Evita que dos personas respondan lo mismo, mantiene un responsable claro por cada cliente y deja que el equipo colabore con notas sin interrumpir a quien atiende.",
        ],
      },
    ],
  },
  "cierre-automatico-encuesta-y-firma": {
    title: "Cierre automático, encuesta de satisfacción y firma",
    summary: "Tres ajustes de la bandeja que activan los administradores, y los agentes con el permiso «Grupos», en Ajustes → Grupos de atención: cerrar chats inactivos, enviar la encuesta CSAT y firmar las respuestas.",
    sections: [
      {
        heading: "Cerrar chats inactivos",
        steps: [
          "Ve a Ajustes → Grupos de atención → «Cerrar chats inactivos».",
          "En «Cerrar después de», elige 6, 12, 24, 48 o 72 horas, o 7 días sin respuesta. «No cerrar solas» lo apaga (viene apagado).",
        ],
        bullets: [
          "Solo se cierran los chats donde el negocio escribió último y el cliente no respondió. Si el cliente escribió último, nunca se cierran.",
          "Las conversaciones pospuestas no se cierran.",
          "Se resuelven con el motivo «Sin respuesta del cliente» y el historial dice que se resolvió sola.",
          "Si el cliente vuelve a escribir, el chat se reabre.",
        ],
      },
      {
        heading: "Encuesta de satisfacción (CSAT)",
        steps: [
          "Ve a Ajustes → Grupos de atención → Encuesta de satisfacción.",
          "Activa «Enviar la encuesta al resolver» (viene apagada).",
          "Opcional: escribe tu propia pregunta y pulsa «Guardar pregunta».",
        ],
        bullets: [
          "Al resolver una conversación, el cliente califica la atención del 1 al 5 tocando una opción o escribiendo el número.",
          "Solo se envía si el cliente escribió en las últimas 24 horas.",
          "No se envía si nadie del equipo respondió (solo la IA) ni si el motivo de cierre es spam.",
          "Es gratis: no usa créditos. Los resultados salen en Reportes y en el PDF.",
        ],
      },
      {
        heading: "Firma del agente",
        steps: [
          "Ve a Ajustes → Grupos de atención → Firma del agente.",
          "En «Firmar las respuestas», elige No firmar, Con el nombre (Ana:) o Con nombre y apellido (Ana Pérez:).",
        ],
        bullets: [
          "El cliente ve el nombre de quien atiende en negrita arriba del mensaje.",
          "Cada agente puede enviar un mensaje sin firma pulsando «Firmar como…» en la caja de respuesta.",
          "No se firman los mensajes de la IA ni las plantillas.",
        ],
      },
    ],
  },
  "configurar-agente-de-ia": {
    title: "Configurar tu agente de IA",
    summary: "Crea un agente de IA que responda a tus clientes con la información de tu negocio, pruébalo y asígnalo a tus canales.",
    sections: [
      {
        heading: "Crear el agente",
        steps: [
          "Ve a Agentes IA y pulsa «Nuevo agente».",
          "Elige un punto de partida: Recepcionista, Vendedor, Asesor inmobiliario, Soporte, Recepción (enrutador) o En blanco.",
          "En la pestaña Configuración define nombre, personalidad, tono, idioma, instrucciones, habilidades y mensaje de bienvenida.",
        ],
        bullets: [
          "Tono: Amigable, Profesional, Formal, Divertido, Empático o Conciso.",
          "Idioma: «Automático (el del cliente)», Español o Inglés.",
          "«Activo»: apagado, el agente no responde a clientes, pero puedes seguir probándolo.",
          "No eliges el modelo de IA: Whasalia usa el más adecuado para cada tarea (uno para responder textos y otro para leer audios, imágenes y PDF) y, si uno falla, pasa a otro.",
        ],
        paragraphs: [
          "Solo los administradores pueden crear o modificar agentes; el resto del equipo los ve. Si eliminas un agente que usan tus canales, esos canales quedan sin agente y los atienden solo personas.",
        ],
      },
      {
        heading: "Habilidades y opciones",
        bullets: [
          "Habilidades: Preguntas frecuentes, Citas y reservas, Catálogo, Pedidos, Pasar a una persona y Recepcionista (detecta la intención y transfiere al agente indicado).",
          "Solo en horario de atención: fuera de horario envía el «Mensaje fuera de horario» y deja la conversación para tu equipo.",
          "Palabras para pasar con una persona: si el cliente escribe alguna, el agente deja de responder y avisa a tu equipo. Necesitan la habilidad «Pasar a una persona».",
          "Al pasar a una persona, asignar a…: un grupo, una persona o el reparto automático. Si nadie queda asignado, se avisa a todos los disponibles y el chat aparece en «Atención requerida».",
          "Registrar en el CRM: guarda los datos que da el cliente, abre y avanza su negocio en el embudo, pone etiquetas y crea tareas.",
          "Qué atiende este agente y Puede transferir a: para trabajar con varios agentes y pasar cada conversación al indicado.",
        ],
      },
      {
        heading: "Entrenar",
        paragraphs: [
          "El agente ya lee solo los datos del negocio, horarios, servicios, profesionales, catálogo y preguntas frecuentes. La lista «Ya lo lee del sistema» muestra el estado de cada uno; si dice «Este agente no lo ve», pulsa «Activar» para darle esa habilidad. En la pestaña Entrenamiento escribe solo lo que falta (políticas, entregas, formas de pago), hasta 5.000 caracteres, y pulsa «Guardar entrenamiento». Las respuestas fijas van en Agentes IA → Preguntas frecuentes.",
        ],
      },
      {
        heading: "Probar y asignar a un canal",
        steps: [
          "En la pestaña Probar, escribe como si fueras un cliente y elige el canal. Verás la respuesta tal como llegaría por ese canal y avisos como «El agente pasaría la conversación a una persona del equipo» o los «Datos de reserva hasta ahora». La prueba no envía mensajes, no agenda ni guarda nada.",
          "Ve a Canales y, en la tarjeta del canal, elige el agente en «Agente de IA».",
        ],
        paragraphs: [
          "Con un plan pago, probar el agente es gratis e ilimitado. En el plan gratis, cada mensaje de prueba usa créditos.",
          "Cuando una persona del equipo responde en un chat, la IA se pausa en esa conversación. En Agentes IA → Registro de IA ves cada respuesta del agente.",
        ],
      },
      {
        heading: "Reglas de IA por botón",
        paragraphs: [
          "Si envías plantillas de WhatsApp con botones de respuesta rápida, en el editor de la plantilla (Ajustes → Plantillas), en «Qué hace la IA cuando presionan cada botón», escribes qué debe hacer el agente cuando el cliente presiona cada botón. Meta no revisa estas reglas, así que puedes cambiarlas aunque la plantilla ya esté aprobada.",
        ],
      },
      {
        heading: "Créditos",
        paragraphs: [
          "Cada acción de la IA usa créditos. Si se acaban, la IA se pausa y los mensajes llegan a la bandeja para tu equipo. Atender a mano no cuesta nada.",
        ],
      },
    ],
  },
  "usar-marian": {
    title: "Usar Marian, tu asistente",
    summary: "Marian es la asistente de IA para ti y tu equipo: te dice cómo va el negocio y hace tareas en Whasalia cuando se lo pides.",
    sections: [
      {
        heading: "Qué es Marian",
        paragraphs: [
          "Marian no habla con tus clientes; para eso están los agentes de IA. Marian habla contigo y con tu equipo dentro del panel y trabaja con los mismos permisos de quien le escribe.",
        ],
      },
      {
        heading: "Abrir Marian",
        steps: [
          "Pulsa el botón «Hablar con Marian» en la barra superior del panel.",
          "Escribe tu pregunta o elige una sugerencia.",
          "Si te propone un cambio, revisa y pulsa «Confirmar» o «Cancelar».",
        ],
        paragraphs: [
          "Las sugerencias cambian según tu rol. Los administradores ven, por ejemplo, «¿Cuánto ingresó hoy?», «Pedidos de hoy» o «Leads nuevos de hoy»; los agentes, «Mis conversaciones pendientes», «Mis tareas de hoy» o «Mis citas de hoy».",
        ],
      },
      {
        heading: "Nueva conversación e historial",
        bullets: [
          "Pulsa «Nueva conversación» para empezar de cero sobre otro tema.",
          "Pulsa «Historial» para ver tus «Conversaciones anteriores» en ese negocio, abrir una y seguirla, o borrarla con «Borrar».",
          "Solo tú ves tu historial. Cada conversación se guarda 30 días desde su último mensaje y luego se borra sola.",
        ],
      },
      {
        heading: "Varios cambios a la vez",
        paragraphs: [
          "Puedes pedirle varios cambios en un mensaje, por ejemplo resolver cinco conversaciones. Marian te pregunta una sola vez «Son N cambios. ¿Los confirmo todos?» y, al confirmar, te dice cuántos aplicó. Si alguno falla, te lista cuáles. Hasta 25 cambios por confirmación.",
          "Si dejas pasar más de 10 minutos sin confirmar, el cambio vence: pídeselo de nuevo y te lo prepara otra vez.",
        ],
      },
      {
        heading: "Qué puedes pedirle",
        bullets: [
          "¿Cómo va mi día?: pedidos, ingresos, clientes nuevos y de dónde vinieron, conversaciones en espera y tareas, comparado con ayer.",
          "Reporte del día en PDF, con el botón «Descargar reporte en PDF».",
          "Qué conversaciones siguen sin responder, tus tareas o citas de hoy.",
          "Crear etiquetas, embudos, grupos de atención, productos, respuestas rápidas o preguntas frecuentes, y crear negocios o tareas.",
        ],
        paragraphs: ["Si algo no se puede hacer con Marian, te dice en qué parte del panel hacerlo."],
      },
      {
        heading: "Permisos y costo",
        bullets: [
          "Marian ve solo lo que ve la persona: si un agente no tiene permiso para ver teléfonos y correos, Marian también se los muestra ocultos.",
          "Antes de cambiar algo, siempre pide confirmación.",
          "En el plan gratis, cada pregunta usa créditos. Con un plan pago, preguntarle a Marian es gratis e ilimitado.",
        ],
      },
    ],
  },
  "embudos-negocios-y-tareas": {
    title: "Embudos de venta, negocios y tareas",
    summary: "Sigue cada oportunidad de venta en un tablero por etapas, mide cuánto hay en juego y programa tareas para no olvidar ningún seguimiento.",
    sections: [
      {
        heading: "Crear y administrar un embudo",
        steps: [
          "Ve a Embudos y pulsa «Nuevo embudo».",
          "Ponle nombre. Se crean las etapas predeterminadas: Nuevo lead, Calificado, Propuesta enviada, Negociación y Ganado.",
          "Con «Administrar embudo» cambia el nombre del embudo y de cada etapa, el color de cada etapa, agrega o elimina etapas y arrástralas para cambiar el orden.",
        ],
        bullets: [
          "Solo los administradores crean, cambian y eliminan embudos y etapas.",
          "Si eliminas una etapa con negocios, primero muévelos o elimínalos.",
          "«Eliminar embudo» borra también todos sus negocios y no se puede deshacer.",
          "En inmobiliarias, «Crear embudo inmobiliario» arma un embudo con las etapas Nuevo lead, Calificado, Visita agendada, Visitó, Negociación / Oferta, Separación y Cierre ganado, y motivos de pérdida propios.",
        ],
      },
      {
        heading: "Que la IA y tus ventas muevan los negocios",
        paragraphs: [
          "En «Administrar embudo», toca ✨ en una etapa. En «Qué significa «[nombre de la etapa]» para la IA» describes cuándo un cliente pasa a esa etapa; el agente de IA lo lee si tiene activado «Registrar en el CRM».",
          "En la misma sección, «Mover aquí automáticamente cuando» lleva el negocio del cliente a esa etapa cuando agenda una cita, completa una cita, hace un pedido o paga un pedido. Si el cliente no tiene un negocio abierto en ese embudo, se crea uno. Nunca se mueve un negocio hacia atrás, y no aplica al embudo inmobiliario.",
        ],
      },
      {
        heading: "Crear y mover negocios",
        steps: [
          "Desde un chat, en el panel del contacto, pulsa «Nuevo» en Negocios; o en el tablero pulsa «Agregar negocio».",
          "Escribe el título y elige el contacto, la etapa y el valor. También puedes poner la moneda, el «Cierre estimado», el «Responsable» y notas.",
          "Arrastra la tarjeta entre etapas a medida que avanza.",
          "Al final, pulsa «Marcar ganado» o «Marcar perdido». Si se perdió, elige el motivo en «¿Por qué se perdió?».",
        ],
        paragraphs: [
          "Un negocio ganado o perdido se puede volver a abrir con «Reabrir negocio». Arriba del tablero, «Mostrar negocios» filtra entre Abiertos, Ganados, Perdidos o Todos.",
          "Si activas «Registrar en el CRM» en tu agente de IA, la IA también abre y avanza negocios según lo que dice el cliente.",
        ],
      },
      {
        heading: "Motivos de pérdida",
        paragraphs: [
          "Un administrador edita la lista en «Administrar embudo» → «Motivos de pérdida»: agrega o quita motivos y pulsa «Guardar motivos». Con «Restablecer predeterminados» vuelves a Precio, Eligió a la competencia, Sin respuesta, No era el momento y Otro. Si se elige «Otro», hay que escribir el detalle.",
        ],
      },
      {
        heading: "Métricas del embudo",
        bullets: [
          "Negocios: todos los del embudo menos los perdidos.",
          "Valor del embudo: la suma de sus valores, sin los perdidos.",
          "Ticket promedio: el valor del embudo entre el número de negocios.",
          "Valor ponderado: el valor de cada negocio abierto por la probabilidad de su etapa, desde alrededor de 10 % en la primera hasta 90 %; los ganados cuentan 100 %.",
          "Ganados este mes y Perdidos este mes: desde el primer día del mes.",
        ],
      },
      {
        heading: "Tareas",
        steps: [
          "Ve a Tareas y escribe en «Nueva tarea…», o en un chat pulsa «Crear tarea».",
          "Ponle fecha (con «Fechas rápidas»: En 1 hora, Hoy, Mañana o En una semana), prioridad, responsable y, si quieres, contacto y negocio.",
          "Revisa tus tareas en Pendientes, Vencidas, Hoy, Próximas y Completadas.",
          "Al completar una, escribe el resultado y, si hace falta, usa «Programar un seguimiento».",
        ],
        bullets: [
          "Los administradores pueden cambiar entre «Mis tareas» y «Todas» en «Ver tareas de».",
          "Al abrir una tarea puedes «Cancelar tarea», «Reabrir» una completada o «Eliminar tarea».",
          "Recibes un aviso cuando una tarea está por vencer o venció.",
        ],
      },
    ],
  },
  "contactos-importar-editar-y-unir": {
    title: "Contactos: agregar, importar, editar, unir y eliminar",
    summary: "Cómo manejar tu lista de clientes en Contactos: crear uno a mano, importar un CSV, revisar su ficha, unir duplicados y eliminar.",
    sections: [
      {
        heading: "La lista de contactos",
        paragraphs: [
          "En Contactos ves a todos tus clientes en una tabla con Nombre, Teléfono, Correo, Empresa, Etiquetas y la fecha en que se creó. Busca por nombre, teléfono o correo. Los contactos también se crean solos cuando alguien te escribe por un canal.",
          "Los administradores siempre ven Contactos; un agente la ve si tiene la sección Contactos en sus permisos.",
        ],
      },
      {
        heading: "Agregar un contacto",
        steps: [
          "Pulsa «Agregar contacto».",
          "Escribe el teléfono con el código de país, por ejemplo +51 para Perú. Es el único dato obligatorio.",
          "Si quieres, agrega nombre, correo, empresa y etiquetas, y pulsa «Crear».",
        ],
      },
      {
        heading: "Importar desde un archivo CSV",
        steps: [
          "Prepara un CSV separado por comas con una columna «telefono». Las columnas «nombre», «correo» y «empresa» son opcionales; también sirven los encabezados en inglés phone, name, email y company.",
          "En Contactos pulsa «Importar» y sube el archivo.",
          "Revisa la vista previa y pulsa «Importar N contactos».",
          "Al terminar ves cuántos se importaron y cuántos tuvieron error.",
        ],
        paragraphs: ["La importación crea contactos nuevos: no actualiza los que ya existen. Si un cliente ya estaba, después puedes unir los dos contactos."],
      },
      {
        heading: "La ficha del contacto",
        paragraphs: [
          "Toca un contacto de la lista para abrir su ficha. Con «Copiar teléfono» copias su número. La ficha tiene cinco pestañas:",
        ],
        bullets: [
          "Datos: nombre, teléfono, correo y empresa. Cambia lo que necesites y pulsa «Guardar cambios».",
          "Etiquetas: toca una etiqueta para ponerla o quitarla.",
          "Notas: apuntes sobre el cliente que ve todo el equipo. Son las mismas notas del panel del contacto en el chat.",
          "Campos personalizados: los datos propios de tu negocio, como cumpleaños o distrito.",
          "Negocios: las oportunidades de venta del cliente.",
        ],
      },
      {
        heading: "Unir dos contactos del mismo cliente",
        steps: [
          "En la fila del contacto que se queda, abre el menú de acciones y elige «Unir con otro contacto».",
          "Busca el otro contacto por nombre, teléfono, correo o usuario.",
          "En cada dato, toca el valor que quieres conservar: el de «Este contacto (se queda)» o el de «El otro (se elimina)».",
          "Pulsa «Unir contactos».",
        ],
        paragraphs: [
          "Las conversaciones, etiquetas, cuentas, notas, negocios, pedidos, citas y tareas del otro contacto pasan al que se queda. Cada conversación sigue separada por cuenta. Pueden unir contactos los administradores y los agentes que tienen la sección Contactos.",
        ],
      },
      {
        heading: "Editar y eliminar",
        bullets: [
          "Con «Editar», en el menú de acciones de la fila, cambias los datos y las etiquetas.",
          "Con «Eliminar» borras el contacto. Te pide confirmar y no se puede deshacer.",
          "La lista de Contactos no tiene botón para exportar. Para sacar una copia de tus contactos, un administrador descarga un respaldo en Ajustes → Respaldo, incluido en el plan mensual.",
        ],
      },
    ],
  },
  "el-panel-del-contacto-en-el-chat": {
    title: "El panel del contacto en el chat",
    summary: "Qué ves y qué puedes hacer en el panel derecho de cada conversación: datos del cliente, etiquetas, notas, negocios, tareas, reservas y pedidos.",
    sections: [
      {
        heading: "Arriba del panel",
        paragraphs: [
          "Al abrir una conversación en la Bandeja, a la derecha ves el nombre y la empresa del cliente, quién atiende el chat («Atiende»), su grupo y el botón «Transferir». Debajo hay dos pestañas: Contacto y CRM.",
        ],
      },
      {
        heading: "Pestaña Contacto",
        bullets: [
          "Datos: Nombre, Teléfono, Correo y Empresa. Pulsa «Editar», cambia lo que necesites y pulsa «Guardar».",
          "«Origen del cliente»: en «Vino de» ves el anuncio, la publicación o el enlace de campaña por el que llegó, u «Orgánico» si escribió directo. Debajo, «Todas sus llegadas».",
          "«Canales»: las cuentas del cliente en cada canal, por ejemplo su WhatsApp y su Instagram si ya uniste sus contactos.",
          "«Etiquetas»: las del cliente y las de la conversación abierta. Usa «+ Añadir etiqueta» para poner otra o la x para quitarla.",
          "«Notas»: apuntes sobre el cliente que quedan en su ficha y ve todo el equipo. Son distintas de las notas internas, que quedan dentro de la conversación.",
        ],
      },
      {
        heading: "Pestaña CRM",
        bullets: [
          "«Negocios»: las oportunidades abiertas del cliente. Con «Nuevo» creas una; también puedes cambiarla de etapa o marcarla como ganada o perdida.",
          "«Tareas»: los pendientes con este cliente. Con «Nuevo» creas una tarea vinculada al contacto y a la conversación, y con «Ver todas mis tareas» vas a Tareas.",
          "Reservas: si usas reservas, ves las próximas citas del cliente, creas una con «Nuevo» y abres las anteriores con «Ver historial».",
          "«Campos personalizados»: llena los datos propios de tu negocio y pulsa «Guardar campos».",
          "«Pedidos»: si usas pedidos, ves el carrito abierto y los últimos pedidos con su estado y el estado del pago.",
          "En inmobiliarias, «Perfil del lead»: lo que busca el cliente, su puntaje sobre 100 y las «Coincidencias» con tus propiedades, que puedes mandar con «Enviar al chat».",
        ],
      },
      {
        heading: "Etiquetas del chat y del cliente",
        paragraphs: [
          "En la cabecera de la conversación, el botón «Etiquetas» pone etiquetas al chat. Cada etiqueta que agregas ahí también queda en el cliente, y si la quitas del chat, se quita del cliente. Así la etiqueta aparece en Contactos y sirve para elegir a quién enviar una difusión.",
          "Las etiquetas existentes las puede poner cualquier persona del equipo. Para crear una nueva desde el chat, escribe su nombre en «Buscar o crear etiqueta»; solo los administradores y quienes tienen el permiso «Etiquetas» pueden crearlas.",
        ],
      },
    ],
  },
  "llamadas-de-whatsapp": {
    title: "Llamadas de WhatsApp: contestar desde la bandeja",
    summary: "Activa las llamadas en tu número de WhatsApp para que tus clientes te llamen y tu equipo conteste desde el navegador.",
    sections: [
      {
        heading: "Requisitos",
        bullets: [
          "Un número de WhatsApp conectado solo a la API. Meta no permite llamadas en coexistencia (con la app WhatsApp Business).",
          "Que el número tenga un límite de mensajes de 2.000 destinatarios únicos al día o más. Si está en un nivel menor, la tarjeta te lo indica.",
          "Ser administrador para activarlas.",
          "Para contestar: una computadora con micrófono y permiso del navegador para usarlo.",
        ],
      },
      {
        heading: "Activar las llamadas",
        steps: [
          "Ve a Canales y busca la tarjeta de tu número de WhatsApp.",
          "En el recuadro «Llamadas de WhatsApp», pulsa «Activar llamadas».",
          "Si quieres recibir llamadas solo en tu horario, marca «Solo en el horario de atención del negocio». Fuera de ese horario, WhatsApp invita al cliente a escribir.",
        ],
        paragraphs: ["Desde ese momento tus clientes ven el botón de llamar en tu chat de WhatsApp. Con «Desactivar» lo quitas."],
      },
      {
        heading: "Contestar una llamada",
        bullets: [
          "La llamada suena en cualquier página del panel para las personas que ven esa conversación en su bandeja.",
          "Pulsa «Contestar» o «Rechazar». Si otra persona contestó primero, verás «Otra persona del equipo ya contestó.».",
          "Durante la llamada puedes «Silenciar», abrir la conversación y «Colgar». Si sales del panel, la llamada se corta.",
          "Si el navegador pide permiso para el micrófono, acéptalo; sin él no se puede contestar.",
        ],
      },
      {
        heading: "Después de la llamada",
        paragraphs: [
          "El historial de la conversación muestra cada llamada: quién la atendió y cuánto duró, o si fue perdida o rechazada. En Reportes, la sección «Llamadas de WhatsApp» muestra las llamadas recibidas, atendidas y perdidas, y el tiempo en llamada.",
        ],
      },
    ],
  },
  notificaciones: {
    title: "Notificaciones: campana, sonido y avisos del escritorio",
    summary: "Qué te avisa Whasalia, cómo revisar tus notificaciones y cómo activar el sonido y los avisos del escritorio.",
    sections: [
      {
        heading: "La campana",
        paragraphs: [
          "La campana, en la cabecera del panel, muestra cuántas notificaciones tienes sin leer. Al abrirla ves las últimas; toca una para ir al chat o a la página que corresponde. Con «Marcar todas como leídas» limpias el contador, y con «Ver todas las notificaciones» abres la página completa.",
        ],
      },
      {
        heading: "Qué te avisa",
        bullets: [
          "Menciones: alguien te mencionó con @ en una nota interna.",
          "Asignaciones y Transferencias: te asignaron o te pasaron una conversación.",
          "La IA pide una persona: un agente de IA pasó un chat al equipo.",
          "Pedidos de acceso: alguien quiere escribir en un chat asignado a ti.",
          "Pedidos: llegó un pedido de tu tienda online, si ves la sección Pedidos.",
          "Facturación y créditos: avisos de tu plan y tus créditos, solo para administradores.",
          "Reportes: tu reporte PDF está listo para descargar.",
          "Sistema: entre otros, «Tarea por vencer» y «Tarea vencida» para tus tareas.",
        ],
      },
      {
        heading: "Sonido y avisos del escritorio",
        steps: [
          "Abre la campana.",
          "Usa «Sonido activado» / «Sonido apagado» para prender o apagar el sonido.",
          "Pulsa «Activar avisos en el escritorio» y acepta el permiso del navegador.",
        ],
        paragraphs: [
          "Suenan y salen en el escritorio las menciones, asignaciones, transferencias, los pedidos de una persona por la IA y los pedidos de acceso. El aviso del escritorio aparece cuando Whasalia no está en la pestaña que tienes al frente. Los dos ajustes se guardan en cada navegador. Si dice «Avisos del escritorio bloqueados en el navegador», habilítalos en la configuración del sitio en tu navegador.",
        ],
      },
      {
        heading: "La página de notificaciones",
        paragraphs: [
          "Muestra todas tus notificaciones del negocio. Filtra por periodo (Hoy, Últimos 7 días, Últimos 30 días, Todo o Elegir fechas), por tipo y con «Solo sin leer».",
        ],
      },
    ],
  },
  "catalogo-pedidos-y-reservas": {
    title: "Catálogo, pedidos y reservas",
    summary: "Un mapa de lo que puedes usar para vender y agendar en Whasalia, y en qué artículo se explica cada parte.",
    sections: [
      {
        heading: "Activa los módulos",
        paragraphs: [
          "En Ajustes → Configuración del negocio → Industria y módulos activa lo que usas: Productos, Pedidos, Servicios, Citas y reservas, Profesionales y agenda. Al elegir tu tipo de negocio se activan los recomendados, y los nombres de las secciones se adaptan a tu rubro (lo explica «Tipos de negocio: qué cambia según tu rubro»).",
        ],
      },
      {
        heading: "Vender productos",
        bullets: [
          "Productos: fotos, precios, variantes, categorías, atributos e importación desde Excel. Ver «Cargar y organizar tus productos».",
          "Los agentes de IA con la habilidad Catálogo buscan productos y comparten precios y fotos; con la habilidad Pedidos toman pedidos por el chat.",
          "Pedidos: estados, verificación de pagos y avisos al cliente. Ver «Gestionar pedidos: estados, pagos y avisos al cliente».",
          "Opciones de entrega y métodos de pago de los pedidos por chat. Ver «Entregas y métodos de pago».",
          "Tienda online: envíos, cargos, stock y servicios en la tienda. Ver «Publicar tu tienda online».",
          "Catálogo en PDF, catálogo de WhatsApp (plan pago) y lista de espera, cada uno con su artículo.",
        ],
      },
      {
        heading: "Agendar citas",
        bullets: [
          "Reservas: lista y calendario, agendar a mano, estados y mensajes al cliente. Ver «Agendar y gestionar reservas».",
          "Profesionales y servicios: horarios, ausencias, precios y duraciones. Ver «Profesionales, horarios y servicios».",
          "Con la habilidad Citas y reservas, el agente de IA consulta, agenda y reprograma. Con «Enviar agenda», el cliente elige día y hora tocando opciones en el chat, sin IA y sin gastar créditos.",
          "Google Calendar (un calendario general o uno por profesional) y Calendly. Ver «Conectar Google Calendar y Calendly».",
          "Recordatorios a la hora que elijas (de 30 minutos a 48 horas antes), con «Confirmo» y «Cambiar fecha». Ver «Recordatorios automáticos de citas».",
        ],
      },
    ],
  },
  "difusiones-con-plantillas": {
    title: "Difusiones con plantillas de WhatsApp",
    summary: "Crea plantillas aprobadas por Meta y envíalas a muchos contactos a la vez, eligiendo la audiencia por etiquetas, campos, origen o un archivo CSV.",
    sections: [
      {
        heading: "Por qué se usan plantillas",
        paragraphs: [
          "WhatsApp solo deja enviar mensajes libres hasta 24 horas después del último mensaje del cliente. Para escribir fuera de esa ventana, o a muchos a la vez, necesitas una plantilla aprobada por Meta. Meta cobra cada plantilla según sus tarifas oficiales y el país del cliente; Whasalia no añade recargo.",
        ],
      },
      {
        heading: "Crear una plantilla",
        steps: [
          "Ve a Ajustes → Plantillas y pulsa «Nueva plantilla», o empieza desde una sugerida.",
          "Elige la categoría: Marketing, Utilidad o Autenticación.",
          "Escribe el mensaje, agrega variables con un ejemplo de cada una y, si quieres, un encabezado, un pie y botones.",
          "Revisa la vista previa y envíala a Meta.",
          "Espera a que pase de «En revisión» a «Aprobada». Si Meta la rechaza, corrígela y vuelve a enviarla.",
        ],
      },
      {
        heading: "Enviar una difusión",
        steps: [
          "Ve a Difusiones y pulsa «Nueva difusión».",
          "Plantilla: elige una aprobada.",
          "Audiencia: Todos los contactos, Por etiquetas (puedes excluir contactos con otras etiquetas), Campo personalizado (es, no es o contiene un valor), Por origen o Subir CSV. Verás los destinatarios estimados.",
          "Personalizar: asigna cada variable a un dato del contacto, un campo personalizado o un valor fijo. Si la plantilla tiene un archivo en el encabezado o un botón con enlace variable, aquí eliges el archivo y el final del enlace.",
          "Enviar: ponle nombre, revisa el resumen y pulsa «Enviar difusión», o «Guardar borrador». Antes de salir te pide confirmar con «Confirmar y enviar».",
        ],
        paragraphs: [
          "Crear y enviar difusiones es de los administradores.",
        ],
      },
      {
        heading: "Enviar a una lista (CSV)",
        bullets: [
          "Sube un archivo CSV con una columna de teléfono (teléfono, celular o whatsapp) y, si quieres, nombre y otras columnas, que luego puedes usar como variables. Con «Descargar ejemplo» tienes un modelo.",
          "También puedes pegar los números, uno por línea o con columnas separadas por coma.",
          "Los números sin código de país se toman como de Perú (+51). Los repetidos se quitan y las filas con error se muestran aparte.",
          "Los números que no están en tus contactos se agregan como contactos, así sus respuestas llegan a la bandeja.",
          "Envía solo a personas que aceptaron recibir tus mensajes por WhatsApp.",
        ],
      },
      {
        heading: "Por origen",
        paragraphs: [
          "La audiencia «Por origen» elige a quienes llegaron desde un anuncio, una publicación, un enlace de campaña o de forma orgánica. En «Contar» decides si vale solo la «Primera llegada» o «Cualquier llegada».",
        ],
      },
      {
        heading: "Seguimiento",
        paragraphs: [
          "En el detalle de la difusión ves los totales de Destinatarios, Enviados, Entregados, Leídos, Respondieron y Fallidos, y el «Embudo». Abajo está el estado de cada destinatario: Enviado, Entregado, Leído, Respondió o Falló, con un filtro por estado. Las respuestas llegan a la bandeja como conversaciones normales.",
        ],
      },
      {
        heading: "Límite del plan gratis y créditos",
        bullets: [
          "En el plan gratis hay un límite de envíos de difusión por ciclo mensual. Cada contacto que recibe una difusión cuenta como un envío y los fallidos no cuentan.",
          "El ciclo empieza cada mes en la fecha en que creaste tu cuenta. En Difusiones ves cuántos envíos llevas y cuándo vuelve a cero.",
          "Con el plan mensual los envíos no tienen límite.",
          "Las difusiones no usan créditos de Whasalia. Lo que cobra Meta por las plantillas va aparte.",
        ],
      },
    ],
  },
  "automatizaciones-flujos-y-seguimientos": {
    title: "Automatizaciones, flujos y seguimientos",
    summary: "Haz que Whasalia responda, etiquete, asigne y haga seguimientos sin intervención, y arma menús con botones para todos tus canales.",
    sections: [
      {
        heading: "Automatizaciones",
        paragraphs: [
          "Ve a Automatizaciones. Puedes empezar desde una plantilla (bienvenida, fuera de horario, calificar prospectos, seguimientos) o desde cero. Funcionan en WhatsApp, Instagram, Messenger, Telegram y el chat web.",
        ],
        bullets: [
          "Disparadores: Mensaje nuevo recibido, Primer mensaje del contacto, Coincide con palabra clave, Contacto nuevo creado, Conversación asignada, Etiqueta agregada, Programada, El cliente no respondió y Llega desde un anuncio o enlace.",
          "«Programada» corre en los días y la hora que elijas, una vez por semana o una sola vez, para cada contacto con la etiqueta que elijas.",
          "Pasos: Enviar mensaje, Enviar plantilla, Agregar o Quitar etiqueta, Asignar conversación, Actualizar campo del contacto, Crear negocio, Esperar, Condición (si / si no), Enviar webhook, Cerrar conversación y Seguimiento con IA.",
        ],
      },
      {
        heading: "Seguimientos automáticos",
        steps: [
          "Crea una automatización con el disparador «El cliente no respondió».",
          "Elige el tiempo en minutos, horas o días, o «Último aviso antes de que cierre la ventana (23 h)».",
          "Elige los canales y si aplica a chats que atiende la IA, una persona o todos.",
          "Agrega el paso: un mensaje, una plantilla (obligatoria en WhatsApp pasadas las 24 horas) o «Seguimiento con IA».",
        ],
        paragraphs: [
          "Si el cliente escribe antes, el seguimiento se cancela.",
        ],
      },
      {
        heading: "Flujos",
        steps: [
          "Ve a Automatizaciones → Flujos y pulsa «Nuevo flujo».",
          "Empieza con una plantilla (menú de bienvenida, preguntas frecuentes, captura de datos) o desde cero.",
          "Elige cómo se activa: una palabra clave, el primer mensaje del cliente o solo manual.",
          "Arma los pasos con botones y ramas, y guarda.",
        ],
        paragraphs: [
          "Los flujos están en Beta y funcionan en todos tus canales; donde no conviene usar botones, puedes mostrar las opciones como texto numerado.",
          "En Ejecuciones ves las 50 más recientes con el registro de cada paso.",
        ],
      },
      {
        heading: "Respuestas a comentarios",
        paragraphs: [
          "En Automatizaciones → Comentarios crea reglas para responder los comentarios de Instagram y Facebook (todos o los que tienen una palabra clave). Whasalia responde el comentario y le escribe por privado a quien comentó; la conversación sigue en la bandeja. Puedes escribir varias respuestas públicas y se elige una al azar, y cada persona recibe respuesta una sola vez por publicación.",
        ],
      },
      {
        heading: "Cuánto cuesta",
        bullets: [
          "Los mensajes de las automatizaciones son gratis.",
          "Los flujos son gratis, sin importar cuántos clientes los recorran ni cuántos pasos tengan.",
          "Responder comentarios con texto fijo es gratis; con IA, cada comentario respondido usa créditos.",
          "Los pasos con IA usan créditos de IA.",
        ],
      },
    ],
  },
  "reportes-y-metricas": {
    title: "Reportes y métricas del equipo",
    summary: "Mide cómo atiende tu equipo y qué ventas traen tus canales: tiempos de respuesta, SLA, desempeño por agente, IA, llamadas, motivos de cierre, satisfacción y origen de clientes.",
    sections: [
      {
        heading: "Periodo y filtros",
        bullets: [
          "Periodo: Hoy, 7 días, 30 días, Este mes o Personalizado. En Personalizado eliges «Desde» y «Hasta» (hasta 366 días) y pulsas «Aplicar». Las fechas usan la zona horaria de tu negocio.",
          "Filtros: «Canal» y, en los reportes de todo el negocio, «Agente» y «Equipo».",
        ],
      },
      {
        heading: "Secciones de Reportes",
        bullets: [
          "Atención: conversaciones nuevas, primera respuesta y primera respuesta humana (mediana y P90), porcentaje respondido dentro de tu meta, tiempo de resolución, sesiones respondidas por la IA o por personas, sesiones sin respuesta y la lista «Esperando respuesta ahora». Si recibes llamadas de WhatsApp, también ves las recibidas, atendidas y perdidas, y el tiempo en llamada.",
          "Volumen: mensajes por día, por canal y «Por propósito del canal», la «Hora más ocupada» y el mapa de «Horas pico».",
          "Equipo: respuestas de personas frente a la IA, «Quién atendió cada conversación» (Solo IA, IA y luego personas, Solo personas o Sin respuesta) y «Desempeño por agente».",
          "IA: mensajes de la IA, «Tasa de derivación a personas», el detalle «Por agente de IA», los créditos usados y los mensajes automáticos. Los saludos, menús y fotos de productos no usan créditos.",
          "Ventas: pedidos, ventas, «Conversión a pedido», reservas, y pedidos y reservas por estado.",
          "Solo administradores: Origen de clientes, Enlaces de campaña y WhatsApp (Meta), con una estimación de los mensajes que Meta cobra.",
        ],
        paragraphs: ["Los agentes ven «Mi desempeño», con sus propios números. Reportes también muestra los motivos de cierre y la satisfacción del cliente (CSAT) del periodo."],
      },
      {
        heading: "Cómo se calculan",
        paragraphs: [
          "Pulsa «¿Cómo se calculan estas métricas?» para ver cada definición. Los tiempos se miden por sesión de atención: una sesión empieza con el primer mensaje del cliente cuando no hay una sesión abierta, es decir, después de 24 horas de silencio desde la última respuesta o después de resolver la conversación. Las notas internas y los mensajes del sistema no cuentan como respuesta.",
        ],
      },
      {
        heading: "Ajustes de reportes",
        steps: [
          "En Reportes, pulsa «Ajustes». Solo lo ven los administradores.",
          "Escribe la «Meta de primera respuesta (minutos)». Viene en 15.",
          "Opcional: escribe el «Tipo de cambio» de tu moneda por 1 USD, para convertir los costos estimados de WhatsApp. Si lo dejas vacío, se usa el valor por defecto.",
          "Guarda. El porcentaje dentro de la meta se calcula con el nuevo valor.",
        ],
      },
      {
        heading: "Enlaces de campaña y QR",
        steps: [
          "Ve a Reportes → Enlaces de campaña y pulsa «Nuevo enlace».",
          "Elige el canal (WhatsApp, Instagram o Messenger) y ponle un nombre por campaña.",
          "Comparte el enlace o descarga su «Código QR».",
          "Mira cuántos clics, chats, clientes y ventas trae cada uno, y revisa Reportes → Origen de clientes.",
        ],
      },
      {
        heading: "Descargar y exportar",
        bullets: [
          "«Descargar PDF»: gratis para todos. Se prepara en segundo plano y te avisamos en las notificaciones cuando está listo. Puedes tener hasta 3 en preparación a la vez, y cada PDF se puede descargar durante 7 días.",
          "«Exportar CSV» de las tablas (las abres con «Ver tabla de datos»): incluido en el plan mensual.",
          "Respaldo completo en Ajustes → Respaldo: incluido en el plan mensual.",
        ],
      },
    ],
  },
  "planes-creditos-y-facturacion": {
    title: "Planes, créditos y facturación",
    summary: "Qué incluye el plan gratis y el plan mensual, cómo funcionan los créditos y los créditos adicionales, y cómo pagar con tarjeta en soles.",
    sections: [
      {
        heading: "Plan gratis",
        bullets: [
          "Gratis para siempre: todo el CRM, bandeja compartida, usuarios ilimitados, reportes, automatizaciones y flujos.",
          "1 cuenta conectada por servicio: 1 WhatsApp, 1 Instagram, 1 página de Facebook, y así con cada canal.",
          "Créditos gratis para la IA, renovados cada mes.",
          "Reportes en PDF incluidos. Probar tus agentes de IA usa créditos, las difusiones tienen un límite de envíos al mes y el catálogo en PDF lleva la marca de Whasalia.",
          "Exportar a CSV, descargar respaldos y el catálogo de WhatsApp son del plan pago.",
        ],
      },
      {
        heading: "Plan mensual",
        bullets: [
          "Se paga en soles con tarjeta, a través de Culqi. El precio actual, con IGV, está en la página de Precios.",
          "Incluye un paquete de créditos cada mes (la cantidad actual está en la página de Precios) y cuentas ilimitadas de cada servicio.",
          "Marian y las pruebas de tus agentes sin gastar créditos, difusiones sin límite, catálogo en PDF sin marca de agua, catálogo de WhatsApp, exportaciones a CSV y respaldos.",
          "Los créditos del plan vencen en cada renovación: no se acumulan de un mes a otro.",
          "No se cobra por usuario. Puedes cancelar cuando quieras: sigue activo hasta el fin del mes pagado y después vuelves a 1 cuenta por servicio.",
        ],
      },
      {
        heading: "Qué gasta créditos",
        paragraphs: ["Solo el trabajo automático. Las respuestas de las personas nunca cuestan nada. La lista completa, con lo que usaste este mes, está en Ajustes → Créditos."],
        bullets: [
          "Acciones de la IA: respuestas, seguimientos con IA, resúmenes, respuestas sugeridas y datos guardados en el CRM.",
          "Responder comentarios con texto fijo es gratis; con IA, cada comentario respondido usa créditos.",
          "Lectura de audios con IA: por cada minuto o fracción. Lectura de imágenes: por imagen. Lectura de PDF: por página.",
          "Comentarios respondidos con IA (con texto fijo son gratis).",
          "Flujos, automatizaciones y recordatorios de citas: gratis.",
          "En el plan gratis, cada pregunta a Marian: 1 crédito.",
        ],
      },
      {
        heading: "Créditos adicionales y límite",
        paragraphs: [
          "Con el plan mensual, si se acaban los créditos del mes, la IA sigue con créditos adicionales. Solo se cobra lo que usas, de forma proporcional, en la factura del mes siguiente, hasta el «Límite de consumo extra al mes» que elijas. Al llegar al límite, las acciones automáticas se detienen hasta que lo subas o empiece el mes siguiente. Los mensajes siguen llegando a la bandeja para tu equipo.",
        ],
      },
      {
        heading: "Suscribirte",
        steps: [
          "Pulsa «Suscribirme» en la barra superior (lo ven los administradores de cuentas gratis en computadora) o ve a Ajustes → Facturación.",
          "Si es la primera vez, completa tus datos de facturación: DNI o RUC, dirección y teléfono.",
          "Escribe tu tarjeta en la ventana segura de Culqi y paga. El plan queda activo al instante y recibes tu comprobante por correo.",
        ],
        paragraphs: [
          "El plan y los créditos son de cada negocio: si administras varios, cada uno tiene los suyos.",
        ],
      },
      {
        heading: "Dónde ves tu plan y tus créditos",
        paragraphs: ["Son dos pestañas de Ajustes, solo para administradores:"],
        bullets: [
          "Ajustes → Créditos: tus «Créditos disponibles», «Cuánto cuesta cada acción» en créditos y los «Movimientos» de tus créditos.",
          "Ajustes → Facturación: las «Facturas» de cada cobro mensual, con su boleta o factura.",
          "En cualquiera de las dos, el enlace «Tu plan y facturación» abre el detalle de tu plan: estado, créditos disponibles, próxima facturación, próximo cobro estimado y tarjeta. Ahí también cambias la tarjeta con «Cambiar tarjeta», ajustas el «Límite de consumo extra al mes», editas tus «Datos de facturación» o cancelas con «Cancelar plan».",
        ],
      },
      {
        heading: "WhatsApp y Meta",
        paragraphs: [
          "Meta cobra aparte los mensajes de plantilla de WhatsApp según sus tarifas oficiales, directamente a tu cuenta de WhatsApp Business. Whasalia no añade recargo.",
        ],
      },
    ],
  },
  "api-webhooks-y-conector-mcp": {
    title: "API, webhooks y conector MCP",
    summary: "Conecta Whasalia con tus sistemas por API REST y webhooks, y con Claude, ChatGPT u otros asistentes mediante el conector MCP.",
    sections: [
      {
        heading: "Claves de API",
        steps: [
          "Ve a Ajustes → Integraciones, pulsa «Nueva integración» y activa Claves de API.",
          "Pulsa «Nueva clave» y escribe un nombre.",
          "En «Permisos», marca solo lo que la integración necesita.",
          "En «Vencimiento», elige «Sin vencimiento» o 30, 90 o 365 días.",
          "Copia la clave: se muestra una sola vez («Copia tu clave ahora»).",
        ],
        paragraphs: [
          "Solo los administradores crean y revocan claves. Cada clave pertenece a tu negocio y se envía en la cabecera Authorization (Bearer) de cada petición; en «Cómo usarla» tienes un ejemplo para probarla. En la lista ves su estado («Activa», «Revocada» o «Vencida») y su último uso. «Revocar» corta el acceso de inmediato y no se puede deshacer.",
        ],
      },
      {
        heading: "Permisos de las claves",
        bullets: [
          "«Lectura total»: puede leer todo.",
          "«Lectura y escritura total»: puede leer y cambiar todo, y enviar mensajes.",
          "«Contactos y etiquetas», «Catálogo», «Pedidos», «Reservas / citas» y «CRM: oportunidades, tareas, equipo»: leer y cambiar solo ese recurso.",
          "«Conversaciones y mensajes (lectura)»: leer las conversaciones y sus mensajes.",
          "«Enviar mensajes»: responder en las conversaciones.",
          "«Conector MCP»: usar la clave con el conector MCP. No viene incluido en «Lectura y escritura total».",
        ],
      },
      {
        heading: "Qué puedes hacer con la API",
        bullets: [
          "Contactos y etiquetas: listar, crear, editar y unir contactos, y poner o quitar etiquetas.",
          "Conversaciones: listarlas, leer sus mensajes (sin notas internas) y enviar texto, archivos o plantillas de WhatsApp.",
          "Reservas, catálogo y pedidos: listar, crear y editar.",
          "CRM: embudos con sus etapas, personas del equipo, oportunidades y tareas.",
          "Cada clave puede hacer hasta 120 peticiones por minuto.",
          "La referencia completa, con ejemplos y errores, está en la página de Documentación de la API (whasalia.com/api-docs).",
        ],
      },
      {
        heading: "Mensajes y créditos",
        bullets: [
          "Cada mensaje enviado por la API usa 1 crédito. Leer y crear datos es gratis, y un envío que falla no cobra.",
          "Si el negocio no tiene créditos, el mensaje no se envía y la API devuelve un error.",
          "En WhatsApp, fuera de la ventana de 24 horas solo se pueden enviar plantillas aprobadas.",
        ],
      },
      {
        heading: "Webhooks",
        steps: [
          "En Ajustes → Integraciones, activa Webhooks y pulsa «Agregar endpoint».",
          "Escribe la URL: debe ser https, y las direcciones privadas o internas se rechazan. Si quieres, agrega una descripción.",
          "En «Eventos», elige los que quieres recibir o «Todos los eventos (también los futuros)».",
          "Guarda el «Secreto de firma»: no se vuelve a mostrar.",
        ],
        paragraphs: [
          "Cada aviso es un POST con JSON firmado con HMAC-SHA256 en la cabecera X-Whasalia-Signature. Para verificarlo, calcula el HMAC-SHA256 del cuerpo recibido, sin modificarlo, con el secreto, y rechaza las firmas con más de 5 minutos. Puedes tener hasta 20 endpoints.",
        ],
      },
      {
        heading: "Eventos que puedes recibir",
        bullets: [
          "Mensajes: «Mensaje recibido» y «Mensaje enviado».",
          "Conversaciones: «Conversación creada», «Conversación asignada» y «Conversación resuelta».",
          "Contactos: «Contacto creado» y «Contacto actualizado».",
          "Pedidos: «Pedido creado», «Cambio de estado del pedido» y «Pedido pagado».",
          "Reservas: «Reserva creada» y «Cambio de estado de la reserva».",
          "CRM e inmobiliaria: «Lead calificado (inmobiliaria)» y «Oportunidad cambió de etapa».",
        ],
      },
      {
        heading: "Pruebas, entregas y fallos",
        bullets: [
          "«Enviar prueba» manda un evento «Prueba (ping)» y te muestra la respuesta de tu servidor.",
          "En «Entregas» ves las últimas 50 entregas de cada URL, con su estado, la respuesta y los intentos. «Reenviar» vuelve a mandar una; el endpoint tiene que estar activo.",
          "Si tu URL falla, se reintenta a 1 min, 5 min, 30 min, 2 h, 6 h y 24 h.",
          "Tras 20 fallos seguidos, el endpoint se desactiva solo y los administradores reciben la notificación «Webhook desactivado por fallos». Cuando lo arregles, pulsa «Activar».",
          "«Rotar secreto» crea un secreto nuevo y el anterior deja de valer de inmediato: actualiza tu receptor.",
          "Las automatizaciones también pueden enviar un webhook como paso.",
        ],
      },
      {
        heading: "n8n, Make o Zapier",
        paragraphs: [
          "Se conectan con una clave de API para leer y escribir datos, y con webhooks para enterarse al instante de lo que pasa en Whasalia.",
        ],
      },
      {
        heading: "Conector MCP (Claude, ChatGPT y otros)",
        paragraphs: [
          "Para usar Whasalia desde tu asistente de IA, ve a Ajustes → Conector MCP, copia la dirección del conector y agrégala en tu app. El asistente trabaja con tus mismos permisos y cada mensaje que envía a un cliente usa 1 crédito. Los propietarios y administradores siempre pueden usarlo; un agente, si un administrador le da el permiso «Conector MCP». La guía completa está en el artículo del Conector MCP.",
        ],
      },
    ],
  },
  "que-puede-hacer-cada-rol": {
    title: "Qué puede hacer cada rol: tabla de permisos",
    summary: "Lo que pueden hacer el propietario, los administradores y los agentes en Whasalia, y qué cambia cuando le das a un agente una sección o un permiso de configuración.",
    sections: [
      {
        heading: "Los tres roles",
        bullets: [
          "Propietario: puede hacer todo. Es el único que invita administradores, cambia el rol de administradores y propietarios, y los quita del negocio. Puede haber más de uno.",
          "Administrador: ve todo el panel, todas las conversaciones y los datos completos de los clientes. Configura el negocio, conecta canales, maneja Créditos, Facturación, Integraciones y Respaldo, e invita y quita agentes.",
          "Agente: atiende chats y ve solo las secciones que le marcaron, con las conversaciones y los datos de contacto que le permitieron ver.",
        ],
      },
      {
        heading: "Las secciones que puede ver un agente",
        paragraphs: ["En Ajustes → Miembros → Permisos, «Qué puede ver» agrupa las secciones así:"],
        bullets: [
          "Principal: Panel, Bandeja de entrada, Contactos, Embudos y Tareas.",
          "Negocio, según tus módulos: Reservas (también abre los profesionales), Catálogo (también los servicios) y Pedidos y tienda (también la tienda online y la lista de espera).",
          "Herramientas: Agentes IA (con las preguntas frecuentes y el registro de IA), Automatizaciones y flujos (con comentarios y recordatorios), Publicaciones, Difusiones, Canales y Reportes.",
          "Configuración: los permisos de configuración, que se explican más abajo.",
        ],
      },
      {
        heading: "Qué significa «Todo»",
        paragraphs: [
          "«Todo» marca todas las secciones para ver, también las que se agreguen en el futuro, pero ningún permiso de configuración. Su perfil y Soporte siempre están disponibles.",
          "Si un agente abre una página que no tiene, Whasalia lo lleva a su primera sección abierta. El bloqueo también se aplica en el servidor, no solo en el menú.",
        ],
      },
      {
        heading: "Ver no es lo mismo que cambiar",
        paragraphs: ["En estas secciones el agente ve todo, pero los cambios son de los administradores. Verás avisos como «Solo los administradores pueden crear o modificar agentes.»:"],
        bullets: [
          "Agentes IA y preguntas frecuentes.",
          "Automatizaciones, flujos, respuestas a comentarios y recordatorios.",
          "Difusiones.",
          "Canales: conectar, editar, pausar o eliminar un canal, su menú de bienvenida y sus llamadas.",
          "Catálogo, servicios, profesionales y los ajustes de la tienda.",
          "Publicaciones.",
          "Embudos: crear o cambiar embudos, etapas y motivos de pérdida. Los negocios sí los crea y los mueve cualquier agente con la sección.",
          "Reportes: el agente ve «Mi desempeño»; los reportes de todo el negocio y sus ajustes son de los administradores.",
          "Bandeja: «Simular cliente», la herramienta para probar cómo responde tu negocio, solo la ven propietarios y administradores.",
        ],
      },
      {
        heading: "Lo que un agente con la sección sí puede hacer",
        bullets: [
          "Contactos: crear, editar, importar desde CSV, unir y borrar.",
          "Negocios y tareas.",
          "Pedidos: crear, cambiar el estado y marcar como pagado.",
          "Reservas: crear y editar.",
          "Crear sus propias respuestas rápidas, que son personales.",
          "Usar las plantillas, las etiquetas y las respuestas rápidas compartidas.",
        ],
      },
      {
        heading: "Permisos de configuración",
        paragraphs: [
          "En el grupo «Configuración» de «Qué puede ver» puedes darle a un agente, uno por uno: Plantillas de WhatsApp, Etiquetas, Campos personalizados, Grupos, Configuración del negocio y Conector MCP (Claude, ChatGPT…). Con cada uno puede crear y cambiar eso mismo, como un administrador; sin él, solo lo usa.",
          "Con «Etiquetas» crea, renombra y borra etiquetas, también desde un chat; poner una etiqueta que ya existe lo puede hacer cualquiera. Con «Grupos» también maneja la asignación automática, la firma del agente, el cierre automático, los motivos de cierre y la encuesta de satisfacción. Con «Configuración del negocio» cambia el perfil, los módulos y los horarios del negocio y, si los tienes, los métodos de pago y la asignación de leads.",
          "Créditos, Facturación, Integraciones, Respaldo y Miembros son siempre solo de administradores.",
        ],
      },
      {
        heading: "Quién maneja al equipo",
        bullets: [
          "Invitar agentes y cambiar sus permisos: propietarios y administradores.",
          "Invitar administradores, cambiar el rol de un administrador o propietario y quitarlos: solo un propietario.",
          "Desactivar y reactivar: propietarios y administradores a los agentes; a administradores y propietarios, solo un propietario.",
          "Compartir respuestas rápidas con todo el equipo: solo administradores.",
        ],
      },
      {
        heading: "Marian y el Conector MCP",
        paragraphs: [
          "Marian y el Conector MCP trabajan con los mismos permisos de la persona que los usa: no abren secciones que esa persona no tiene, respetan las conversaciones que puede ver y le muestran ocultos los datos de contacto si los tiene ocultos.",
        ],
      },
    ],
  },
  "tu-perfil-contrasena-y-sesiones": {
    title: "Tu perfil, contraseña, sesiones e idioma",
    summary: "Cambia tu foto, tu nombre, tu correo y tu contraseña, cierra sesión en todos tus dispositivos y elige el idioma, el tema y si estás disponible.",
    sections: [
      {
        heading: "Tu perfil",
        paragraphs: ["Ve a Ajustes → Perfil, o pulsa «Perfil» en el menú de tu foto. Ahí cambias:"],
        bullets: [
          "Tu foto: «Subir foto» o «Cambiar foto», en PNG, JPG, WebP o GIF de hasta 2 MB. Con «Quitar» la borras.",
          "«Nombre visible»: es como te ve tu equipo. Tu foto y tu nombre aparecen en la cabecera, en el menú lateral y donde tus compañeros te vean.",
          "«Correo»: si lo cambias, revisa tu correo actual y el nuevo. Los dos deben confirmar antes de que el cambio se aplique.",
          "En «Datos de la cuenta» ves tu rol, desde cuándo eres miembro y tu ID de usuario.",
        ],
      },
      {
        heading: "Cambiar tu contraseña",
        steps: [
          "En Ajustes → Perfil, ve a «Contraseña».",
          "Escribe tu «Contraseña actual», la «Nueva contraseña» (de al menos 8 caracteres) y «Confirma la nueva contraseña».",
          "Pulsa «Cambiar contraseña». Tu sesión sigue abierta en este dispositivo.",
        ],
      },
      {
        heading: "Si olvidaste tu contraseña",
        steps: [
          "En la pantalla de inicio de sesión, pulsa «¿Olvidaste tu contraseña?».",
          "Escribe tu correo y pulsa «Enviar código».",
          "Escribe el código de 6 dígitos que te llega por correo y crea tu nueva contraseña.",
        ],
        paragraphs: ["Si en la pantalla de inicio aparecen «Continuar con Google» o «Continuar con Facebook», también puedes entrar con esa cuenta."],
      },
      {
        heading: "Cerrar sesión en todos tus dispositivos",
        paragraphs: [
          "En Ajustes → Perfil → «Sesiones activas», pulsa «Cerrar sesión en todos los dispositivos» y confirma. Se cierra la sesión en todos los dispositivos donde entraste, incluido este, y tendrás que volver a entrar. Úsalo si perdiste una laptop o compartiste tu contraseña.",
        ],
      },
      {
        heading: "Mi Google Calendar",
        paragraphs: [
          "Si tu negocio usa el módulo Profesionales y agenda con un Google Calendar por profesional, en Ajustes → Perfil aparece «Mi Google Calendar». Si tu usuario está vinculado a un profesional, conectas ahí tu calendario: tus reservas llegan como eventos y lo que tengas ocupado no se ofrece a los clientes. Si no estás vinculado, pide a un administrador que te vincule.",
        ],
      },
      {
        heading: "Idioma, tema y disponibilidad",
        bullets: [
          "Idioma: elige español o inglés en la barra superior o en el menú de tu foto.",
          "Tema: cambia entre modo claro y oscuro desde la barra superior.",
          "«Disponible»: está en el menú de tu foto. Encendido, recibes conversaciones por asignación automática; apagado, no te llegan conversaciones automáticas.",
        ],
      },
    ],
  },
  "configuracion-del-negocio": {
    title: "Configurar los datos, horarios y módulos de tu negocio",
    summary: "Completa los datos de tu negocio, elige sus módulos, cómo se llaman las cosas y tus horarios, para que tu equipo y tus agentes de IA trabajen con información real.",
    sections: [
      {
        heading: "Dónde está",
        paragraphs: [
          "Ve a Ajustes → Configuración del negocio. Lo ven los administradores y los agentes con el permiso «Configuración del negocio». Tiene las pestañas Perfil, Industria y módulos y Horarios. Pedidos y pagos aparece si usas el módulo Pedidos, y Asignación de leads en las inmobiliarias.",
          "Tus agentes de IA usan esta información para responder, así que vale la pena tenerla completa y al día.",
        ],
      },
      {
        heading: "Perfil",
        bullets: [
          "«Nombre del negocio» y «Especialidad o giro», por ejemplo Barbería clásica u Odontología.",
          "«Descripción (la usa la IA)»: qué hace tu negocio, qué lo distingue, sus políticas importantes y las formas de pago. Sé claro y concreto: tus agentes de IA leen este texto.",
          "«Contacto y ubicación»: teléfono, correo, sitio web, «Enlace de Google Maps», dirección, ciudad, estado o provincia, código postal y país.",
          "«Región»: la moneda de tus precios, la «Zona horaria» y el idioma principal del negocio. La zona horaria (America/Lima en Perú) se usa en tus horarios y reservas, en Reportes, en el Panel y en la condición «Hora del día» de las automatizaciones.",
        ],
      },
      {
        heading: "Industria y módulos",
        bullets: [
          "«Tipo de negocio»: define los nombres que ve tu equipo, los módulos disponibles y cómo se comporta la IA.",
          "«Módulos»: Citas y reservas, Profesionales y agenda, Servicios, Productos, Pedidos y Triaje de síntomas. Al elegir el tipo de negocio se activan los recomendados (dicen «Recomendado»), y puedes activar cualquier otro, por ejemplo si tu restaurante también da citas.",
          "Capacidad por horario: con reservas que no se asignan a una persona del equipo, eliges cuántas se aceptan al mismo tiempo, por ejemplo las mesas disponibles.",
          "«Nombres personalizados»: cómo se llaman en tu negocio el equipo, los servicios, las reservas y los clientes, en singular y en plural. Si dejas uno vacío, se usa el nombre sugerido.",
        ],
      },
      {
        heading: "Horarios",
        bullets: [
          "«Horario de atención»: marca cada día como abierto o cerrado, con su hora de apertura y de cierre, y agrega un «Descanso» si lo necesitas. Usa la zona horaria del negocio.",
          "«Fechas especiales»: feriados, cierres o un horario distinto en una fecha concreta. Elige la fecha, «Cerrado todo el día» u otro horario, y un motivo opcional.",
          "«Duración y horarios de las citas», con el módulo de reservas: la «Duración de una cita (sin servicio)» y cada cuánto «Las citas empiezan»: cada 15, 30 o 60 minutos. Si la cita es de un servicio, se usa la duración de ese servicio. «¿Cómo funciona?» te muestra ejemplos. Los cambios aplican a las citas nuevas.",
        ],
      },
      {
        heading: "Pedidos y pagos",
        paragraphs: [
          "Con el módulo Pedidos, en esta pestaña eliges las «Opciones de entrega habilitadas», el «Costo de delivery», el «Pedido mínimo», si quieres «Avisar al cliente cuando cambie el estado» de su pedido, y tus «Métodos de pago».",
        ],
      },
      {
        heading: "El asistente «Configura tu negocio»",
        paragraphs: [
          "En un negocio nuevo, los administradores ven el asistente «Configura tu negocio», que pide lo más importante paso a paso: Tu negocio, Contacto, Horario, Qué vendes, Preguntas, Tu agente y Listo. Cada paso explica cómo lo usa tu agente de IA.",
          "Si pulsas «Lo configuraré luego», lo retomas desde el Panel, en la lista «Pon en marcha tu cuenta», con «Continuar configuración». Todo lo que guardes ahí lo puedes cambiar después en Configuración del negocio.",
        ],
      },
    ],
  },
  "etiquetas-y-campos-personalizados": {
    title: "Etiquetas y campos personalizados",
    summary: "Clasifica a tus clientes con etiquetas de colores, que la IA también puede poner, y guarda datos propios de cada contacto con campos personalizados.",
    sections: [
      {
        heading: "Crear una etiqueta",
        steps: [
          "Ve a Ajustes → Etiquetas y pulsa «Nueva etiqueta».",
          "Escribe el «Nombre» y elige un «Color».",
          "Opcional: en «Cuándo la pone la IA», describe cuándo debe ponerla el agente de IA, por ejemplo «el cliente pregunta por ortodoncia o brackets».",
          "Guarda la etiqueta.",
        ],
      },
      {
        heading: "Cuándo la pone la IA",
        paragraphs: [
          "Si le dices a la IA cuándo usar cada etiqueta, el agente la pone solo. Si dejas «Cuándo la pone la IA» vacío, solo la pone cuando el nombre lo deja muy claro. Cada etiqueta que pone la IA usa créditos.",
        ],
      },
      {
        heading: "Dónde se usan las etiquetas",
        bullets: [
          "En la bandeja, para filtrar las conversaciones por «Etiquetas».",
          "En las difusiones, para enviar a los contactos con ciertas etiquetas o excluirlos.",
          "Si eliminas una etiqueta, se quita de todos los contactos. No se puede deshacer.",
        ],
      },
      {
        heading: "Crear un campo personalizado",
        steps: [
          "Ve a Ajustes → Campos personalizados y pulsa «Agregar campo».",
          "Escribe el «Nombre del campo», por ejemplo Cumpleaños o Distrito.",
          "Elige el «Tipo»: Texto, Número, Fecha, Lista de opciones o Sí / No. Si es una lista, escribe las «Opciones», una por línea.",
          "Pulsa «Guardar».",
        ],
        paragraphs: [
          "Los campos aparecen en la pestaña CRM del chat y en la ficha del contacto, donde tu equipo los llena. Si eliminas un campo, se borra el valor que tenía en cada contacto.",
        ],
      },
      {
        heading: "Quién puede crearlos",
        paragraphs: [
          "En Ajustes, las etiquetas y los campos los crean y los cambian los administradores y los agentes con el permiso «Etiquetas» o «Campos personalizados». El resto del equipo los usa: pone etiquetas en los chats y llena los campos de los contactos.",
        ],
      },
    ],
  },
  "respuestas-rapidas": {
    title: "Respuestas rápidas con atajos, variables y archivos",
    summary: "Guarda los mensajes que más escribes con un atajo, insértalos escribiendo / en el chat y compártelos con tu equipo.",
    sections: [
      {
        heading: "Crear una respuesta rápida",
        steps: [
          "Ve a Ajustes → Respuestas rápidas y pulsa «Nueva respuesta».",
          "Escribe el «Atajo»: minúsculas, números, - y _, por ejemplo horario.",
          "Escribe un «Título» y el «Mensaje».",
          "Opcional: en «Archivos adjuntos» añade hasta 5 archivos.",
          "Pulsa «Guardar».",
        ],
        paragraphs: ["Si aún no tienes ninguna, puedes partir de los ejemplos /saludo, /horario y /pago con «Usar este ejemplo»."],
      },
      {
        heading: "Variables",
        paragraphs: [
          "En el mensaje puedes usar {nombre}, {negocio}, {agente} y {fecha}. Al insertar la respuesta se cambian por el nombre del cliente, el nombre de tu negocio, tu nombre y la fecha de hoy. Si el cliente no tiene nombre, la variable se quita: «Hola {nombre}, …» queda como «Hola, …».",
        ],
      },
      {
        heading: "Usarlas en el chat",
        paragraphs: [
          "En la bandeja, escribe / en el cuadro del mensaje y elige la respuesta, o sigue escribiendo su atajo. El texto queda en el cuadro para que lo revises antes de enviarlo. Si el canal no admite archivos, se inserta solo el texto.",
        ],
      },
      {
        heading: "Personales y compartidas",
        bullets: [
          "Cada miembro crea sus propias respuestas, que solo ve él: dicen «Personal».",
          "Los administradores pueden marcar «Compartir con todo el equipo» para que todos la usen: dicen «Compartida». Las que crea un administrador vienen compartidas.",
          "Una respuesta compartida solo la cambian o la borran los administradores; una personal, quien la creó.",
        ],
      },
      {
        heading: "Respuestas rápidas y plantillas",
        paragraphs: [
          "Las respuestas rápidas no necesitan aprobación de Meta. En WhatsApp, fuera de la ventana de 24 horas necesitas una plantilla aprobada.",
        ],
      },
    ],
  },
  "respaldo-de-datos": {
    title: "Descargar un respaldo de tus datos",
    summary: "Descarga un archivo ZIP con tus conversaciones, contactos, productos, automatizaciones y plantillas en CSV, para guardar una copia fuera de Whasalia.",
    sections: [
      {
        heading: "Antes de empezar",
        bullets: [
          "Solo los administradores ven Ajustes → Respaldo.",
          "Descargar respaldos es parte del plan mensual. En el plan gratis verás un aviso para suscribirte.",
        ],
      },
      {
        heading: "Pasos",
        steps: [
          "Ve a Ajustes → Respaldo.",
          "En «Qué incluir», marca lo que quieres: Conversaciones, Contactos, Productos, Automatizaciones o Plantillas de WhatsApp.",
          "Opcional: elige un rango con «Desde» y «Hasta». Si dejas las fechas vacías, descargas todo el historial. Las fechas usan la zona horaria de tu negocio.",
          "Si incluyes conversaciones, decide si quieres «Incluir notas internas del equipo».",
          "Pulsa «Descargar respaldo».",
        ],
      },
      {
        heading: "Qué recibes",
        bullets: [
          "Un archivo ZIP con archivos CSV que se abren en Excel o Google Sheets.",
          "En las conversaciones, los archivos (fotos, audios, documentos) van como enlace. Para abrirlos hay que haber iniciado sesión en Whasalia.",
          "Si descargas varios respaldos en poco tiempo, tendrás que esperar un rato antes del siguiente.",
        ],
      },
    ],
  },
  "varios-negocios": {
    title: "Administrar varios negocios con una cuenta",
    summary: "Usa una sola cuenta para varios negocios, cada uno con sus propios canales, contactos, equipo, configuración, plan y créditos.",
    sections: [
      {
        heading: "Cambiar de negocio",
        paragraphs: [
          "Pulsa el nombre de tu negocio, arriba en el menú lateral. Verás la lista de negocios a los que perteneces: elige uno y el panel cambia a ese negocio.",
        ],
      },
      {
        heading: "Crear otro negocio",
        steps: [
          "Pulsa el nombre de tu negocio, arriba en el menú lateral, y elige «Crear negocio».",
          "Escribe el «Nombre del negocio», elige el «Tipo de negocio» y el «País».",
          "Pulsa «Crear». Whasalia te lleva al negocio nuevo y quedas como su propietario.",
        ],
      },
      {
        heading: "Qué tiene cada negocio",
        bullets: [
          "Sus propios canales, contactos, conversaciones y equipo.",
          "Su propia configuración: datos, horarios, módulos, agentes de IA y automatizaciones.",
          "Su propio plan y sus propios créditos.",
          "Tu rol puede ser distinto en cada uno: por ejemplo, propietario en uno y agente en otro.",
        ],
      },
      {
        heading: "Unirte al negocio de otra persona",
        paragraphs: [
          "Si alguien te invita a su negocio, acepta la invitación desde el enlace del correo. Ese negocio se suma a tu lista y puedes pasar de uno a otro sin cerrar sesión.",
        ],
      },
    ],
  },
  "soporte-y-visita-guiada": {
    title: "Pedir ayuda: tickets, chat y visita guiada",
    summary: "Crea un ticket para el equipo de Whasalia, sigue sus respuestas en Soporte, chatea en vivo o repite la visita guiada del panel.",
    sections: [
      {
        heading: "Crear un ticket",
        steps: [
          "Pulsa el ícono de «Ayuda y soporte» en la barra superior y elige «Crear ticket».",
          "Escribe el «Asunto» y elige la «Categoría» (Problema técnico, Pagos y créditos, WhatsApp y canales, Agentes de IA, Cuenta y usuarios u Otro) y la «Prioridad» (Baja, Normal o Alta).",
          "En «Descripción», cuenta qué pasa, qué esperabas y los pasos para que se repita. Si ayuda, usa «Adjuntar archivos».",
          "Pulsa «Enviar ticket». Te responderemos por ahí y por correo.",
        ],
      },
      {
        heading: "Seguir tus tickets",
        paragraphs: [
          "En «Ayuda y soporte» → «Mis tickets» se abre la página Soporte, con tus tickets y la conversación con el equipo de soporte. Ahí respondes, creas otro con «Nuevo ticket» o lo cierras con «Cerrar ticket». Cada ticket tiene un estado:",
        ],
        bullets: [
          "Abierto: el equipo de soporte ya lo recibió.",
          "En proceso: el equipo está trabajando en él.",
          "Esperando tu respuesta: el equipo necesita algo de ti.",
          "Cerrado: si respondes, se vuelve a abrir.",
        ],
      },
      {
        heading: "Chat en vivo",
        paragraphs: [
          "«Chat online», en el mismo menú, abre un chat con el equipo de Whasalia. Si en ese momento no está disponible, crea un ticket.",
        ],
      },
      {
        heading: "Visita guiada",
        paragraphs: [
          "La visita guiada te muestra en un minuto dónde está cada cosa del panel. Para repetirla cuando quieras, pulsa el ícono de la brújula («Visita guiada») en la barra superior.",
        ],
      },
      {
        heading: "Configuración asistida",
        paragraphs: [
          "Si prefieres que te ayudemos, en «Ayuda y soporte» elige «Configuración asistida», si aparece: se abre WhatsApp con un mensaje para el equipo de Whasalia. Configuramos tu cuenta contigo en una videollamada por Google Meet: conectamos tu WhatsApp, Instagram y Messenger, cargamos tus horarios, servicios y preguntas frecuentes, y dejamos tu agente de IA y tus primeros flujos funcionando.",
          "Es un pago único, aparte del plan. A los propietarios y administradores se les ofrece una vez, al terminar la visita guiada; si hay un precio vigente, aparece en esa oferta.",
        ],
      },
    ],
  },
  // IA, continuación
  "asistente-de-ia-en-la-bandeja": {
    title: "Resumen, respuesta sugerida, transcripción y lectura de imágenes",
    summary: "Las herramientas de IA dentro de cada chat de la bandeja: resumir la conversación, sugerir o mejorar una respuesta, transcribir audios y leer imágenes y PDF.",
    sections: [
      {
        heading: "Resumir una conversación",
        steps: [
          "Abre el chat y pulsa «Resumir» en la cabecera.",
          "Pulsa «Generar resumen». Verás «Puntos clave», «Intención del cliente», «Pendientes» y «Siguiente paso sugerido».",
          "Usa «Copiar resumen» para pegarlo donde quieras, o «Regenerar» si el chat siguió avanzando.",
        ],
        paragraphs: [
          "El resumen se arma con los mensajes del chat; las notas internas no se usan. Queda guardado en la conversación con la fecha y quién lo generó, así tus compañeros lo ven sin generarlo otra vez.",
        ],
      },
      {
        heading: "Sugerir o mejorar una respuesta",
        bullets: [
          "Con la caja de respuesta vacía, pulsa «Sugerir respuesta»: la IA escribe un borrador según la conversación, la información del negocio y la personalidad del agente de IA del chat.",
          "Si ya escribiste algo, el botón dice «Mejorar mi borrador con IA» y reescribe tu texto.",
          "La sugerencia queda en la caja y nunca se envía sola: revísala, edítala y envíala tú.",
        ],
      },
      {
        heading: "Audios, imágenes y PDF",
        bullets: [
          "En una nota de voz, pulsa «Transcribir» y luego «Ver transcripción» u «Ocultar transcripción».",
          "En una imagen o un PDF, pulsa «Leer con IA» para ver su contenido en texto. Archivos de hasta 20 MB.",
          "Con «Volver a generar» repites la transcripción o la lectura.",
          "El resumen y la respuesta sugerida también tienen en cuenta las transcripciones y lecturas ya hechas.",
        ],
      },
      {
        heading: "Ajustes automáticos",
        paragraphs: [
          "Dentro de «Resumir», en cualquier chat, pulsa «Ajustes del asistente IA». Solo los administradores pueden cambiarlos:",
        ],
        bullets: [
          "«Transcribir audios entrantes automáticamente»: viene activado. Cada nota de voz que llega se convierte en texto, para tu equipo y para que el agente de IA pueda responderla.",
          "«Leer imágenes para el agente IA»: viene apagado. Si lo activas, cuando un agente de IA atiende el chat recibe una descripción breve de las imágenes del cliente.",
        ],
      },
      {
        heading: "Créditos",
        paragraphs: [
          "Cada resumen, sugerencia, transcripción y lectura usa créditos, también los automáticos. Ver de nuevo un resultado ya generado no vuelve a usarlos. Un administrador ve cuánto cuesta cada una en Ajustes → Créditos, en «Cuánto cuesta cada acción».",
        ],
      },
    ],
  },
  "la-ia-y-tu-equipo-en-un-chat": {
    title: "Cuándo responde la IA y cómo tomar el control",
    summary: "Qué agente de IA atiende cada chat, cuándo se pausa, cómo tomar la conversación y cómo devolvérsela a la IA.",
    sections: [
      {
        heading: "Quién responde un mensaje nuevo",
        steps: [
          "Si el cliente está dentro de un flujo, o su mensaje activa uno, responde el flujo.",
          "Si la conversación ya tiene un agente propio (por una opción del menú, una transferencia, un flujo o porque alguien lo eligió), responde ese agente.",
          "Si no, y el canal tiene menú de bienvenida, el cliente primero elige una opción.",
          "Si no, responde el agente de IA del canal. Si el canal no tiene agente, el chat queda para tu equipo.",
        ],
        paragraphs: [
          "En la cabecera del chat, al pasar el cursor sobre «Tomar conversación», ves «Atiende:» con el nombre del agente. En el panel del contacto, en «Agente IA», puedes elegir otro agente para ese chat o dejar el del canal.",
        ],
      },
      {
        heading: "Tomar la conversación",
        steps: [
          "Pulsa «Tomar conversación» en la cabecera del chat.",
          "La IA queda en pausa 12 horas en ese chat y respondes tú.",
          "Cuando termines, pulsa «Devolver a la IA» para que vuelva a responder de inmediato. Si no lo haces, vuelve sola al terminar las 12 horas.",
        ],
      },
      {
        heading: "Cuándo se pausa sola",
        bullets: [
          "Cuando alguien del equipo responde desde la bandeja.",
          "Con coexistencia, cuando respondes desde la app de WhatsApp Business del celular.",
          "Cuando el agente pasa la conversación a una persona: porque el cliente escribió una de las «Palabras para pasar con una persona», porque lo pidió o porque tus instrucciones lo indican.",
        ],
        paragraphs: [
          "Mientras la IA está en pausa, ni el menú de bienvenida ni el agente responden en ese chat. En todos los casos la pausa dura 12 horas, y el panel del contacto muestra «IA en pausa hasta las…» con la hora.",
        ],
      },
      {
        heading: "Cuando la IA pide una persona",
        paragraphs: [
          "El chat va a quien elegiste en «Al pasar a una persona, asignar a…» del agente, y esa persona recibe una notificación. Si nadie queda asignado, se avisa a todos los disponibles y el chat aparece en «Atención requerida», debajo de «Bandeja» en el menú lateral.",
        ],
      },
      {
        heading: "Si se acaban los créditos",
        paragraphs: [
          "Los agentes de IA dejan de responder y los mensajes llegan a la bandeja para tu equipo. Atender a mano no usa créditos.",
        ],
      },
    ],
  },
  "preguntas-frecuentes-para-la-ia": {
    title: "Preguntas frecuentes: respuestas exactas para tus agentes",
    summary: "Escribe una vez la respuesta a lo que más te preguntan y tus agentes de IA la usarán tal cual.",
    sections: [
      {
        heading: "Crear una pregunta frecuente",
        steps: [
          "Ve a Agentes IA → Preguntas frecuentes y pulsa «Nueva pregunta».",
          "Escribe la «Pregunta» y la «Respuesta», tal como quieres que la dé la IA.",
          "Si quieres, agrega «Palabras clave» para encontrarla rápido con el buscador.",
          "En «Disponible para» elige qué agentes pueden usarla. Sin selección, la pueden usar todos.",
        ],
        paragraphs: [
          "Solo los administradores crean, cambian y borran preguntas frecuentes; el resto del equipo las ve. También puedes pedirle a Marian que cree una.",
        ],
      },
      {
        heading: "Cómo las usa el agente",
        bullets: [
          "Solo las usa un agente con la habilidad «Preguntas frecuentes». Si no la tiene, en su pestaña Entrenamiento verás «Este agente no lo ve» junto a Preguntas frecuentes, con el botón «Activar».",
          "Cada agente usa las que no tienen agentes elegidos y las que tienen su nombre.",
          "Si cambias una respuesta, el agente usa la nueva desde su siguiente respuesta.",
        ],
      },
      {
        heading: "Preguntas frecuentes o entrenamiento",
        paragraphs: [
          "Usa preguntas frecuentes para respuestas fijas a preguntas concretas, como garantías, devoluciones o formas de pago. Usa el entrenamiento del agente para el contexto general que no tiene una pregunta exacta. En la lista de preguntas puedes filtrar por agente para ver cuáles usa cada uno.",
        ],
      },
    ],
  },
  "recepcionista-y-transferencias": {
    title: "Varios agentes: recepcionista y transferencias entre agentes",
    summary: "Separa ventas, soporte o citas en agentes distintos y deja que la IA pase cada conversación al agente indicado.",
    sections: [
      {
        heading: "Describe qué atiende cada agente",
        steps: [
          "Crea un agente para cada tema, por ejemplo uno de ventas y otro de soporte.",
          "En la pestaña Configuración de cada uno, llena «Qué atiende este agente», por ejemplo «Dudas sobre productos, precios, stock y recomendaciones de compra».",
        ],
        paragraphs: [
          "Ese texto es lo que leen el recepcionista y las transferencias para decidir a quién pasar la conversación. Si un agente no lo tiene, verás «Sin descripción: agrégale una para que lo encuentren las transferencias».",
        ],
      },
      {
        heading: "Crear un recepcionista",
        steps: [
          "En Agentes IA pulsa «Nuevo agente» y elige «Recepción (enrutador)», o activa la habilidad «Recepcionista» en un agente que ya tengas.",
          "En «Puede transferir a» marca los agentes a los que puede pasar la conversación. Si no marcas ninguno, puede transferir a todos los agentes activos que no sean recepcionistas.",
          "En Canales, asígnalo como «Agente de IA» del canal.",
        ],
      },
      {
        heading: "Transferencias entre cualquier agente",
        paragraphs: [
          "Cualquier agente, no solo el recepcionista, puede transferir si marcas agentes en su «Puede transferir a». Si el cliente pregunta por algo que atiende otro agente, le pasa la conversación y ese agente responde de inmediato. Desde ahí, el nuevo agente sigue atendiendo el chat, y en la conversación queda la línea «Transferida» con los nombres de los dos.",
          "Un agente sin agentes marcados y sin la habilidad «Recepcionista» no transfiere.",
        ],
      },
      {
        heading: "Probarlo",
        paragraphs: [
          "En la pestaña Probar del recepcionista escribe como cliente. Si transferiría la conversación, verás «El agente pasaría la conversación a» con el nombre del agente. En Agentes IA → Registro de IA, las transferencias reales aparecen con la intención «Transferencia a otro agente».",
        ],
      },
      {
        heading: "Otras formas de llegar a un agente",
        bullets: [
          "Con el menú de bienvenida del canal, el cliente elige una opción y lo atiende el agente de esa opción.",
          "En un flujo, el paso «Agente de IA» termina el flujo y ese agente toma la conversación.",
          "Tu equipo puede cambiar el agente de un chat en «Agente IA», en el panel del contacto.",
        ],
      },
    ],
  },
  "menu-de-bienvenida": {
    title: "Configurar el menú de bienvenida de un canal",
    summary: "Pregunta al cliente qué busca cuando escribe por primera vez y envíalo al agente de IA o a la persona correcta.",
    sections: [
      {
        heading: "Activar el menú",
        steps: [
          "Ve a Canales y, en la tarjeta del canal, pulsa «Configurar» en «Menú de bienvenida».",
          "Activa «Mostrar menú de bienvenida» y escribe la «Pregunta», por ejemplo «¿Qué estás buscando?».",
          "Pulsa «Agregar opción» y escribe el «Texto de la opción». Puedes poner hasta 10 y ordenarlas con «Subir» y «Bajar».",
          "En «La atiende» elige un agente de IA o «Equipo humano». Si eliges el equipo, en «Asignar a» puedes elegir a una persona o dejar «Sin asignar (todo el equipo)».",
          "Revisa la «Vista previa» y guarda.",
        ],
        paragraphs: [
          "Solo los administradores configuran el menú; el resto del equipo puede verlo con «Ver».",
        ],
      },
      {
        heading: "Cómo lo ve el cliente",
        bullets: [
          "En WhatsApp, hasta 3 opciones se envían como botones (máximo 20 caracteres cada una). De 4 a 10 se envían como lista (máximo 24 caracteres) y el «Texto del botón de la lista» es el que la abre.",
          "La «Descripción (opcional)» de cada opción solo se muestra cuando el menú va como lista.",
          "En Instagram, Messenger y el chat web se adapta como respuestas rápidas o menú numerado.",
          "El cliente puede tocar una opción o escribir su número o su nombre.",
        ],
      },
      {
        heading: "Qué pasa después",
        bullets: [
          "Si elige una opción con agente de IA, ese agente responde de inmediato y sigue atendiendo el chat.",
          "Si elige «Equipo humano», recibe un mensaje de que lo comunicarás con una persona y el chat pasa a tu equipo. Si nadie queda asignado, aparece en «Atención requerida».",
          "Si no elige ninguna opción, el menú se le envía otra vez hasta dos veces; después responde el agente del canal, si tiene uno.",
        ],
        paragraphs: [
          "El menú solo se envía en conversaciones nuevas y tiene prioridad sobre el agente del canal.",
        ],
      },
    ],
  },
  "registro-de-ia": {
    title: "Revisar lo que respondió la IA (Registro de IA)",
    summary: "Mira cada respuesta de tus agentes de IA, qué entendieron y con qué confianza, para mejorar su entrenamiento.",
    sections: [
      {
        heading: "Abrir el registro",
        paragraphs: [
          "Ve a Agentes IA → Registro de IA. Cada fila muestra la fecha, el cliente, el agente, el canal, la intención detectada y la confianza en porcentaje, junto con lo que dijo el cliente y lo que respondió la IA. Con «Abrir conversación» vas al chat completo.",
        ],
      },
      {
        heading: "Filtrar",
        bullets: [
          "«Agente»: las respuestas de un solo agente.",
          "«Intención»: Saludo, Pregunta frecuente, Info del negocio, Info de servicio, Precios, Disponibilidad, Reserva, Cancelación, Catálogo, Pedido, Pasó a humano, Transferencia a otro agente, Emergencia, Fuera de horario, Despedida u Otro.",
          "«Desde» y «Hasta»: un rango de fechas. «Limpiar filtros» los quita.",
        ],
      },
      {
        heading: "Usarlo para mejorar al agente",
        bullets: [
          "Si una respuesta tiene poca confianza o no es correcta, agrega lo que faltaba en la pestaña Entrenamiento del agente o crea una pregunta frecuente.",
          "Si ves muchos «Pasó a humano», revisa sus «Palabras para pasar con una persona» y sus instrucciones.",
          "Si ves «Transferencia a otro agente» hacia el agente equivocado, mejora el «Qué atiende este agente» de cada uno.",
          "Después prueba los cambios en la pestaña Probar.",
        ],
      },
    ],
  },
  // Ventas, reservas y rubros
  "productos-del-catalogo": {
    title: "Cargar y organizar tus productos",
    summary: "Agrega tus productos con fotos, precios, variantes y existencias, ordénalos por categorías e impórtalos desde Excel, para que la IA y tu tienda los usen.",
    sections: [
      {
        heading: "Dónde está",
        paragraphs: [
          "Con el módulo Productos activo, entra a Productos en el menú. La sección se llama según tu negocio, por ejemplo Menú o Propiedades. Solo los administradores pueden crear y editar; el resto del equipo lo ve en modo de solo lectura.",
        ],
      },
      {
        heading: "Crear un producto",
        steps: [
          "Pulsa el botón para agregar uno nuevo.",
          "En «Información básica», escribe el nombre, la descripción y la categoría.",
          "En «Precio e inventario», pon el precio o marca «Precio a consultar (sin precio público)». Si pones un «Precio anterior» mayor, se muestra tachado. Activa «Controlar existencias» para llevar el stock.",
          "En «Fotos», sube hasta 10 imágenes JPG, PNG, WebP o GIF de hasta 8 MB. La primera foto es la portada y la que envía la IA.",
          "Completa las «Características» de tu rubro y, en «Visibilidad», deja «Activo» para que lo vean la IA y tus clientes. «Destacado» hace que la IA lo ofrezca primero.",
          "Pulsa «Guardar».",
        ],
      },
      {
        heading: "Variantes",
        paragraphs: [
          "Si vendes tallas, colores o porciones, activa «Tiene variantes» y agrega cada una con su nombre y sus opciones. Cada variante puede tener su propio SKU, precio y existencias; si dejas su precio vacío, usa el del producto.",
        ],
      },
      {
        heading: "Categorías y atributos",
        bullets: [
          "Con «Categorías» creas, renombras, ordenas o eliminas categorías. Si eliminas una, sus productos quedan sin categoría, no se borran.",
          "Los «Atributos de productos» (marca, material, alérgenos…) se configuran en Ajustes → Configuración del negocio → Industria y módulos. Si marcas uno como «Filtrable», los clientes y la IA pueden filtrar por él.",
        ],
      },
      {
        heading: "Importar desde Excel o CSV",
        steps: [
          "Pulsa «Importar». Si quieres, primero usa «Descargar plantilla», que trae las columnas de tu tipo de negocio y una fila de ejemplo.",
          "Sube un archivo CSV, XLSX o XLS de hasta 2.000 filas y 10 MB. La primera fila debe tener los nombres de las columnas.",
          "Indica a qué campo corresponde cada columna. «Nombre» es obligatorio.",
          "Revisa las filas: las que tienen un SKU que ya existe actualizan ese producto, las demás se crean y las categorías nuevas se crean solas. Las filas con errores no se importan.",
          "Pulsa «Importar» y revisa el resultado.",
        ],
      },
      {
        heading: "Trabajar con muchos productos",
        bullets: [
          "Busca por nombre, SKU o característica, y filtra por categoría, estado, destacados o con existencias.",
          "Cambia entre la vista de lista y la de cuadrícula.",
          "Selecciona varios para activarlos, desactivarlos, cambiarles la categoría o eliminarlos. Al eliminar un producto se borran también sus variantes y fotos.",
        ],
      },
    ],
  },
  "catalogo-en-pdf": {
    title: "Tu catálogo en PDF",
    summary: "Arma un catálogo en PDF con tu diseño o sube el tuyo, para que tu equipo lo descargue y la IA lo envíe cuando un cliente lo pida.",
    sections: [
      {
        heading: "Dónde está",
        paragraphs: [
          "Ve a Tienda online → Catálogo. Ahí ves «Catálogo en PDF», con el botón «Diseño del PDF» para armarlo y «Descargar PDF» para bajarlo con el diseño guardado. Se actualiza solo cuando cambias productos, precios o el diseño.",
        ],
      },
      {
        heading: "Armar el diseño",
        bullets: [
          "«Diseño»: el estilo (Clásico, Vitrina o Boutique), los «Productos por hoja», el color principal, el logo y el fondo.",
          "«Productos»: todos los activos, por categorías o elegidos uno por uno; «Solo con stock» y «Agrupar por categoría». Con «Personalizar productos» eliges la foto principal, fotos extra, un texto y campos propios para cada uno.",
          "«Qué se ve»: activa o desactiva foto, precio, precio anterior, SKU, stock, descripción, categoría, variantes, atributos y etiquetas.",
          "«Textos»: portada, encabezado, pie de página, números de página y un texto al inicio y al final.",
          "«Pagos»: tus formas de pago activas de Pedidos y pagos, o un texto propio, con o sin códigos QR.",
        ],
        paragraphs: [
          "La vista previa se actualiza sola. Pulsa «Guardar diseño» cuando termines.",
        ],
      },
      {
        heading: "Usar tu propio PDF",
        paragraphs: [
          "Si ya tienes un catálogo hecho, por ejemplo en Canva, en «Archivo y agente» elige «Mi propio PDF» y súbelo (hasta 20 MB). Ese pasa a ser tu catálogo; el diseño se guarda, pero no se usa mientras tengas elegido tu PDF.",
        ],
      },
      {
        heading: "Que la IA lo envíe",
        paragraphs: [
          "En «Archivo y agente» activa «Enviar el PDF cuando un cliente pide el catálogo». Si tu tienda online no está publicada, el agente de IA envía el PDF por el chat. Si está publicada, comparte el enlace de la tienda, desde donde también se puede descargar el PDF.",
        ],
      },
      {
        heading: "Plan gratis y plan pago",
        paragraphs: [
          "En el plan gratis, el PDF lleva al pie «Generado por Whasalia.com». Con el plan pago sale sin esa marca.",
        ],
      },
    ],
  },
  "gestionar-pedidos": {
    title: "Gestionar pedidos: estados, pagos y avisos al cliente",
    summary: "Revisa los pedidos que llegan por el chat, la tienda o tu equipo, avanza su estado, verifica los pagos y avisa al cliente.",
    sections: [
      {
        heading: "De dónde llegan",
        paragraphs: [
          "Con el módulo Pedidos activo, entra a Pedidos en el menú. El contador muestra los pedidos nuevos. Cada pedido indica su origen: Asistente IA, Botones del chat, Registrado por el equipo, Chat web, Tienda online, Catálogo de WhatsApp o Tienda conectada (WooCommerce, VTEX, PrestaShop).",
        ],
      },
      {
        heading: "Ver y filtrar",
        bullets: [
          "Las pestañas separan los estados: Todos, Nuevos, Confirmados, En preparación, Listos, En camino, Entregados y Cancelados.",
          "Cambia entre la vista «Lista» y «Tablero».",
          "Filtra por pago (por ejemplo, «Por verificar»), busca por número, cliente o teléfono, o elige un rango de fechas.",
          "Activa el sonido para escuchar un aviso cuando llega un pedido nuevo.",
        ],
      },
      {
        heading: "Avanzar el estado",
        steps: [
          "Abre el pedido para ver el cliente, la entrega, los productos, el total, el pago y el «Historial».",
          "Pulsa «Confirmar» y luego avanza: En preparación, Listo, En camino y Entregado. En los servicios, usa «Marcar como realizado».",
          "Deja marcado «Notificar al cliente» si quieres que reciba un mensaje con el cambio. Solo se puede si el pedido tiene una conversación.",
          "Para anularlo, usa «Cancelar pedido». El motivo es opcional y se le envía al cliente.",
        ],
      },
      {
        heading: "Verificar el pago",
        bullets: [
          "El pago puede estar en Pago pendiente, Esperando comprobante, Por verificar, Pagado o Reembolsado.",
          "Si el método de pago pide comprobante y el cliente envía la captura por el chat, se guarda en el pedido y el pago pasa a «Por verificar».",
          "Revisa el «Comprobante de pago» en el detalle y pulsa «Marcar como pagado». Los pagos se verifican a mano: Whasalia no cobra por ti.",
        ],
      },
      {
        heading: "Registrar un pedido",
        paragraphs: [
          "Para un pedido tomado por teléfono o en persona, pulsa «Nuevo pedido», busca al cliente por nombre o teléfono, agrega los productos (y su variante) con su cantidad y, si es delivery, la dirección. Los precios se toman del catálogo; los productos con precio a consultar o en otra moneda no se pueden agregar.",
        ],
      },
    ],
  },
  "entregas-y-metodos-de-pago": {
    title: "Entregas y métodos de pago",
    summary: "Elige cómo entregas los pedidos hechos por el chat, el costo de delivery, el pedido mínimo y las formas de pago que ve tu cliente.",
    sections: [
      {
        heading: "Dónde está",
        paragraphs: [
          "Ve a Ajustes → Configuración del negocio → Pedidos y pagos. La pestaña aparece cuando tienes activo el módulo Pedidos. Esta configuración aplica a los pedidos hechos por el chat; los envíos de la tienda online se configuran aparte, en Tienda online → Envíos.",
        ],
      },
      {
        heading: "Entregas",
        bullets: [
          "«Opciones de entrega habilitadas»: Recojo en tienda, Delivery y Consumo en el local. Habilita al menos una.",
          "«Costo de delivery»: lo que se suma a los pedidos con delivery.",
          "«Pedido mínimo»: el monto mínimo para pedir. 0 significa sin mínimo.",
          "«Avisar al cliente cuando cambie el estado»: se le envía un mensaje en la conversación al confirmar, preparar, despachar o entregar. Puedes desactivarlo en cada pedido.",
        ],
      },
      {
        heading: "Métodos de pago",
        steps: [
          "Pulsa «Agregar método de pago».",
          "Escribe el nombre que verá el cliente, por ejemplo Yape, Plin o el nombre de tu banco.",
          "Elige el tipo: Código QR (billetera), Transferencia bancaria, Efectivo, Tarjeta contra entrega u Otro.",
          "Escribe las instrucciones (titular, número, CCI) y, para un QR, sube su imagen. Todo lo que escribas lo verá el cliente.",
          "Activa «Pedir comprobante» si quieres que el cliente envíe una captura del pago.",
        ],
        paragraphs: [
          "Los métodos se le muestran al cliente después de hacer su pedido y puedes activarlos, desactivarlos u ordenarlos. Los pagos llegan directo a tu cuenta y tu equipo los verifica a mano en Pedidos.",
        ],
      },
    ],
  },
  "tienda-online": {
    title: "Publicar tu tienda online",
    summary: "Convierte tu catálogo en una tienda web donde el cliente arma su carrito, elige envío y pago, y sigue su pedido.",
    sections: [
      {
        heading: "Qué necesitas",
        paragraphs: [
          "Tienda online aparece en el menú cuando tienes activos los módulos Productos y Pedidos. Solo los administradores pueden cambiarla. Para publicarla necesitas:",
        ],
        bullets: [
          "Los pedidos activos.",
          "Un perfil de envío activo o el recojo en tienda.",
          "Un método de pago activo, en Ajustes → Configuración del negocio → Pedidos y pagos.",
          "Al menos un producto activo con precio o un servicio visible en la tienda.",
        ],
      },
      {
        heading: "General",
        bullets: [
          "«Aspecto»: la frase de la tienda, la imagen de portada, el color principal y el WhatsApp de la tienda (si lo dejas vacío, se usa el teléfono del negocio).",
          "«Dirección de tu tienda»: el nombre que va en el enlace. Si la cambias, los enlaces anteriores siguen funcionando y llevan a la nueva.",
          "«Recojo en tienda», con la dirección de recojo, y una «Nota en el checkout».",
          "«Stock y lista de espera»: ocultar el stock, mostrar la cantidad o solo «¡Casi agotado!» cuando quedan pocas unidades, y el botón «Notifícame disponibilidad» en los productos agotados. Cada producto puede tener su propia regla.",
          "«Servicios»: si ofreces «Pagar en el local» al reservar servicios.",
        ],
        paragraphs: [
          "Pulsa «Publicar tienda». Mientras no la publiques, solo tu equipo la ve en vista previa.",
        ],
      },
      {
        heading: "Envíos y cargos",
        bullets: [
          "En Envíos crea «Perfiles de envío»: Gratis, Precio fijo por envío, Por peso (por rangos en kg, con el peso de cada producto) o Pago de envío en destino. Cada uno puede tener tiempo de entrega y «Envío gratis desde».",
          "«Cargos adicionales»: montos fijos, como el empaquetado, que se suman a los pedidos con envío. Pueden ser obligatorios u opcionales, y no se cobran cuando el cliente recoge en tienda.",
        ],
      },
      {
        heading: "Servicios en la tienda",
        paragraphs: [
          "En cada servicio, en su bloque «Tienda online», eliges «Mostrar en la tienda» y qué pasa al comprarlo: «El cliente reserva su cita» (elige día y hora entre tus horarios libres) o «Se coordina después» (la fecha se acuerda por chat). También puedes cambiar ahí si permite «Pagar en el local».",
        ],
      },
      {
        heading: "El pedido del cliente",
        paragraphs: [
          "Los pedidos de la tienda llegan a Pedidos. Al terminar la compra, el cliente llega a la página de su pedido, con su propio enlace, donde ve el estado, el pago y cómo pagar, con las instrucciones y el QR del método que eligió. Si el método pide comprobante, tiene un botón para enviártelo por WhatsApp.",
        ],
      },
    ],
  },
  "catalogo-de-whatsapp": {
    title: "Mostrar tus productos en el catálogo de WhatsApp",
    summary: "Conecta tu catálogo con WhatsApp para que tus clientes vean tus productos y te envíen su carrito sin salir del chat.",
    sections: [
      {
        heading: "Qué es",
        paragraphs: [
          "Con el catálogo conectado, tu WhatsApp muestra el ícono de tienda en el chat, el carrito y las fichas de producto. Whasalia es la fuente principal: lo que edites directamente en Meta Commerce Manager se reemplaza en la siguiente sincronización.",
          "El feed de productos es una exportación de tu catálogo y está incluido en el plan pago. Necesitas un número de WhatsApp conectado en Canales.",
        ],
      },
      {
        heading: "Conectarlo (una sola vez)",
        steps: [
          "Ve a Tienda online → WhatsApp y, en «Conectar con el feed de productos», crea y copia el «Enlace del feed».",
          "Entra a Meta Commerce Manager con la cuenta de negocio de tu WhatsApp y crea un catálogo de tipo «Comercio electrónico», o elige uno que ya tengas.",
          "En el catálogo ve a Catálogo → Orígenes de datos → Agregar artículos → Feed de datos → «Feed programado». Pega el enlace, elige «Cada hora» y la moneda de tu tienda.",
          "En WhatsApp Manager → Catálogo, conecta ese catálogo a tu número y activa «Mostrar catálogo» y «Carrito».",
        ],
      },
      {
        heading: "Cómo se mantiene al día",
        bullets: [
          "Meta lee tus productos cada hora: los cambios de precio, fotos o stock tardan hasta 1 hora en verse en WhatsApp.",
          "Si un cliente pide algo que ya se agotó, Whasalia revisa el stock real y le avisa antes de crear el pedido.",
          "En «Productos que no se envían a WhatsApp» ves cuáles quedan fuera: desactivados, sin foto, sin precio o en otra moneda.",
          "Si cambias el enlace con «Cambiar enlace», el anterior deja de funcionar y tienes que pegar el nuevo en Meta.",
        ],
      },
      {
        heading: "Los carritos",
        paragraphs: [
          "Cuando un cliente te envía su carrito por WhatsApp, el pedido aparece en Pedidos y el cliente recibe un enlace para elegir el envío y cómo pagar. Los productos enlazan a tu tienda online, así que conviene tenerla publicada.",
        ],
      },
    ],
  },
  "lista-de-espera": {
    title: "Lista de espera: avisar cuando vuelve el stock",
    summary: "Guarda a los clientes que quieren un producto agotado y avísales por WhatsApp cuando lo repongas.",
    sections: [
      {
        heading: "Cómo se llena",
        paragraphs: [
          "En Tienda online → General, en «Stock y lista de espera», activa el botón «Notifícame disponibilidad» en productos agotados (cada producto también puede mostrarlo o no). El cliente deja su WhatsApp y queda en Lista de espera, que aparece en el menú con los módulos Productos y Pedidos.",
        ],
      },
      {
        heading: "Avisar a los clientes",
        steps: [
          "Repón el stock del producto. En Productos verás el aviso «Ya hay stock: puedes avisar a…».",
          "Entra a Lista de espera, pestaña «Esperando».",
          "Pulsa «Avisar» en una persona o «Avisar a todos» en el producto. El aviso llega por WhatsApp.",
          "Los avisados pasan a la pestaña «Avisados». Con «Quitar de la lista» sacas a alguien sin avisarle.",
        ],
      },
      {
        heading: "La plantilla «Notificar llegada de stock»",
        paragraphs: [
          "WhatsApp solo deja escribir libremente hasta 24 horas después del último mensaje del cliente. Pasado ese tiempo, el aviso sale con la plantilla «Notificar llegada de stock». Whasalia la deja lista: pulsa «Enviar a Meta» para que la aprueben. Mientras está en revisión, solo puedes avisar a quien te escribió en las últimas 24 horas.",
        ],
      },
      {
        heading: "Si un aviso no sale",
        bullets: [
          "El producto aún no tiene stock.",
          "No hay un número de WhatsApp conectado.",
          "Pasaron más de 24 horas y la plantilla falta, no está aprobada o Meta la rechazó.",
          "WhatsApp no aceptó el mensaje.",
        ],
      },
    ],
  },
  "reservas-y-agenda": {
    title: "Agendar y gestionar reservas",
    summary: "Mira tu agenda en lista o calendario, agenda citas a mano, cambia su estado y envía mensajes al cliente.",
    sections: [
      {
        heading: "Dónde está",
        paragraphs: [
          "Con el módulo Citas y reservas activo, la sección aparece en el menú con el nombre de tu negocio: Citas, Turnos, Reservas, Clases o Visitas. Arriba ves las citas de hoy, las que faltan confirmar, las de los próximos 7 días y la tasa de cancelaciones (incluye inasistencias).",
        ],
      },
      {
        heading: "Ver tu agenda",
        bullets: [
          "Cambia entre «Lista» y «Calendario». En el calendario, haz doble clic en un día para agendar.",
          "Filtra por periodo (Próximas, Hoy, Anteriores o Todas), por estado y por profesional, o busca por nombre, teléfono o servicio.",
          "Cada cita muestra su origen: Agendado por IA, Manual, Flujo o Agenda del chat.",
        ],
      },
      {
        heading: "Agendar una cita",
        steps: [
          "Pulsa «Agendar».",
          "Busca al cliente por nombre o teléfono, o crea uno con «Nuevo contacto».",
          "Elige el servicio y el profesional, o «Cualquiera disponible».",
          "Elige la fecha y uno de los «Horarios disponibles», que se calculan con tu horario de atención y lo ya agendado. Ajusta la duración y, si aplica, el número de personas.",
          "Agrega «Notas internas» si quieres y deja «Avisar al cliente» para enviarle la confirmación por su canal.",
          "Pulsa «Guardar». Si el horario choca con otra cita o está fuera de tu horario, puedes usar «Guardar de todos modos» si lo acordaste con el cliente.",
        ],
      },
      {
        heading: "Estados y mensajes",
        bullets: [
          "Los estados son Pendiente, Confirmado, Completado, Cancelado y No asistió.",
          "En «Mensajes al cliente» envías la «Confirmación», un «Recordatorio» en ese momento, la «Opinión» (pide una calificación del 1 al 5) o un «Seguimiento» después de la visita.",
          "El historial del cliente muestra sus citas anteriores y sus opiniones.",
        ],
      },
      {
        heading: "Otras formas de agendar",
        bullets: [
          "El agente de IA con la habilidad Citas y reservas consulta, agenda y reprograma en el chat.",
          "Con «Enviar agenda» en el chat, el cliente elige día y hora tocando opciones, sin la IA y sin gastar créditos.",
          "Los flujos pueden incluir un paso de agenda.",
          "Si tus servicios están en la tienda online, el cliente puede reservar al comprarlos.",
        ],
      },
    ],
  },
  "profesionales-y-servicios": {
    title: "Profesionales, horarios y servicios",
    summary: "Registra a las personas que atienden citas con sus horarios y ausencias, y los servicios que ofreces con su precio y duración.",
    sections: [
      {
        heading: "Profesionales",
        paragraphs: [
          "Con el módulo Profesionales y agenda, la sección aparece en el menú con el nombre de tu negocio (por ejemplo, Equipo, Doctores o Barberos). Son las personas que atienden citas, no los miembros de Ajustes → Miembros. Solo los administradores los editan. Cada profesional tiene tres pestañas:",
        ],
        bullets: [
          "«Perfil»: nombre, puesto o especialidad, contacto, formación, experiencia, tarifa, idiomas, foto y biografía (la IA puede usarla para presentarle). Con «Usuario del CRM» lo vinculas a un miembro del equipo si también atiende chats, y con «Disponible para reservas» decides si se le ofrecen citas.",
          "«Disponibilidad»: sus días de trabajo y su turno. Opcionalmente, «Horarios fijos»: si un día los tiene, solo se ofrecen esas horas de inicio. Usa «Generar para este día» o «Generar para todos sus días», y haz clic en un horario para pausarlo.",
          "«Ausencias»: vacaciones, días libres o un horario distinto en una fecha.",
        ],
      },
      {
        heading: "Qué servicios realiza cada uno",
        paragraphs: [
          "En el profesional, marca los servicios que realiza. Si no marcas ninguno, la IA podrá ofrecerle cualquiera. La IA solo ofrece horarios libres de profesionales activos, dentro de su turno y del horario del negocio.",
        ],
      },
      {
        heading: "Servicios",
        paragraphs: [
          "Con el módulo Servicios, la sección se llama según tu negocio (Servicios, Tratamientos o Cursos). Si también vendes productos, está junto a Productos. Cada servicio tiene:",
        ],
        bullets: [
          "Nombre, descripción y categoría.",
          "Precio en la moneda del negocio; marca «Precio «desde»» si puede variar.",
          "«Duración (min)», entre 5 y 1440. Las citas de ese servicio duran eso.",
          "«Activo (la IA lo ofrece)».",
          "El bloque «Tienda online», para mostrarlo en tu tienda y elegir cómo se reserva y si permite «Pagar en el local».",
        ],
      },
      {
        heading: "Duración de las citas sin servicio",
        paragraphs: [
          "Para citas que no tienen un servicio, la duración y cada cuánto empiezan (15, 30 o 60 minutos) se configuran en Ajustes → Configuración del negocio → Horarios, en «Duración y horarios de las citas».",
        ],
      },
    ],
  },
  "google-calendar-y-calendly": {
    title: "Conectar Google Calendar y Calendly",
    summary: "Sincroniza tus citas con Google Calendar, con un calendario general o uno por profesional, o agenda con tu cuenta de Calendly.",
    sections: [
      {
        heading: "Antes de empezar",
        paragraphs: [
          "Las dos integraciones necesitan el módulo Citas y reservas. Se activan en Ajustes → Integraciones con «Nueva integración», donde un administrador elige Google Calendar o Calendly.",
        ],
      },
      {
        heading: "Google Calendar: elige el modo",
        bullets: [
          "«Un calendario general»: todas las citas van a un solo Google Calendar del negocio, y lo ocupado ahí no se ofrece a los clientes.",
          "«Uno por profesional»: cada profesional conecta su propio Google Calendar y atiende su agenda de forma individual.",
        ],
        paragraphs: [
          "Cada cita se crea como evento con su misma duración. Al cambiar de modo, las próximas citas se pasan al calendario elegido.",
        ],
      },
      {
        heading: "Conectar el calendario de un profesional",
        steps: [
          "Vincula al profesional con su usuario en su perfil, con «Usuario del CRM».",
          "La persona entra a Ajustes → Perfil → «Mi Google Calendar» y pulsa «Conectar Google Calendar». Un administrador también puede conectarlo desde Ajustes → Integraciones.",
          "Acepta los permisos de Google. Si Google retira el acceso, verás «Acceso revocado» y tendrás que reconectar.",
        ],
      },
      {
        heading: "Calendly",
        steps: [
          "En Ajustes → Integraciones, activa Calendly y pulsa «Conectar Calendly».",
          "En «Tipos de cita», elige qué servicio de Whasalia reserva cada tipo de cita de Calendly y, si quieres, el personal. Los que no tengan servicio no se usan. Un servicio solo puede estar ligado a un tipo de cita.",
          "Pulsa «Guardar».",
        ],
        paragraphs: [
          "Tu agente de IA ofrece los horarios libres de Calendly y reserva en el chat, o envía el enlace si tu plan de Calendly no permite reservar desde Whasalia. Las citas y cancelaciones hechas en Calendly se registran en Whasalia.",
        ],
      },
      {
        heading: "Límites de Calendly",
        bullets: [
          "Para reservar en Calendly, el contacto necesita un correo electrónico en su ficha.",
          "Las citas de Calendly no se pueden mover desde Whasalia: cancélala y crea una nueva.",
          "Los servicios vinculados a Calendly se reservan en Calendly, también desde «Enviar agenda».",
        ],
      },
    ],
  },
  "recordatorios-de-citas": {
    title: "Recordatorios automáticos de citas",
    summary: "Envía recordatorios antes de cada cita con botones para confirmar o cambiar la fecha, y reduce las inasistencias.",
    sections: [
      {
        heading: "Dónde están",
        paragraphs: [
          "Ve a Automatizaciones → Recordatorios. Aparece cuando tienes activo el módulo Citas y reservas. Solo los administradores pueden cambiarlos.",
        ],
      },
      {
        heading: "Cuándo se envían",
        bullets: [
          "Hay tres recordatorios: «24 horas antes», «4 horas antes» y «2 horas antes». Puedes desactivar los que no quieras.",
          "Se envían solos antes de cada cita confirmada o pendiente.",
          "Si se agenda con poca anticipación, solo sale el recordatorio más cercano.",
        ],
      },
      {
        heading: "Los botones",
        bullets: [
          "«Confirmo» marca la cita como confirmada.",
          "«Cambiar fecha» le muestra al cliente los horarios libres para elegir otro; al elegirlo, el horario anterior se cancela solo. Si no se puede, alguien del equipo lo ayuda.",
        ],
      },
      {
        heading: "Tu propio texto",
        paragraphs: [
          "En «Texto propio (opcional)» puedes escribir tu mensaje con {nombre}, {cita}, {servicio}, {profesional}, {fecha}, {hora} y {negocio}. Si lo dejas vacío, se usa el texto predeterminado.",
        ],
      },
      {
        heading: "Plantilla y créditos",
        paragraphs: [
          "Si el cliente no escribió en las últimas 24 horas, el recordatorio sale con una plantilla de WhatsApp aprobada por Meta, con los mismos dos botones. Whasalia la crea y la envía a revisión sola; ves su estado en la misma página.",
          "Los recordatorios son gratis. Si uno no sale, la cita muestra el motivo.",
        ],
      },
    ],
  },
  "tipos-de-negocio": {
    title: "Tipos de negocio: qué cambia según tu rubro",
    summary: "Al elegir tu tipo de negocio, Whasalia adapta los nombres, los módulos y los datos de tu catálogo a tu rubro.",
    sections: [
      {
        heading: "Dónde se elige",
        paragraphs: [
          "Lo eliges al crear tu negocio y lo cambias en Ajustes → Configuración del negocio → Industria y módulos, en «Tipo de negocio». Define los nombres que ve tu equipo, los módulos recomendados y cómo se comporta la IA.",
        ],
      },
      {
        heading: "Los tipos disponibles",
        bullets: [
          "Clínica / Consultorio: Doctores y Pacientes, con citas y servicios.",
          "Barbería: Barberos y Turnos, con servicios y productos.",
          "Spa / Salón de belleza: Terapeutas, Tratamientos y Reservas, con productos.",
          "Academia / Clases particulares: Profesores, Cursos, Clases y Alumnos.",
          "Restaurante / Cafetería: Reservaciones, Platillos y Menú, con pedidos.",
          "Tienda / E-commerce: productos y pedidos.",
          "Inmobiliaria: Asesores, Visitas y Propiedades, con captación de propiedades, perfil del lead y asignación de leads.",
          "Otro negocio: servicios, citas y productos.",
        ],
      },
      {
        heading: "Qué se adapta",
        bullets: [
          "Los nombres del menú y de las pantallas. Puedes cambiarlos en «Nombres personalizados».",
          "Los módulos que se activan al elegirlo, marcados como «Recomendado». Puedes activar cualquier otro.",
          "Los «Atributos de productos» del sector, como alérgenos en un restaurante o dormitorios en una inmobiliaria.",
          "La plantilla para importar productos, que trae las columnas de tu tipo de negocio.",
          "Si las reservas se asignan a un profesional o se controlan por «Máximo de reservas por horario», como las mesas de un restaurante.",
        ],
      },
    ],
  },
  "inmobiliarias-captacion-leads-y-propiedades": {
    title: "Whasalia para inmobiliarias",
    summary: "Publica tus propiedades, califica a los clientes con su perfil del lead, asígnalos a tus asesores y registra a los propietarios que quieren vender o alquilar.",
    sections: [
      {
        heading: "Propiedades",
        bullets: [
          "Con el tipo de negocio Inmobiliaria, tu catálogo se llama Propiedades y trae datos como operación, tipo, dormitorios, baños, área, distrito y amenidades.",
          "Cada propiedad tiene un estado: Disponible, Separada, Vendida o Alquilada. Las vendidas o alquiladas se ocultan solas: la IA deja de ofrecerlas y su página pública deja de mostrarse.",
          "Para la ubicación, pega un enlace de Google Maps o las coordenadas con «Pegar enlace de Google Maps».",
          "Cada propiedad activa tiene una «Página pública» para compartir por WhatsApp o redes, con fotos, precio, características, ubicación y botones para escribir o agendar visita. En «Páginas públicas de propiedades» puedes marcar «Ocultar de buscadores (Google)».",
        ],
      },
      {
        heading: "Perfil del lead",
        paragraphs: [
          "En el chat, el panel del contacto muestra el «Perfil del lead»: operación, zonas, tipo de propiedad, presupuesto, dormitorios, financiamiento, plazo y si quiere alertas de nuevas propiedades. La IA lo completa mientras conversa y tu equipo puede editarlo. Tiene un puntaje sobre 100.",
          "En «Coincidencias» ves las propiedades activas que encajan; con «Enviar al chat» se la mandas al cliente. Si activas «Avisarle de nuevas propiedades», le llega un mensaje cuando ingresa una que coincide.",
        ],
      },
      {
        heading: "Asignación de leads",
        paragraphs: [
          "En Ajustes → Configuración del negocio → Asignación de leads, crea reglas con «Nueva regla»: condiciones de operación, zona y presupuesto, y un destino, «Un agente» o «Un equipo (por turnos)». Cuando la IA califica un lead, se aplica la primera regla activa que coincida, de arriba hacia abajo. Solo se asignan conversaciones sin responsable y solo los administradores cambian las reglas.",
        ],
      },
      {
        heading: "Visitas",
        paragraphs: [
          "Las citas se llaman Visitas. Después de una visita, el cliente recibe la pregunta de qué le pareció la propiedad, con los botones «Me interesa», «Ver otras opciones» y «No me convenció», y tu equipo recibe el aviso.",
          "En Embudos, «Crear embudo inmobiliario» arma un embudo con las etapas Nuevo lead, Calificado, Visita agendada, Visitó, Negociación / Oferta, Separación y Cierre ganado, con motivos de pérdida inmobiliarios.",
        ],
      },
      {
        heading: "Captación de propiedades",
        steps: [
          "Entra a Captación en el menú. La IA registra ahí a los propietarios que quieren vender o alquilar con ustedes; también puedes crear una con «Nueva captación».",
          "Avanza cada captación por sus estados: Nueva, Contactado, Evaluada, Firmada, Descartada o Publicada. Usa la vista de tablero o de lista y el filtro «Asignadas a mí».",
          "Cuando esté lista, un administrador pulsa «Publicar como propiedad»: se crea la propiedad en el catálogo con sus datos y fotos, y la puedes editar antes de compartirla.",
        ],
      },
    ],
  },
  "plantillas-de-whatsapp": {
    title: "Crear y gestionar plantillas de WhatsApp",
    summary: "Escribe tus plantillas, mira cómo las verá tu cliente y envíalas a Meta para que las apruebe. Luego úsalas en chats, difusiones, automatizaciones y recordatorios.",
    sections: [
      {
        heading: "Dónde están y quién puede",
        paragraphs: [
          "Ve a Ajustes → Plantillas. Todo el equipo ve la lista; las crean y editan los administradores y los agentes con el permiso «Plantillas de WhatsApp». Con «Filtrar por estado» ves solo las que están en Borrador, En revisión, Aprobada o Rechazada.",
        ],
      },
      {
        heading: "Crear una plantilla",
        steps: [
          "Pulsa «Nueva plantilla». Puedes «Empezar con una sugerida» y adaptarla, o «Empezar desde cero».",
          "En «Título» escribe un nombre para reconocerla. El «Nombre en Meta» se arma solo; en «Avanzado» lo puedes cambiar (solo minúsculas, números y guion bajo) antes de enviarla, porque después ya no se puede.",
          "Elige el «Número de WhatsApp»: la plantilla se registra en la cuenta de WhatsApp Business de ese número.",
          "Elige la «Categoría» y el «Idioma», que debe ser el idioma en que está escrito el mensaje.",
          "Escribe el «Mensaje» y agrega variables con «Insertar variable». Para cada una pon un ejemplo y elige con qué se llena: nombre, teléfono, email o empresa del contacto, el nombre del negocio, o «Lo eliges al enviar».",
          "Si quieres, agrega encabezado, pie y botones. Revisa la vista previa con «Ver con ejemplos» o «Ver variables».",
          "Pulsa «Enviar a WhatsApp para aprobación», o «Guardar borrador» para terminarla después.",
        ],
      },
      {
        heading: "Límites del editor",
        bullets: [
          "Encabezado: Ninguno, Texto (hasta 60 caracteres y una sola variable), Imagen (JPG o PNG, hasta 5 MB), Video (MP4, hasta 16 MB) o Documento (PDF, hasta 100 MB). El archivo que subes es el ejemplo que revisa Meta; en cada envío puedes usar otro.",
          "Mensaje: hasta 1024 caracteres, con *negrita*, _cursiva_ y ~tachado~. No puede empezar ni terminar con una variable.",
          "Pie: hasta 60 caracteres, sin variables.",
          "Botones: hasta 10, de tipo «Respuesta rápida», «Abrir enlace» o «Llamar», con máximo 2 de enlace y 1 de llamada. Cada texto tiene hasta 25 caracteres y un enlace puede terminar con un dato variable.",
          "Autenticación: Meta escribe el texto con el código y un botón para copiarlo; tú eliges en cuántos minutos vence, entre 1 y 90.",
        ],
      },
      {
        heading: "La revisión de Meta",
        paragraphs: [
          "Meta suele responder en minutos y puede tardar hasta 24 horas. Si la rechaza, ves el motivo del rechazo; corrígela y vuelve a enviarla. Meta también puede cambiar la categoría si considera que el contenido corresponde a otra.",
          "Solo se editan los borradores y las plantillas rechazadas. Para cambiar una que ya está en revisión o aprobada, crea una nueva.",
        ],
      },
      {
        heading: "Sincronizar y eliminar",
        bullets: [
          "«Sincronizar con Meta» trae las plantillas de tu cuenta de WhatsApp Business, por ejemplo las que creaste en WhatsApp Manager, y actualiza su estado.",
          "«Eliminar» borra la plantilla aquí y también en tu cuenta de WhatsApp en Meta. No se puede deshacer.",
        ],
      },
      {
        heading: "Dónde se usan",
        paragraphs: [
          "Solo las plantillas aprobadas se pueden enviar: desde un chat cuando la ventana de 24 horas está cerrada, en una difusión, en el paso «Enviar plantilla» de una automatización y en los recordatorios de citas.",
          "En el editor de cada plantilla con botones de respuesta rápida está «Qué hace la IA cuando presionan cada botón», para decirle a tu agente de IA qué responder. Meta cobra por conversación según su tarifa.",
        ],
      },
    ],
  },
  "automatizaciones-paso-a-paso": {
    title: "Crear una automatización: disparadores, pasos y registros",
    summary: "Arma reglas que trabajan solas: elige qué las pone en marcha, qué pasos siguen y revisa cada ejecución.",
    sections: [
      {
        heading: "Empezar",
        steps: [
          "Ve a Automatizaciones. Elige una de las «Plantillas para empezar rápido» o pulsa «Crear automatización».",
          "Ponle nombre, elige el disparador y agrega los pasos con «Agregar paso».",
          "Pulsa «Guardar». En la lista la prendes o la pausas con «Activar» y «Desactivar».",
        ],
        paragraphs: [
          "Las crean y cambian los administradores. Funcionan en WhatsApp, Instagram, Messenger, Telegram y el chat web.",
          "Las plantillas son «Mensaje de bienvenida», «Fuera de horario», «Calificar prospectos», «Seguimiento sin respuesta (2 h)», «Último aviso antes de 24 h», «Recuperar cliente (3 días, plantilla)» y «Agenda de citas médicas». Se abren en el editor para que las adaptes.",
        ],
      },
      {
        heading: "Disparadores",
        bullets: [
          "«Mensaje nuevo recibido»: cualquier mensaje entrante.",
          "«Primer mensaje del contacto»: la primera vez que el contacto te escribe, también si lo agregaste a mano.",
          "«Coincide con palabra clave»: el mensaje tiene una de tus palabras clave. En «Tipo de coincidencia» eliges «Contiene» o «Exacta».",
          "«Contacto nuevo creado»: cuando un mensaje entrante crea un contacto.",
          "«Conversación asignada»: cuando una conversación se asigna a alguien del equipo, a mano, por transferencia o en el reparto automático. En «Asignada a» eliges a una persona o «Cualquier persona del equipo».",
          "«Etiqueta agregada»: cuando se agrega la etiqueta que elijas a un contacto o a una de sus conversaciones.",
          "«Programada»: en los días y la hora que elijas (más abajo).",
          "«El cliente no respondió»: para los seguimientos.",
          "«Llega desde un anuncio o enlace»: cuando un cliente escribe desde un anuncio, una publicación o un enlace de campaña.",
        ],
        paragraphs: [
          "Si un flujo o un agente de IA atiende el mensaje, las automatizaciones de «Mensaje nuevo recibido» y «Coincide con palabra clave» no corren para ese mensaje.",
        ],
      },
      {
        heading: "Automatizaciones programadas",
        steps: [
          "Elige el disparador «Programada».",
          "En «Se repite» elige «Cada semana» (todos los días o solo los días marcados) o «Una sola vez», con su fecha.",
          "Pon la «Hora». Se usa la zona horaria de tu negocio.",
          "En «¿Para quiénes?» elige una etiqueta: corre para cada contacto que la tenga, hasta 200 por vez. Si eliges «Para nadie en particular», corre una sola vez sin contacto, lo que sirve para webhooks o para crear negocios.",
        ],
        paragraphs: [
          "Un mensaje libre solo llega a los contactos que te escribieron en las últimas 24 horas; para el resto usa «Enviar plantilla».",
        ],
      },
      {
        heading: "Pasos",
        bullets: [
          "«Enviar mensaje» y «Enviar plantilla». Las plantillas solo funcionan en WhatsApp.",
          "«Agregar etiqueta» y «Quitar etiqueta».",
          "«Asignar conversación»: «Por turnos (round-robin)» o a un «Agente específico».",
          "«Actualizar campo del contacto»: Nombre, Correo o Empresa.",
          "«Crear negocio» en el embudo y la etapa que elijas.",
          "«Esperar» minutos, horas o días.",
          "«Condición (si / si no)»: revisa si «Tiene la etiqueta», un «Campo del contacto», el «Contenido del mensaje» o la «Hora del día» (con la hora de tu negocio, según su zona horaria), y sigue por Sí o por No.",
          "«Enviar webhook» a una URL, con un cuerpo opcional.",
          "«Cerrar conversación».",
          "«Seguimiento con IA»: la IA escribe un mensaje corto a partir de la conversación, si la ventana sigue abierta.",
        ],
      },
      {
        heading: "Avisos de la ventana de 24 horas",
        paragraphs: [
          "Al guardar, la «Revisión de la ventana de mensajería» te avisa si un mensaje libre va a salir cuando la ventana ya esté cerrada, o si usas una plantilla en un canal que no la admite. Lo marcado como «Impide activar» debe corregirse; con los avisos puedes guardar igual y verás «Guardado con avisos».",
        ],
      },
      {
        heading: "Duplicar y revisar",
        bullets: [
          "En el menú de cada automatización tienes «Editar», «Duplicar», «Ver registros» y «Eliminar». Eliminar borra también su historial de ejecuciones.",
          "La lista muestra cuántas ejecuciones lleva cada una y cuándo fue la última.",
          "En «Ver registros» ves cada ejecución con su contacto, su estado (correcta, parcial o fallida) y el detalle de cada paso.",
        ],
      },
      {
        heading: "Créditos",
        paragraphs: [
          "Cada mensaje que envía una automatización usa créditos, y el «Seguimiento con IA» usa créditos de IA. Si no te quedan créditos, esos mensajes no se envían.",
        ],
      },
    ],
  },
  "flujos-paso-a-paso": {
    title: "Armar un flujo: tipos de paso",
    summary: "Construye conversaciones con botones, listas y preguntas, decide a dónde lleva cada respuesta y revisa cómo las recorren tus clientes.",
    sections: [
      {
        heading: "Antes de empezar",
        paragraphs: [
          "Los flujos están en Automatizaciones → Flujos y llevan la etiqueta «Beta». Funcionan en todos tus canales: WhatsApp, Instagram, Messenger, Telegram y el chat web. Los crean y cambian los administradores.",
        ],
      },
      {
        heading: "Crear un flujo",
        steps: [
          "Pulsa «Nuevo flujo». Empieza con una plantilla («Menú de bienvenida», «Bot de preguntas frecuentes» o «Captura de prospectos») o desde cero.",
          "En «Activación» elige cuándo empieza: «Un mensaje contiene una palabra clave», «El primer mensaje que envía el cliente» o «Solo manual».",
          "Agrega los pasos con «Agregar paso» y elige el «Paso inicial».",
          "Pulsa «Guardar» y luego «Activar». Si algo falta, la lista de problemas te lleva al paso; cuando todo está bien dice «Sin problemas. Listo para activar.».",
        ],
      },
      {
        heading: "Tipos de paso",
        bullets: [
          "«Enviar mensaje»: un texto.",
          "«Enviar botones»: hasta 3 botones de hasta 20 caracteres; cada uno lleva a un paso distinto.",
          "«Enviar lista»: un menú de hasta 10 filas en total, repartidas en secciones. El botón que abre la lista tiene hasta 20 caracteres y cada fila hasta 24.",
          "«Pedir un dato»: hace una pregunta y guarda la respuesta en una variable. Luego la usas en los mensajes y notas siguientes, por ejemplo {{vars.nombre}}.",
          "«Si / si no»: revisa una «Variable capturada», si «El contacto tiene la etiqueta» o un «Campo del contacto», con «tiene valor», «está vacío», «es igual a» o «contiene».",
          "«Etiquetar contacto»: agrega o quita una etiqueta.",
          "«Pasar a un agente»: pasa la conversación a una persona del equipo, con una nota interna.",
          "«Pasar a un agente de IA»: un agente de IA sigue la conversación.",
          "«Agendar cita»: el cliente elige día y hora tocando opciones, sin la IA. Sigue por «Si agendó», «Si se envió el enlace de Calendly» o «Si no agendó».",
          "«Fin»: termina el flujo.",
        ],
      },
      {
        heading: "Botones, lista o texto numerado",
        paragraphs: [
          "En «Enviar botones» y «Enviar lista», «Cómo se muestra» te deja elegir entre los botones o la lista desplegable y el «Texto numerado», que acepta hasta 10 opciones. En todos los casos el cliente puede tocar la opción o escribir su número o su nombre.",
        ],
      },
      {
        heading: "Editar con comodidad",
        bullets: [
          "Deshacer (Ctrl+Z), Rehacer (Ctrl+Y) y Guardar (Ctrl+S).",
          "En cada paso: «Usar como inicial», «Subir», «Bajar», «Duplicar» y «Quitar».",
          "«Mostrar opciones avanzadas» enseña datos internos, como la «Clave del paso»; normalmente no hace falta tocarlos.",
          "Con «Pausar» detienes un flujo activo sin borrarlo. Desde la lista también puedes duplicar un flujo.",
        ],
      },
      {
        heading: "Ejecuciones",
        paragraphs: [
          "En «Ejecuciones» ves las 50 más recientes. Cada una tiene su estado (Activa, Completada, Transferida, Tiempo agotado, Pausada por un agente o Fallida), los reintentos, la duración y las variables capturadas. Si alguien del equipo responde en el chat, el flujo se pausa.",
          "Para probarlo, escríbele a uno de tus canales como lo haría un cliente, por ejemplo desde tu WhatsApp personal.",
        ],
      },
      {
        heading: "Créditos",
        paragraphs: [
          "Los flujos son gratis: recorrerlos no usa créditos. Solo los pasos con IA usan créditos.",
        ],
      },
    ],
  },
  "respuestas-a-comentarios": {
    title: "Responder comentarios de Instagram y Facebook",
    summary: "Crea reglas para que Whasalia responda los comentarios de tus publicaciones y le escriba por privado a quien comentó, y responde a mano cuando quieras.",
    sections: [
      {
        heading: "Antes de empezar",
        paragraphs: [
          "Conecta tu cuenta de Instagram o tu página de Facebook en Canales. Si la conectaste antes de que existiera esta función, vuelve a conectarla para dar el permiso de comentarios. Las reglas las crean los administradores en Automatizaciones → Comentarios.",
        ],
      },
      {
        heading: "Crear una regla",
        steps: [
          "Pulsa «Nueva regla» y ponle un «Nombre».",
          "Elige la «Cuenta» o «Todas las cuentas». En «Publicaciones» elige «Todas las publicaciones» o «Solo una publicación»; para esto último primero eliges una cuenta.",
          "En «Responder a» elige «Todos los comentarios» o «Solo comentarios con palabras clave». Las palabras van separadas por coma y basta con que el comentario tenga una; no importan mayúsculas ni tildes.",
          "Escribe la «Respuesta pública», que va debajo del comentario. Con «Agregar otra» sumas varias y se elige una al azar, para no repetir siempre lo mismo.",
          "Escribe el «Mensaje privado», que abre la conversación en la bandeja. En los dos textos puedes usar {nombre} para el nombre de la persona.",
          "Pulsa «Guardar». La regla necesita al menos una respuesta pública o un mensaje privado.",
        ],
      },
      {
        heading: "Cómo decide Whasalia",
        bullets: [
          "Si un comentario coincide con una regla de palabras clave y con otra de «Todos los comentarios», se usa la de palabras clave.",
          "Cada persona recibe respuesta una sola vez por publicación.",
          "El mensaje privado se envía una sola vez por comentario y dentro de los 7 días, por regla de Meta.",
          "Si la persona responde el privado, la conversación sigue en la bandeja con tu agente de IA o tu equipo.",
          "Las respuestas son los textos que tú escribiste; la IA no los redacta.",
        ],
      },
      {
        heading: "Revisar lo que se respondió",
        paragraphs: [
          "En «Últimos comentarios respondidos» ves cada comentario con su regla y su resultado: Respondido, En parte, Falló, Ya respondido antes o Sin créditos. Con «Ver chat» abres la conversación.",
        ],
      },
      {
        heading: "Responder a mano",
        paragraphs: [
          "En «Comentarios de tus publicaciones» eliges una cuenta y una publicación para ver sus comentarios, responder como tu cuenta con «Publicar respuesta» u «Ocultar» un comentario. Un comentario oculto solo lo ven tú y quien lo escribió, y con «Mostrar» vuelve a verse. Responder a mano no usa créditos.",
        ],
      },
      {
        heading: "Créditos",
        paragraphs: [
          "Cada comentario que responde una regla usa créditos, también con el plan mensual. Con el plan, si se acaban, sigue con créditos adicionales hasta tu límite de consumo extra; sin plan, las respuestas se pausan hasta que tengas créditos.",
        ],
      },
    ],
  },
  "origen-de-clientes": {
    title: "Saber de dónde llegan tus clientes: anuncios, publicaciones y enlaces",
    summary: "Mira por dónde llegó cada cliente, crea enlaces de campaña y usa el origen para enviar difusiones y poner en marcha automatizaciones.",
    sections: [
      {
        heading: "Qué se registra",
        paragraphs: [
          "Whasalia guarda el origen cuando un cliente llega desde un anuncio de clic a WhatsApp, Messenger o Instagram, desde una publicación o desde un enlace de campaña. Si llega sin nada de eso, es orgánico. Meta solo informa anuncios y publicaciones para los chats que empiezan desde ahí.",
        ],
      },
      {
        heading: "En el contacto",
        paragraphs: [
          "En el panel del contacto, «Origen del cliente» muestra su «Primera llegada» y, en «Todas sus llegadas», cada vez que volvió desde un anuncio, una publicación o un enlace. Con «Ver anuncio o publicación» abres el original.",
        ],
      },
      {
        heading: "Crear enlaces de campaña",
        steps: [
          "Ve a Reportes → Enlaces de campaña y pulsa «Nuevo enlace».",
          "Ponle un «Nombre» por campaña, por ejemplo «Influencer Ana» o «Volante navidad», y elige el «Canal»: WhatsApp, Instagram o Messenger.",
          "En WhatsApp, escribe el «Mensaje que el cliente envía». Al final se agrega un código corto para saber que llegó por ese enlace.",
          "Comparte el enlace con «Copiar enlace» o descarga su «Código QR» en PNG o SVG para tus volantes, empaques o tu local.",
        ],
        paragraphs: [
          "La tabla muestra clics, chats, clientes, pedidos, negocios e ingresos de cada enlace. Si eliminas un enlace, los clientes que ya trajo mantienen su origen.",
        ],
      },
      {
        heading: "El reporte de origen",
        paragraphs: [
          "En Reportes → Origen de clientes ves los clientes nuevos del período según su primera llegada (desde anuncios, desde enlaces u orgánicos), la conversión y los ingresos, por tipo de origen, por canal, por anuncio y por enlace. Usa el período y el canal elegidos; no aplica los filtros de agente ni de grupo. Estas pestañas son para los administradores.",
        ],
      },
      {
        heading: "Difusiones por origen",
        paragraphs: [
          "En una difusión, la audiencia «Por origen» elige a quienes llegaron desde un anuncio, una publicación, un enlace de campaña o de forma orgánica. Puedes contar solo la «Primera llegada» o «Cualquier llegada».",
        ],
      },
      {
        heading: "Automatizaciones por origen",
        paragraphs: [
          "El disparador «Llega desde un anuncio o enlace» corre cada vez que un cliente escribe desde un anuncio, una publicación o un enlace de campaña. Puedes limitarlo a cualquier anuncio, cualquier publicación, cualquier enlace de campaña o un enlace en particular, y escribir el ID de un anuncio para que corra solo con ese.",
        ],
      },
    ],
  },
  "publicar-en-tu-estado-de-whatsapp": {
    title: "Publicar en tu estado de WhatsApp desde Publicaciones",
    summary: "Prepara y programa fotos y videos para tu estado de WhatsApp, y deja que Whasalia cree publicaciones de tus productos.",
    sections: [
      {
        heading: "Cómo funciona",
        paragraphs: [
          "Meta no permite publicar estados de WhatsApp por API. Por eso, a la hora de cada publicación, Whasalia envía la foto o el video con el texto a los números que elijas, desde tu WhatsApp, con un enlace a una página para compartirlo directo en tu estado.",
        ],
      },
      {
        heading: "Configurarlo una vez",
        steps: [
          "Ve a Publicaciones → «Automático y ajustes» → «Estado de WhatsApp».",
          "En «Números que reciben el contenido» agrega uno o más números, con código de país.",
          "En «Se envía desde» elige el número de WhatsApp del negocio, o deja «El primer WhatsApp conectado».",
          "En la plantilla «Estado listo para publicar», pulsa «Enviar a Meta». Se usa cuando pasaron más de 24 horas desde que tu número le escribió al negocio.",
          "Pulsa «Guardar ajustes».",
        ],
        paragraphs: [
          "Usa un número distinto al de tu WhatsApp Business, por ejemplo tu celular personal, y escríbele «Hola» a tu negocio desde ese número de vez en cuando: así el contenido llega al instante, sin plantilla.",
        ],
      },
      {
        heading: "Crear una publicación",
        steps: [
          "Pulsa «Nueva publicación».",
          "Sube tus «Fotos y videos» (JPG, PNG o WebP; videos MP4 de hasta 100 MB) o pulsa «Usar un producto» para tomar la foto de tu catálogo.",
          "En «Dónde publicar» marca «Estado de WhatsApp».",
          "Escribe el «Texto» (hasta 2200 caracteres) o pulsa «Escribir con IA» para que lo redacte a partir del producto o de tu idea.",
          "En «Cuándo» elige «Ahora» o «Programar» con la fecha y hora. También puedes pulsar «Guardar borrador».",
        ],
        paragraphs: [
          "Whasalia revisa cada 5 minutos, así que una publicación programada puede salir hasta 5 minutos después de la hora elegida.",
        ],
      },
      {
        heading: "Compartirlo en tu estado",
        steps: [
          "Abre el mensaje que te llegó y toca el enlace.",
          "Toca «Compartir en WhatsApp» y elige «Mi estado».",
          "Si tu teléfono no lo permite, usa «Descargar» y «Copiar texto», y súbelo desde la pestaña Novedades de WhatsApp.",
        ],
      },
      {
        heading: "Publicaciones automáticas",
        bullets: [
          "«Al crear un producto»: publica el producto nuevo con su foto 30 minutos después de crearlo.",
          "«Cuando un producto agotado vuelve a tener stock»: como máximo una vez al día por producto.",
          "«Calendario semanal»: eliges días y horas; un día antes, Whasalia elige el producto que hace más tiempo no publicas y la IA escribe el texto.",
          "En «Antes de publicar lo automático» eliges «Quiero aprobarlas» (quedan «Por aprobar» y te avisamos) o «Publicar directo».",
          "En «Indicaciones para los textos de la IA» le dices cómo escribir, por ejemplo que tutee o que mencione el delivery gratis en Lima.",
        ],
      },
      {
        heading: "Estados, permisos y créditos",
        paragraphs: [
          "Las pestañas «Programadas», «Por aprobar» e «Historial» ordenan tus publicaciones. Cada una puede estar en Borrador, Por aprobar, Programada, Publicando, Publicada, Falló o Cancelada; mientras no salga, la puedes editar o cancelar. Crear y programar publicaciones es de los administradores.",
          "Los textos que escribe la IA usan créditos de IA. En el calendario, si no te quedan créditos, se usa un texto simple.",
        ],
      },
    ],
  },
  // Reportes, notificaciones y cuenta
  "el-panel-de-inicio": {
    title: "El Panel: widgets y personalización",
    summary: "Lo primero que ves al entrar: lo más importante de tu negocio hoy en widgets que puedes agregar, quitar y ordenar, y la lista para poner en marcha tu cuenta.",
    sections: [
      {
        heading: "Qué muestra el Panel",
        paragraphs: [
          "«Panel» es la primera opción del menú lateral. Muestra lo más importante de tu negocio hoy en tarjetas llamadas widgets: clientes esperando respuesta, conversaciones atendidas, ventas, el trabajo de la IA y tus tareas. Los agentes lo ven si tienen la sección «Panel» en sus permisos.",
        ],
      },
      {
        heading: "Personalizar tu Panel",
        steps: [
          "Pulsa «Personalizar».",
          "Pulsa «Agregar widget» y elige los que quieras. La lista está agrupada en Cuenta, Atención, Ventas, Inteligencia artificial y Equipo.",
          "Ordénalos con «Mover antes» y «Mover después», o quita uno con «Quitar widget». «Restablecer» vuelve al Panel que viene por defecto.",
          "Pulsa «Listo».",
        ],
        paragraphs: ["Los cambios se guardan solo para ti: cada persona del equipo arma su propio Panel."],
      },
      {
        heading: "Los widgets",
        bullets: [
          "Cuenta: «Créditos de IA» (tu saldo, cuándo vencen y el acceso a tu plan), «Cuentas conectadas» y «Respuestas gratis de WhatsApp» (cuántas respuestas gratis del mes usó cada número).",
          "Atención: «Conversaciones atendidas hoy», «Conversaciones activas», «Sin responder», «Mensajes hoy», «Conversaciones por canal hoy» y «Conversaciones en el tiempo».",
          "Ventas: «Nuevos leads hoy», «Negocios abiertos», «Embudo de ventas», «Pedidos hoy», «Agenda de hoy» y «Leads calientes».",
          "Inteligencia artificial: «IA hoy», con las respuestas de tus agentes, las derivadas a una persona y los créditos usados en el día.",
          "Equipo: «Tiempo de primera respuesta» (esta semana frente a la anterior), «Tiempo de respuesta por día», «Mis tareas», «Actividad reciente» y «Acciones rápidas».",
        ],
      },
      {
        heading: "Qué widgets ve cada persona",
        bullets: [
          "«Créditos de IA» y «Respuestas gratis de WhatsApp» son solo para propietarios y administradores.",
          "«Agenda de hoy» aparece si tu negocio usa reservas, y «Pedidos hoy» si usa pedidos.",
          "«Leads calientes» es para inmobiliarias.",
        ],
      },
      {
        heading: "Pon en marcha tu cuenta",
        paragraphs: [
          "Mientras no conectes tu primer canal, arriba del Panel aparece «Pon en marcha tu cuenta», con tu avance y el siguiente paso: completar los datos de tu negocio, crear, entrenar y probar tu agente de IA, y conectar un canal. Cuando conectas un canal, la lista desaparece.",
        ],
      },
    ],
  },
  "creditos-y-consumo": {
    title: "Ver tus créditos y cuánto cuesta cada acción",
    summary: "En Ajustes → Créditos ves tu saldo, cuándo vencen tus créditos, cuántos créditos usa cada acción automática y todos los movimientos de tu cuenta.",
    sections: [
      {
        heading: "Dónde verlos",
        paragraphs: [
          "Ve a Ajustes → Créditos. Es una pestaña solo para propietarios y administradores. Arriba ves tu plan y el enlace «Tu plan y facturación», que abre el detalle de tu plan.",
        ],
      },
      {
        heading: "Tu saldo",
        bullets: [
          "«Créditos disponibles»: los que te quedan, con un estimado de cuántas respuestas de IA alcanzan.",
          "Cuándo vencen: «… créditos vencen el …» o, con el plan mensual, «… créditos se renuevan el …».",
          "Si te quedan pocos créditos, o si se acabaron y tus agentes de IA están en pausa, también te avisamos arriba del panel, con el botón «Ver plan».",
        ],
      },
      {
        heading: "Cuánto cuesta cada acción",
        paragraphs: [
          "En «Cuánto cuesta cada acción» ves cuántos créditos usa cada cosa automática y cuántos usaste este mes en cada una («… usados este mes»). Las respuestas que escribe tu equipo nunca usan créditos.",
        ],
        bullets: [
          "Respuestas y seguimientos de la IA, y sus acciones en el CRM: datos guardados, negocios, etiquetas, tareas o notas.",
          "Herramientas de la bandeja: resumen de conversación, respuesta sugerida, transcripción de audio y lectura de imagen o PDF.",
          "Comentarios respondidos con IA. Los flujos, las automatizaciones, los recordatorios y las respuestas fijas a comentarios son gratis.",
          "Textos de publicaciones escritos con IA y mensajes enviados desde el Conector MCP o por la API.",
          "Mensajes de prueba de un agente y preguntas a Marian: con el plan mensual dicen «Gratis con tu plan».",
        ],
      },
      {
        heading: "Movimientos",
        paragraphs: ["En «Movimientos» ves cada entrada y salida de créditos con su tipo:"],
        bullets: [
          "Gratis del mes: los créditos gratis del plan gratis, renovados cada mes. Regalo: créditos que te dio el equipo de Whasalia.",
          "Plan mensual: los créditos de cada mes del plan.",
          "Créditos adicionales: los que usaste después de gastar los del mes.",
          "Uso: lo que gastaron las acciones automáticas.",
          "Vencimiento: créditos que vencieron sin usarse.",
          "Compra, Reversión y Ajuste: otros cambios de tu saldo.",
        ],
      },
      {
        heading: "Si se acaban los créditos",
        paragraphs: [
          "En el plan gratis, tus agentes de IA se pausan y los mensajes siguen llegando a la bandeja para tu equipo. Con el plan mensual, la IA sigue con créditos adicionales hasta tu «Límite de consumo extra al mes»; lo explica la guía de planes.",
          "Si los mismos canales (WhatsApp, Instagram o Facebook) se conectan en varias cuentas para recibir más créditos gratis, Whasalia puede retirar los créditos de esa cuenta y te lo avisa con «Créditos retirados». Puedes seguir usando la plataforma; con el plan mensual recibes tus créditos cada mes y no se retira nada.",
        ],
      },
    ],
  },
  "facturacion-y-comprobantes": {
    title: "Pagos, tarjeta, boletas y facturas",
    summary: "Cómo se cobra el plan mensual, dónde descargar tus boletas y facturas, cómo cambiar la tarjeta, qué pasa si falla un cobro y cómo cancelar o reanudar.",
    sections: [
      {
        heading: "Dónde está todo",
        paragraphs: [
          "Ve a Ajustes → Facturación. Es una pestaña solo para propietarios y administradores. Ahí está la tabla de cobros. Con «Tu plan y facturación» abres el detalle de tu plan: «Plan», «Estado», «Precio», «Créditos disponibles» (con «Ver consumo»), «Próxima facturación», «Créditos adicionales este mes», «Próximo cobro estimado» y «Tarjeta». En esa misma ventana están los botones de pago y tus «Datos de facturación».",
        ],
      },
      {
        heading: "Cómo se cobra",
        bullets: [
          "Se paga con tarjeta, en soles, a través de Culqi. Los precios incluyen IGV; el precio actual está en la página de Precios.",
          "Cada mes se hace un solo cargo: el plan del mes y los créditos adicionales que usaste el mes anterior.",
          "Ese día también recibes los créditos del nuevo mes, y los del mes anterior vencen.",
          "Si tu banco pide verificar el pago, se abre su ventana de verificación. Si la cierras o el banco no lo verifica, no se cobra nada.",
        ],
      },
      {
        heading: "Datos de facturación",
        paragraphs: [
          "Te los pedimos la primera vez que te suscribes, y los cambias en «Datos de facturación», dentro de «Tu plan y facturación»:",
        ],
        bullets: [
          "«Documento»: DNI, RUC, CE o PA (pasaporte), con su «Número».",
          "«Nombre o razón social».",
          "«Correo para comprobantes», «Dirección», «Ciudad» y «Teléfono».",
          "Pulsa «Guardar datos». Debajo ves a nombre de quién salen tus comprobantes.",
        ],
      },
      {
        heading: "Boletas y facturas",
        paragraphs: [
          "Por cada cobro se emite un comprobante electrónico de SUNAT: factura si tu documento es RUC, y boleta si es DNI, CE o pasaporte. En la tabla de cobros de Ajustes → Facturación aparece en la columna «Comprobante» («Boleta …» o «Factura …»): púlsalo para descargarlo. Mientras se emite, dice «En proceso».",
          "La tabla también muestra la fecha, el «Mes que paga», el detalle, el monto del «Plan», los «Adicionales» y el total. Todos los montos incluyen IGV.",
        ],
      },
      {
        heading: "Cambiar la tarjeta",
        steps: [
          "En Ajustes → Facturación, abre «Tu plan y facturación».",
          "Pulsa «Cambiar tarjeta» y escribe la nueva en la ventana segura de Culqi.",
        ],
      },
      {
        heading: "Si un cobro falla",
        paragraphs: [
          "Si tu tarjeta rechaza la renovación, el estado pasa a «Pago pendiente» y los administradores reciben una notificación. Lo intentamos de nuevo cada día. Para no perder el plan, abre «Tu plan y facturación» y pulsa «Pagar ahora» antes de la fecha del aviso; puedes usar otra tarjeta. Si no se logra cobrar, el plan termina y vuelves al plan gratis.",
        ],
      },
      {
        heading: "Cancelar o reanudar",
        bullets: [
          "Con «Cancelar plan», el plan sigue activo hasta el fin del mes pagado y el estado dice «Se cancela al fin del mes».",
          "Ese día se cobran solo los créditos adicionales que hayas usado y vuelves al plan gratis, con 1 cuenta por servicio.",
          "Si tenías más de una cuenta de un servicio, las adicionales tienen 30 días antes de desconectarse. Si vuelves a suscribirte, se reconectan.",
          "Si cambias de idea antes de esa fecha, pulsa «Reanudar suscripción».",
        ],
      },
      {
        heading: "Planes especiales",
        paragraphs: [
          "Si acordaste un plan especial con Whasalia, te enviamos un enlace propio para suscribirte. Solo el propietario o un administrador del negocio puede usarlo. Si ya tienes un plan, pasas al plan especial desde tu próxima renovación.",
        ],
      },
    ],
  },
  "integraciones-de-whasalia": {
    title: "Integraciones: qué puedes conectar y cómo activarlas",
    summary: "Las tiendas online, el ERP, el CRM, la agenda y las herramientas para desarrolladores que se conectan con Whasalia desde Ajustes → Integraciones.",
    sections: [
      {
        heading: "Dónde están",
        paragraphs: [
          "Las integraciones están en Ajustes → Integraciones. Solo los administradores las ven y las configuran. La página muestra las integraciones activas de tu negocio, cada una con su configuración.",
        ],
      },
      {
        heading: "Lo que puedes conectar",
        bullets: [
          "Tiendas online: WooCommerce, VTEX y PrestaShop.",
          "ERP: Odoo.",
          "CRM: Zoho CRM.",
          "Agenda: Google Calendar y Calendly.",
          "Desarrolladores: Claves de API y Webhooks.",
        ],
      },
      {
        heading: "Activar una integración",
        steps: [
          "En Ajustes → Integraciones, pulsa «Nueva integración».",
          "Pulsa «Activar» en las que vas a usar. Las que ya usas dicen «Conectada».",
          "Pulsa «Listo»: cada integración activa agrega su configuración en la página.",
        ],
        paragraphs: [
          "Desactivar una integración solo la oculta de la página: la conexión no se borra.",
        ],
      },
      {
        heading: "Conector MCP",
        paragraphs: [
          "El conector para Claude, ChatGPT, Cursor y otros asistentes de IA no está en Integraciones, sino en su propia pestaña, Ajustes → Conector MCP, porque cada persona del equipo conecta el suyo.",
        ],
      },
      {
        heading: "n8n, Make, Zapier y otros sistemas",
        paragraphs: [
          "No tienen una integración propia: se conectan con una clave de API y con webhooks, que encuentras en el grupo Desarrolladores.",
        ],
      },
    ],
  },
  "conectar-tu-tienda-o-erp": {
    title: "Conectar WooCommerce, VTEX, PrestaShop u Odoo",
    summary: "Trae a Whasalia los productos y pedidos de tu tienda online o de Odoo, para que tu IA venda con tu precio y stock reales, y envía allí los pedidos hechos por chat.",
    sections: [
      {
        heading: "Qué hace cada una",
        bullets: [
          "WooCommerce: trae productos, precios, stock y pedidos, y envía a tu tienda los pedidos hechos en Whasalia.",
          "VTEX: trae el catálogo con precio y stock, y los pedidos.",
          "PrestaShop: trae productos, stock y pedidos.",
          "Odoo: trae tus productos con precio y stock, y envía los pedidos de Whasalia como cotizaciones.",
        ],
        paragraphs: [
          "Los productos llegan a tu catálogo y los pedidos importados a Pedidos, unidos al contacto con el mismo teléfono (o con el mismo correo, si el pedido no trae teléfono). Si ese contacto no existe, se crea.",
        ],
      },
      {
        heading: "Conectar",
        steps: [
          "En Ajustes → Integraciones, pulsa «Nueva integración» y activa tu tienda u Odoo.",
          "En su tarjeta, pulsa «Conectar» y completa los datos. Si no sabes de dónde sacarlos, pulsa «¿Dónde saco estos datos?».",
          "Pulsa «Guardar y probar»: Whasalia prueba la conexión antes de guardarla. Si algo falla, te dice qué revisar.",
        ],
        paragraphs: [
          "Las claves se guardan cifradas y no se vuelven a mostrar. Para cambiar algo, pulsa «Cambiar datos»; si dejas una clave vacía, se mantiene la que estaba.",
        ],
      },
      {
        heading: "Los datos que pide cada una",
        bullets: [
          "WooCommerce: «Dirección de la tienda», «Consumer key» y «Consumer secret». Se crean en WordPress, en WooCommerce → Ajustes → Avanzado → API REST → Añadir clave, con permiso de Lectura, o de Lectura/Escritura si vas a enviar pedidos a la tienda.",
          "VTEX: «Nombre de la cuenta VTEX» (el de https://NOMBRE.myvtex.com), «AppKey» y «AppToken», y si quieres el entorno y la dirección de la tienda. La clave se genera en el admin de VTEX, en Configuración de la cuenta → Claves de aplicación, con un rol que pueda leer el catálogo y los pedidos (OMS).",
          "PrestaShop: «Dirección de la tienda» y «Clave de API». En PrestaShop, ve a Parámetros avanzados → Webservice, activa el webservice y agrega una clave con permiso de ver products, stock_availables, orders, customers y addresses. Necesita PrestaShop 1.7 o más reciente.",
          "Odoo: «Dirección de la tienda» (la de tu Odoo), «Base de datos», «Usuario (correo)» y «Clave de API». La clave se crea en tu perfil de Odoo → Seguridad de la cuenta → Nueva clave de API. En Odoo Online, la API externa solo está en el plan Personalizado de Odoo.",
        ],
      },
      {
        heading: "Sincronización automática y manual",
        bullets: [
          "Se sincroniza sola: los pedidos cada 15 minutos y los productos cada 6 horas. Odoo solo sincroniza productos.",
          "Con «Sincronizar productos» e «Importar pedidos» lo haces al momento; corre en segundo plano.",
          "En la tarjeta ves la fecha de la última sincronización y el resultado: los productos nuevos, los actualizados y los que ya no están en la tienda, que se desactivan.",
          "Los pedidos importados no le escriben al cliente: son un registro para tu equipo y tu IA. En el detalle del pedido, «Ver en la tienda» lo abre en tu tienda.",
          "Si los datos de acceso dejan de valer, la tarjeta dice «Revisa la conexión» y no se sincroniza sola hasta que los corrijas.",
        ],
      },
      {
        heading: "Enviar pedidos de Whasalia a WooCommerce",
        paragraphs: [
          "En la configuración de WooCommerce, elige en «Enviar a la tienda los pedidos hechos en Whasalia»:",
        ],
        bullets: [
          "«No, solo con el botón del pedido»: lo envías tú con «Enviar a WooCommerce», en el detalle del pedido.",
          "«Sí, al confirmarse o pagarse»: se envían solos cuando el pedido se confirma o se paga.",
          "«Sí, apenas se crean»: se envían solos al crearse.",
          "En los modos automáticos, Whasalia revisa cada 5 minutos y solo envía los pedidos creados desde que lo activaste.",
          "La clave de WooCommerce debe tener permiso de Lectura/Escritura. En tu tienda, el pedido descuenta stock y dispara lo que tengas allí, como tus correos o tu facturación.",
        ],
      },
      {
        heading: "Enviar pedidos a Odoo",
        paragraphs: [
          "En el detalle de un pedido, pulsa «Enviar a Odoo»: se crea una cotización en Odoo y el pedido muestra «Cotización creada en Odoo». VTEX y PrestaShop no reciben pedidos de Whasalia.",
        ],
      },
      {
        heading: "Pausar o desconectar",
        bullets: [
          "«Pausar sincronización» detiene las sincronizaciones sin borrar la conexión. «Reanudar sincronización» las vuelve a activar.",
          "«Desconectar» deja de sincronizar. Los productos y pedidos ya importados se quedan en Whasalia.",
        ],
      },
    ],
  },
  "zoho-crm": {
    title: "Sincronizar con Zoho CRM",
    summary: "Envía a Zoho CRM tus contactos, negocios y chats cerrados, y trae los cambios hechos en Zoho. Gratis en todos los planes.",
    sections: [
      {
        heading: "Qué se sincroniza",
        bullets: [
          "Cada contacto nuevo de Whasalia se crea en Zoho como Lead, sin duplicar: se busca por correo y teléfono.",
          "Tus negocios del embudo pasan a Deals de Zoho con la etapa que elijas.",
          "Al cerrar un chat, se puede agregar una nota en Zoho con el último mensaje o con el resumen de la IA.",
          "Si quieres, los Leads, Contactos y Deals que cambian en Zoho actualizan Whasalia.",
        ],
      },
      {
        heading: "Conectar",
        steps: [
          "En Ajustes → Integraciones, pulsa «Nueva integración» y activa Zoho CRM.",
          "Pulsa «Conectar con Zoho», inicia sesión con tu cuenta de Zoho y da el permiso.",
          "Revisa las opciones de abajo y pulsa «Guardar».",
        ],
        paragraphs: [
          "Tu cuenta de Zoho necesita tener Zoho CRM activado; la edición gratis de Zoho CRM sirve. Si Zoho dice que no tienes acceso a CRM, actívalo en crm.zoho.com o entra con la cuenta que tiene el CRM, y conecta de nuevo.",
        ],
      },
      {
        heading: "Dirección de la sincronización",
        bullets: [
          "«De Whasalia a Zoho»: contactos, etiquetas, negocios y chats cerrados van a Zoho.",
          "«De Zoho a Whasalia»: los Leads, Contactos y Deals que cambian en Zoho actualizan Whasalia.",
          "«En ambos sentidos»: los dos a la vez, sin repetir los cambios que se acaban de enviar.",
        ],
      },
      {
        heading: "Conversaciones",
        paragraphs: [
          "Elige qué se envía a Zoho de cada chat cerrado. Las conversaciones solo van de Whasalia a Zoho:",
        ],
        bullets: [
          "Nada, solo los datos del contacto.",
          "Una nota con el último mensaje y el enlace al chat en Whasalia.",
          "Una nota con el resumen hecho por la IA, que usa el crédito del resumen. Si el negocio no tiene créditos, se envía el último mensaje y la nota lo indica.",
        ],
      },
      {
        heading: "Campos del contacto y etapas",
        bullets: [
          "En «Campos del contacto» eliges qué campo de Whasalia llena cada campo del Lead en Zoho: nombre, teléfono, correo, empresa, el origen del cliente, el detalle del origen o tus campos personalizados. Si los campos de Zoho cambiaron, pulsa «Actualizar campos de Zoho».",
          "Zoho exige el apellido (Last_Name): si el contacto no tiene nombre, se usa su teléfono.",
          "En «Etapas de los negocios» eliges a qué etapa de Deals corresponde cada etapa de tu embudo. «Automática» usa la etapa con el mismo nombre.",
          "Si el contacto aún es Lead en Zoho, al enviar su negocio se convierte en Contacto, porque en Zoho los negocios pertenecen a contactos.",
        ],
      },
      {
        heading: "Estado y sincronización completa",
        bullets: [
          "En «Estado» ves la última sincronización, los cambios en cola, los que tuvieron error (con «Reintentar») y los últimos errores.",
          "«Sincronizar todo» envía todos tus contactos y negocios existentes, y trae los de Zoho si recibes cambios. Se hace por partes y continúa sola si se interrumpe.",
          "Zoho limita las llamadas diarias de cada cuenta. Si se alcanza el límite, la sincronización se pausa y sigue más tarde.",
        ],
      },
      {
        heading: "Desconectar",
        paragraphs: [
          "Con «Desconectar» se detiene la sincronización. Los datos ya enviados se quedan en Zoho y en Whasalia. Si Zoho deja de aceptar la conexión, por ejemplo porque se revocó el acceso, pulsa «Reconectar».",
        ],
      },
    ],
  },
  "conector-mcp": {
    title: "Usar Whasalia desde Claude, ChatGPT o Cursor (Conector MCP)",
    summary: "Conecta tu asistente de IA a Whasalia para consultar la bandeja, responder a clientes o configurar tu negocio desde el chat de la IA, con tus mismos permisos.",
    sections: [
      {
        heading: "Quién puede usarlo",
        bullets: [
          "Los propietarios y administradores siempre pueden.",
          "Un agente solo si un administrador le da el permiso «Conector MCP (Claude, ChatGPT…)» en Ajustes → Miembros → Permisos. Sin él, no ve la pestaña ni puede elegir el negocio al conectar.",
          "Si le quitas el permiso, las apps que ese agente conectó dejan de funcionar de inmediato.",
        ],
      },
      {
        heading: "Conectar tu app",
        steps: [
          "Ve a Ajustes → Conector MCP y pulsa «Copiar dirección».",
          "Agrégala en tu asistente de IA (abajo tienes los pasos de cada uno).",
          "Inicia sesión en Whasalia cuando te lo pida, elige el «Negocio» y pulsa «Permitir acceso».",
        ],
      },
      {
        heading: "Pasos en cada app",
        bullets: [
          "Claude (web o escritorio): Configuración → Conectores → Agregar conector personalizado. Pega la dirección, guarda y pulsa Conectar.",
          "ChatGPT: Configuración → Apps y conectores → Crear, con el modo desarrollador activo. Pega la dirección y elige OAuth como autenticación.",
          "Claude Code: ejecuta en la terminal el comando que aparece en «¿Cómo se conecta?» y luego /mcp para iniciar sesión.",
          "Cursor, n8n y otros: agrega un servidor MCP de tipo HTTP con la dirección. Si la app no admite inicio de sesión, un administrador crea una clave de API con el permiso «Conector MCP» y se envía como Authorization: Bearer. La clave actúa como la persona que la creó.",
        ],
      },
      {
        heading: "Qué puede hacer y qué no",
        bullets: [
          "Leer lo que tú ves: bandeja, contactos, catálogo, citas, pedidos y reportes.",
          "Crear y cambiar lo que tu rol permite: contactos, tareas y oportunidades; y si eres administrador, agentes de IA, preguntas frecuentes, reglas, automatizaciones y flujos.",
          "Responder mensajes a tus clientes. En el chat aparecen como «Enviado desde» y el nombre de la app, seguido de (MCP).",
          "No puede ver ni cambiar tu facturación, miembros ni canales, ni lanzar difusiones.",
          "Para un agente, el conector solo ofrece lo de las secciones que tiene abiertas, y no puede cambiar agentes de IA, automatizaciones ni flujos.",
        ],
      },
      {
        heading: "Créditos",
        paragraphs: [
          "Leer y configurar es gratis. Cada mensaje que responda desde el conector descuenta 1 crédito, y lo que ya consume créditos en Whasalia, como la IA, los seguimientos o los recordatorios, los sigue consumiendo.",
        ],
      },
      {
        heading: "Ver y deshacer los cambios",
        paragraphs: [
          "En Ajustes → Conector MCP, «Cambios hechos por el conector» lista lo que hicieron las apps conectadas. Pulsa «Deshacer» para revertir un cambio; si ya se borró o se cambió desde el panel, verás «Ya no existe: se borró o cambió desde el panel.». Los mensajes enviados no se pueden deshacer.",
          "Un administrador ve y deshace los cambios de todo el equipo; un agente, solo los suyos.",
        ],
      },
      {
        heading: "Apps conectadas",
        paragraphs: [
          "En «Apps conectadas» ves cada app, quién la conectó y cuándo se usó por última vez. Con «Desconectar», la app pierde el acceso al instante; para volver a usarla hay que conectarla de nuevo. Un administrador ve y puede desconectar las apps de todo el equipo; un agente, solo las suyas.",
        ],
      },
    ],
  },
}
