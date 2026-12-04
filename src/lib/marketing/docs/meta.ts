import type { GlossaryMeta, HelpMeta } from './types'

// Slugs, categories and links of the glossary and help center. Kept apart
// from the texts (text-es.ts, text-en.ts) because the router imports it.

export const GLOSSARY_BASE = '/glosario'
export const HELP_BASE = '/ayuda'

export const GLOSSARY_META: GlossaryMeta[] = [
  // Channels
  { slug: 'whatsapp-business-api', category: 'channels', related: ['cloud-api', 'coexistencia', 'registro-integrado', 'plantilla-de-whatsapp'], help: 'conectar-whatsapp' },
  { slug: 'cloud-api', category: 'channels', related: ['whatsapp-business-api', 'numero-solo-api', 'registro-integrado'], help: 'conectar-whatsapp' },
  { slug: 'coexistencia', category: 'channels', related: ['registro-integrado', 'numero-solo-api', 'whatsapp-business-api'], help: 'conectar-whatsapp' },
  { slug: 'registro-integrado', category: 'channels', related: ['coexistencia', 'numero-solo-api', 'cloud-api'], help: 'conectar-whatsapp' },
  { slug: 'numero-solo-api', category: 'channels', related: ['coexistencia', 'cloud-api', 'registro-integrado'], help: 'conectar-whatsapp' },
  { slug: 'ventana-de-24-horas', category: 'channels', related: ['plantilla-de-whatsapp', 'seguimiento-automatico', 'tarifas-de-meta', 'instagram-direct', 'messenger'], help: 'difusiones-con-plantillas' },
  { slug: 'chat-web', category: 'channels', related: ['bandeja-compartida', 'agente-de-ia', 'contacto'], help: 'instalar-chat-web' },
  { slug: 'instagram-y-messenger', category: 'channels', related: ['instagram-direct', 'messenger', 'respuesta-automatica-a-comentarios', 'bandeja-compartida'], help: 'conectar-instagram' },
  { slug: 'instagram-direct', category: 'channels', related: ['instagram-y-messenger', 'messenger', 'respuesta-automatica-a-comentarios', 'ventana-de-24-horas'], help: 'conectar-instagram' },
  { slug: 'messenger', category: 'channels', related: ['instagram-direct', 'instagram-y-messenger', 'respuesta-automatica-a-comentarios', 'ventana-de-24-horas'], help: 'conectar-messenger' },
  { slug: 'bot-de-telegram', category: 'channels', related: ['telegram-business', 'bandeja-compartida', 'agente-de-ia'], help: 'conectar-telegram' },
  { slug: 'telegram-business', category: 'channels', related: ['bot-de-telegram', 'plan-mensual', 'bandeja-compartida'], help: 'conectar-telegram' },
  { slug: 'menu-de-bienvenida', category: 'channels', related: ['agente-de-ia', 'grupo-de-atencion', 'asignacion'] },
  // Inbox
  { slug: 'bandeja-compartida', category: 'inbox', related: ['conversacion', 'asignacion', 'nota-interna', 'deteccion-de-colisiones'], help: 'atender-en-la-bandeja' },
  { slug: 'conversacion', category: 'inbox', related: ['bandeja-compartida', 'motivo-de-cierre', 'posponer'], help: 'atender-en-la-bandeja' },
  { slug: 'asignacion', category: 'inbox', related: ['asignacion-automatica', 'transferencia', 'alcance-de-bandeja'], help: 'atender-en-la-bandeja' },
  { slug: 'transferencia', category: 'inbox', related: ['asignacion', 'grupo-de-atencion', 'nota-interna'], help: 'atender-en-la-bandeja' },
  { slug: 'nota-interna', category: 'inbox', related: ['mencion', 'deteccion-de-colisiones', 'transferencia'], help: 'atender-en-la-bandeja' },
  { slug: 'mencion', category: 'inbox', related: ['nota-interna', 'bandeja-compartida'], help: 'atender-en-la-bandeja' },
  { slug: 'deteccion-de-colisiones', category: 'inbox', related: ['asignacion', 'disponibilidad', 'nota-interna', 'roles'], help: 'trabajar-en-equipo-sin-chocar' },
  { slug: 'posponer', category: 'inbox', related: ['conversacion', 'cierre-automatico', 'acciones-masivas'], help: 'atender-en-la-bandeja' },
  { slug: 'motivo-de-cierre', category: 'inbox', related: ['conversacion', 'cierre-automatico', 'encuesta-de-satisfaccion', 'reportes'], help: 'atender-en-la-bandeja' },
  { slug: 'cierre-automatico', category: 'inbox', related: ['motivo-de-cierre', 'posponer', 'conversacion'], help: 'cierre-automatico-encuesta-y-firma' },
  { slug: 'acciones-masivas', category: 'inbox', related: ['asignacion', 'etiqueta', 'transferencia'], help: 'atender-en-la-bandeja' },
  { slug: 'firma-del-agente', category: 'inbox', related: ['bandeja-compartida', 'encuesta-de-satisfaccion'], help: 'cierre-automatico-encuesta-y-firma' },
  { slug: 'encuesta-de-satisfaccion', category: 'inbox', related: ['motivo-de-cierre', 'reportes', 'ventana-de-24-horas'], help: 'cierre-automatico-encuesta-y-firma' },
  { slug: 'respuestas-rapidas', category: 'inbox', related: ['bandeja-compartida', 'plantilla-de-whatsapp'], help: 'atender-en-la-bandeja' },
  // Team
  { slug: 'roles', category: 'team', related: ['secciones-visibles', 'alcance-de-bandeja', 'permiso-datos-de-contacto'], help: 'invitar-equipo-y-permisos' },
  { slug: 'grupo-de-atencion', category: 'team', related: ['asignacion-automatica', 'transferencia', 'alcance-de-bandeja'], help: 'grupos-de-atencion-y-asignacion-automatica' },
  { slug: 'asignacion-automatica', category: 'team', related: ['grupo-de-atencion', 'disponibilidad', 'paso-a-humano'], help: 'grupos-de-atencion-y-asignacion-automatica' },
  { slug: 'alcance-de-bandeja', category: 'team', related: ['roles', 'grupo-de-atencion', 'secciones-visibles'], help: 'invitar-equipo-y-permisos' },
  { slug: 'secciones-visibles', category: 'team', related: ['roles', 'alcance-de-bandeja'], help: 'invitar-equipo-y-permisos' },
  { slug: 'disponibilidad', category: 'team', related: ['asignacion-automatica', 'deteccion-de-colisiones'], help: 'grupos-de-atencion-y-asignacion-automatica' },
  { slug: 'permiso-datos-de-contacto', category: 'team', related: ['roles', 'contacto', 'marian'], help: 'invitar-equipo-y-permisos' },
  // AI
  { slug: 'agente-de-ia', category: 'ai', related: ['paso-a-humano', 'entrenamiento-del-agente', 'credito', 'marian'], help: 'configurar-agente-de-ia' },
  { slug: 'marian', category: 'ai', related: ['agente-de-ia', 'conector-mcp', 'credito'], help: 'usar-marian' },
  { slug: 'paso-a-humano', category: 'ai', related: ['agente-de-ia', 'asignacion-automatica', 'bandeja-compartida'], help: 'configurar-agente-de-ia' },
  { slug: 'entrenamiento-del-agente', category: 'ai', related: ['agente-de-ia', 'preguntas-frecuentes', 'catalogo'], help: 'configurar-agente-de-ia' },
  { slug: 'preguntas-frecuentes', category: 'ai', related: ['agente-de-ia', 'entrenamiento-del-agente'], help: 'configurar-agente-de-ia' },
  // Billing
  { slug: 'credito', category: 'billing', related: ['plan-mensual', 'creditos-adicionales', 'plan-gratis'], help: 'planes-creditos-y-facturacion' },
  { slug: 'creditos-adicionales', category: 'billing', related: ['credito', 'limite-de-consumo-extra', 'plan-mensual'], help: 'planes-creditos-y-facturacion' },
  { slug: 'limite-de-consumo-extra', category: 'billing', related: ['creditos-adicionales', 'credito'], help: 'planes-creditos-y-facturacion' },
  { slug: 'plan-gratis', category: 'billing', related: ['plan-mensual', 'credito', 'respaldo'], help: 'planes-creditos-y-facturacion' },
  { slug: 'plan-mensual', category: 'billing', related: ['plan-gratis', 'credito', 'culqi'], help: 'planes-creditos-y-facturacion' },
  { slug: 'culqi', category: 'billing', related: ['plan-mensual', 'creditos-adicionales'], help: 'planes-creditos-y-facturacion' },
  { slug: 'tarifas-de-meta', category: 'billing', related: ['plantilla-de-whatsapp', 'ventana-de-24-horas', 'difusion'], help: 'difusiones-con-plantillas' },
  // CRM
  { slug: 'crm', category: 'crm', related: ['contacto', 'embudo-de-ventas', 'tarea'], help: 'embudos-negocios-y-tareas' },
  { slug: 'contacto', category: 'crm', related: ['etiqueta', 'campo-personalizado', 'fusion-de-contactos', 'origen-del-cliente'] },
  { slug: 'etiqueta', category: 'crm', related: ['contacto', 'acciones-masivas', 'difusion'], help: 'atender-en-la-bandeja' },
  { slug: 'campo-personalizado', category: 'crm', related: ['contacto', 'difusion', 'etiqueta'] },
  { slug: 'embudo-de-ventas', category: 'crm', related: ['negocio', 'etapa', 'tarea'], help: 'embudos-negocios-y-tareas' },
  { slug: 'negocio', category: 'crm', related: ['embudo-de-ventas', 'etapa', 'contacto'], help: 'embudos-negocios-y-tareas' },
  { slug: 'etapa', category: 'crm', related: ['embudo-de-ventas', 'negocio'], help: 'embudos-negocios-y-tareas' },
  { slug: 'tarea', category: 'crm', related: ['negocio', 'contacto', 'crm'], help: 'embudos-negocios-y-tareas' },
  { slug: 'origen-del-cliente', category: 'crm', related: ['enlace-de-campana', 'codigo-qr', 'reportes'], help: 'reportes-y-metricas' },
  { slug: 'enlace-de-campana', category: 'crm', related: ['origen-del-cliente', 'codigo-qr'], help: 'reportes-y-metricas' },
  { slug: 'codigo-qr', category: 'crm', related: ['enlace-de-campana', 'origen-del-cliente'], help: 'reportes-y-metricas' },
  { slug: 'fusion-de-contactos', category: 'crm', related: ['contacto', 'instagram-y-messenger', 'importar-contactos'], help: 'contactos-importar-editar-y-unir' },
  // Sales
  { slug: 'catalogo', category: 'sales', related: ['tienda-online', 'pedido', 'agente-de-ia'], help: 'catalogo-pedidos-y-reservas' },
  { slug: 'tienda-online', category: 'sales', related: ['catalogo', 'pedido'], help: 'catalogo-pedidos-y-reservas' },
  { slug: 'pedido', category: 'sales', related: ['catalogo', 'tienda-online'], help: 'catalogo-pedidos-y-reservas' },
  { slug: 'reserva', category: 'sales', related: ['recordatorio-de-cita', 'google-calendar', 'calendly'], help: 'catalogo-pedidos-y-reservas' },
  { slug: 'recordatorio-de-cita', category: 'sales', related: ['reserva', 'credito', 'plantilla-de-whatsapp'], help: 'catalogo-pedidos-y-reservas' },
  { slug: 'google-calendar', category: 'sales', related: ['reserva', 'calendly'], help: 'catalogo-pedidos-y-reservas' },
  { slug: 'calendly', category: 'sales', related: ['reserva', 'google-calendar'], help: 'catalogo-pedidos-y-reservas' },
  { slug: 'modulos-del-negocio', category: 'start', related: ['reserva', 'catalogo', 'pedido'], help: 'crear-cuenta-y-primeros-pasos' },
  // Marketing
  { slug: 'plantilla-de-whatsapp', category: 'marketing', related: ['ventana-de-24-horas', 'difusion', 'tarifas-de-meta'], help: 'difusiones-con-plantillas' },
  { slug: 'difusion', category: 'marketing', related: ['plantilla-de-whatsapp', 'etiqueta', 'tarifas-de-meta'], help: 'difusiones-con-plantillas' },
  { slug: 'seguimiento-automatico', category: 'marketing', related: ['automatizacion', 'ventana-de-24-horas', 'credito'], help: 'automatizaciones-flujos-y-seguimientos' },
  { slug: 'automatizacion', category: 'marketing', related: ['flujo', 'seguimiento-automatico', 'credito'], help: 'automatizaciones-flujos-y-seguimientos' },
  { slug: 'flujo', category: 'marketing', related: ['automatizacion', 'credito'], help: 'automatizaciones-flujos-y-seguimientos' },
  { slug: 'respuesta-automatica-a-comentarios', category: 'marketing', related: ['instagram-direct', 'messenger', 'credito'], help: 'automatizaciones-flujos-y-seguimientos' },
  // Reports
  { slug: 'reportes', category: 'reports', related: ['tiempo-de-primera-respuesta', 'sla', 'encuesta-de-satisfaccion', 'motivo-de-cierre'], help: 'reportes-y-metricas' },
  { slug: 'tiempo-de-primera-respuesta', category: 'reports', related: ['sla', 'reportes'], help: 'reportes-y-metricas' },
  { slug: 'sla', category: 'reports', related: ['tiempo-de-primera-respuesta', 'reportes'], help: 'reportes-y-metricas' },
  { slug: 'respaldo', category: 'reports', related: ['plan-mensual', 'reportes'], help: 'planes-creditos-y-facturacion' },
  // Developers
  { slug: 'api-rest', category: 'developers', related: ['webhook', 'conector-mcp'], help: 'api-webhooks-y-conector-mcp' },
  { slug: 'webhook', category: 'developers', related: ['api-rest', 'automatizacion'], help: 'api-webhooks-y-conector-mcp' },
  { slug: 'conector-mcp', category: 'developers', related: ['api-rest', 'marian', 'roles'], help: 'api-webhooks-y-conector-mcp' },
  // Inbox and CRM, continued
  { slug: 'importar-contactos', category: 'crm', related: ['contacto', 'fusion-de-contactos', 'respaldo'], help: 'contactos-importar-editar-y-unir' },
  { slug: 'motivo-de-perdida', category: 'crm', related: ['negocio', 'embudo-de-ventas', 'motivo-de-cierre'], help: 'embudos-negocios-y-tareas' },
  { slug: 'valor-ponderado', category: 'crm', related: ['embudo-de-ventas', 'negocio', 'etapa'], help: 'embudos-negocios-y-tareas' },
  { slug: 'prioridad-de-conversacion', category: 'inbox', related: ['conversacion', 'bandeja-compartida', 'atencion-requerida'], help: 'atender-en-la-bandeja' },
  { slug: 'atencion-requerida', category: 'inbox', related: ['paso-a-humano', 'bandeja-compartida', 'asignacion-automatica'], help: 'atender-en-la-bandeja' },
  { slug: 'agenda-automatica', category: 'sales', related: ['reserva', 'ventana-de-24-horas', 'credito'], help: 'atender-en-la-bandeja' },
  { slug: 'llamadas-de-whatsapp', category: 'channels', related: ['numero-solo-api', 'coexistencia', 'bandeja-compartida'], help: 'llamadas-de-whatsapp' },
]

export const HELP_META: HelpMeta[] = [
  { slug: 'crear-cuenta-y-primeros-pasos', category: 'start', terms: ['plan-gratis', 'modulos-del-negocio', 'agente-de-ia', 'credito'], related: ['conectar-whatsapp', 'configurar-agente-de-ia', 'invitar-equipo-y-permisos'] },
  { slug: 'conectar-whatsapp', category: 'channels', terms: ['whatsapp-business-api', 'cloud-api', 'coexistencia', 'registro-integrado', 'numero-solo-api', 'plantilla-de-whatsapp', 'ventana-de-24-horas', 'tarifas-de-meta', 'origen-del-cliente', 'agente-de-ia', 'menu-de-bienvenida', 'plan-gratis', 'plan-mensual'], related: ['conectar-instagram', 'conectar-messenger', 'conectar-telegram', 'difusiones-con-plantillas', 'configurar-agente-de-ia'] },
  { slug: 'conectar-instagram', category: 'channels', terms: ['instagram-direct', 'instagram-y-messenger', 'respuesta-automatica-a-comentarios', 'ventana-de-24-horas', 'origen-del-cliente', 'agente-de-ia', 'menu-de-bienvenida', 'plan-gratis', 'plan-mensual'], related: ['conectar-messenger', 'conectar-whatsapp', 'conectar-telegram', 'automatizaciones-flujos-y-seguimientos'] },
  { slug: 'conectar-messenger', category: 'channels', terms: ['messenger', 'instagram-y-messenger', 'respuesta-automatica-a-comentarios', 'ventana-de-24-horas', 'origen-del-cliente', 'agente-de-ia', 'menu-de-bienvenida', 'plan-gratis', 'plan-mensual'], related: ['conectar-instagram', 'conectar-whatsapp', 'conectar-telegram', 'automatizaciones-flujos-y-seguimientos'] },
  { slug: 'conectar-telegram', category: 'channels', terms: ['bot-de-telegram', 'telegram-business', 'bandeja-compartida', 'agente-de-ia', 'menu-de-bienvenida', 'plan-gratis', 'plan-mensual'], related: ['conectar-whatsapp', 'conectar-instagram', 'conectar-messenger', 'instalar-chat-web', 'configurar-agente-de-ia'] },
  { slug: 'instalar-chat-web', category: 'channels', terms: ['chat-web', 'agente-de-ia', 'menu-de-bienvenida', 'bandeja-compartida'], related: ['conectar-whatsapp', 'conectar-instagram', 'conectar-messenger', 'conectar-telegram', 'configurar-agente-de-ia'] },
  { slug: 'invitar-equipo-y-permisos', category: 'team', terms: ['roles', 'secciones-visibles', 'alcance-de-bandeja', 'permiso-datos-de-contacto', 'conector-mcp', 'marian'], related: ['grupos-de-atencion-y-asignacion-automatica', 'atender-en-la-bandeja', 'trabajar-en-equipo-sin-chocar'] },
  { slug: 'grupos-de-atencion-y-asignacion-automatica', category: 'team', terms: ['grupo-de-atencion', 'asignacion-automatica', 'disponibilidad', 'transferencia', 'paso-a-humano', 'alcance-de-bandeja'], related: ['invitar-equipo-y-permisos', 'atender-en-la-bandeja', 'cierre-automatico-encuesta-y-firma'] },
  { slug: 'atender-en-la-bandeja', category: 'inbox', terms: ['bandeja-compartida', 'conversacion', 'atencion-requerida', 'prioridad-de-conversacion', 'asignacion', 'transferencia', 'nota-interna', 'mencion', 'motivo-de-cierre', 'posponer', 'acciones-masivas', 'etiqueta', 'respuestas-rapidas', 'agenda-automatica', 'ventana-de-24-horas', 'plantilla-de-whatsapp'], related: ['el-panel-del-contacto-en-el-chat', 'notificaciones', 'trabajar-en-equipo-sin-chocar', 'cierre-automatico-encuesta-y-firma', 'grupos-de-atencion-y-asignacion-automatica'] },
  { slug: 'trabajar-en-equipo-sin-chocar', category: 'inbox', terms: ['deteccion-de-colisiones', 'asignacion', 'nota-interna', 'disponibilidad', 'roles'], related: ['atender-en-la-bandeja', 'invitar-equipo-y-permisos'] },
  { slug: 'cierre-automatico-encuesta-y-firma', category: 'inbox', terms: ['cierre-automatico', 'motivo-de-cierre', 'posponer', 'encuesta-de-satisfaccion', 'firma-del-agente', 'ventana-de-24-horas', 'reportes'], related: ['atender-en-la-bandeja', 'reportes-y-metricas', 'grupos-de-atencion-y-asignacion-automatica'] },
  { slug: 'configurar-agente-de-ia', category: 'ai', terms: ['agente-de-ia', 'entrenamiento-del-agente', 'preguntas-frecuentes', 'paso-a-humano', 'credito', 'catalogo'], related: ['usar-marian', 'conectar-whatsapp', 'planes-creditos-y-facturacion'] },
  { slug: 'usar-marian', category: 'ai', terms: ['marian', 'agente-de-ia', 'credito', 'plan-mensual', 'permiso-datos-de-contacto', 'conector-mcp'], related: ['configurar-agente-de-ia', 'api-webhooks-y-conector-mcp', 'planes-creditos-y-facturacion'] },
  { slug: 'embudos-negocios-y-tareas', category: 'crm', terms: ['crm', 'embudo-de-ventas', 'negocio', 'etapa', 'motivo-de-perdida', 'valor-ponderado', 'tarea', 'contacto', 'agente-de-ia'], related: ['contactos-importar-editar-y-unir', 'el-panel-del-contacto-en-el-chat', 'atender-en-la-bandeja', 'catalogo-pedidos-y-reservas', 'reportes-y-metricas'] },
  { slug: 'catalogo-pedidos-y-reservas', category: 'sales', terms: ['modulos-del-negocio', 'catalogo', 'tienda-online', 'pedido', 'reserva', 'recordatorio-de-cita', 'google-calendar', 'calendly', 'credito'], related: ['configurar-agente-de-ia', 'automatizaciones-flujos-y-seguimientos', 'embudos-negocios-y-tareas'] },
  { slug: 'difusiones-con-plantillas', category: 'marketing', terms: ['difusion', 'plantilla-de-whatsapp', 'ventana-de-24-horas', 'tarifas-de-meta', 'etiqueta', 'campo-personalizado', 'origen-del-cliente'], related: ['automatizaciones-flujos-y-seguimientos', 'conectar-whatsapp', 'reportes-y-metricas'] },
  { slug: 'automatizaciones-flujos-y-seguimientos', category: 'marketing', terms: ['automatizacion', 'flujo', 'seguimiento-automatico', 'respuesta-automatica-a-comentarios', 'ventana-de-24-horas', 'plantilla-de-whatsapp', 'credito', 'webhook'], related: ['difusiones-con-plantillas', 'configurar-agente-de-ia', 'planes-creditos-y-facturacion'] },
  { slug: 'reportes-y-metricas', category: 'reports', terms: ['reportes', 'tiempo-de-primera-respuesta', 'sla', 'motivo-de-cierre', 'encuesta-de-satisfaccion', 'origen-del-cliente', 'enlace-de-campana', 'codigo-qr', 'tarifas-de-meta', 'respaldo'], related: ['cierre-automatico-encuesta-y-firma', 'planes-creditos-y-facturacion', 'atender-en-la-bandeja'] },
  { slug: 'planes-creditos-y-facturacion', category: 'billing', terms: ['plan-gratis', 'plan-mensual', 'credito', 'creditos-adicionales', 'limite-de-consumo-extra', 'culqi', 'tarifas-de-meta', 'respaldo', 'marian'], related: ['crear-cuenta-y-primeros-pasos', 'reportes-y-metricas', 'configurar-agente-de-ia'] },
  { slug: 'api-webhooks-y-conector-mcp', category: 'developers', terms: ['api-rest', 'webhook', 'conector-mcp', 'roles', 'credito', 'marian'], related: ['usar-marian', 'automatizaciones-flujos-y-seguimientos', 'invitar-equipo-y-permisos'] },
  // Inbox and CRM, continued
  { slug: 'contactos-importar-editar-y-unir', category: 'crm', terms: ['contacto', 'importar-contactos', 'fusion-de-contactos', 'etiqueta', 'campo-personalizado', 'negocio', 'respaldo'], related: ['el-panel-del-contacto-en-el-chat', 'embudos-negocios-y-tareas', 'atender-en-la-bandeja'] },
  { slug: 'el-panel-del-contacto-en-el-chat', category: 'inbox', terms: ['contacto', 'etiqueta', 'campo-personalizado', 'origen-del-cliente', 'negocio', 'tarea', 'reserva', 'pedido', 'nota-interna'], related: ['atender-en-la-bandeja', 'contactos-importar-editar-y-unir', 'embudos-negocios-y-tareas', 'catalogo-pedidos-y-reservas'] },
  { slug: 'llamadas-de-whatsapp', category: 'channels', terms: ['llamadas-de-whatsapp', 'numero-solo-api', 'coexistencia', 'bandeja-compartida', 'reportes'], related: ['conectar-whatsapp', 'atender-en-la-bandeja', 'reportes-y-metricas'] },
  { slug: 'notificaciones', category: 'inbox', terms: ['mencion', 'asignacion', 'transferencia', 'paso-a-humano', 'atencion-requerida', 'deteccion-de-colisiones', 'tarea', 'pedido'], related: ['atender-en-la-bandeja', 'trabajar-en-equipo-sin-chocar', 'embudos-negocios-y-tareas'] },
]

/** Public paths of every docs page, for the router and the sitemap. */
export const DOCS_PATHS: string[] = [
  GLOSSARY_BASE,
  ...GLOSSARY_META.map((g) => `${GLOSSARY_BASE}/${g.slug}`),
  HELP_BASE,
  ...HELP_META.map((a) => `${HELP_BASE}/${a.slug}`),
]
