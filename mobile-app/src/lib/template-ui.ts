// Spanish labels and shared UI helpers of the WhatsApp templates screens
// (texts from ../src/i18n/messages/es/templates.json).
import { Alert } from 'react-native';

import type { SaveTemplateResult } from './settings-queries';
import type { TemplateStatus } from './template-model';

export const STATUS_LABELS: Record<TemplateStatus, string> = {
  Draft: 'Borrador',
  Pending: 'En revisión',
  Approved: 'Aprobada',
  Rejected: 'Rechazada',
};
export const CATEGORY_LABELS = { Marketing: 'Marketing', Utility: 'Utilidad', Authentication: 'Autenticación' };
export const SUBMIT_ERRORS: Record<string, string> = {
  whatsapp_not_connected: 'Tu número de WhatsApp no está conectado. Conéctalo en Canales y vuelve a intentarlo.',
  waba_missing:
    'Falta el ID de la cuenta de WhatsApp Business (WABA) en el canal. Vuelve a conectar el número desde Canales.',
  app_id_missing:
    'Para plantillas con imagen, video o documento la plataforma necesita el App ID de Meta. Avisa al administrador.',
  media_not_found: 'No encontramos el archivo del encabezado. Súbelo de nuevo.',
  media_upload_failed: 'Meta no pudo recibir el archivo del encabezado. Prueba con otro archivo.',
};

export function statusColor(s: TemplateStatus, c: { primary: string; danger: string; textMuted: string }) {
  return s === 'Approved' ? c.primary : s === 'Rejected' ? c.danger : s === 'Pending' ? '#f59e0b' : c.textMuted;
}

/** Shows Meta's answer to a submission (same texts as the web). */
export function reportSubmit(r: SaveTemplateResult) {
  if (r.submitted)
    Alert.alert(
      'En revisión',
      'Meta suele responder en minutos, hasta 24 h. Verás el resultado en la lista de plantillas.',
    );
  else
    Alert.alert(
      'Meta no aceptó la plantilla',
      `La guardamos como borrador. ${r.error ? (SUBMIT_ERRORS[r.error] ?? r.error) : ''}`.trim(),
    );
}

export const ISSUE_TEXT: Record<string, string> = {
  name_format: 'El nombre en Meta solo puede tener minúsculas, números y guion bajo.',
  name_taken: 'Ya existe una plantilla con ese nombre e idioma. Usa otro nombre.',
  language_required: 'Elige el idioma de la plantilla.',
  body_required: 'Escribe el mensaje.',
  body_too_long: 'El mensaje supera los 1024 caracteres.',
  variable_at_edge: 'El mensaje no puede empezar ni terminar con una variable. Agrega texto antes o después.',
  too_many_variables: 'Hay demasiadas variables para el largo del texto. Agrega más palabras o quita variables.',
  variable_undefined: 'Falta definir la variable «{detail}».',
  example_required: 'Escribe un ejemplo para «{detail}».',
  header_required: 'Escribe el texto del encabezado o elige «Ninguno».',
  header_too_long: 'El encabezado supera los 60 caracteres.',
  header_one_variable: 'El encabezado solo puede tener una variable.',
  media_required: 'Sube el archivo de ejemplo del encabezado.',
  footer_too_long: 'El pie supera los 60 caracteres.',
  footer_no_variables: 'El pie no puede tener variables.',
  too_many_buttons: 'Máximo 10 botones.',
  too_many_url_buttons: 'Máximo 2 botones de enlace.',
  too_many_phone_buttons: 'Máximo 1 botón de llamada.',
  button_text: 'Cada botón necesita un texto de hasta 25 caracteres.',
  button_url: 'El enlace debe empezar con https:// (o http://) y no tener espacios.',
  button_url_example: 'Escribe un ejemplo del dato variable del enlace.',
  button_phone: 'Escribe un número de teléfono válido con código de país (ej.: +51 999 999 999).',
};

export const SOURCE_LABELS = {
  'contact.name': 'Nombre del contacto',
  'contact.phone': 'Teléfono',
  'contact.email': 'Email',
  'contact.company': 'Empresa',
  'workspace.name': 'Nombre del negocio',
  manual: 'Lo eliges al enviar',
} as const;

export const HEADER_LABELS = { none: 'Ninguno', text: 'Texto', image: 'Imagen', video: 'Video', document: 'Documento' };
export const BUTTON_LABELS = { quick_reply: 'Respuesta rápida', url: 'Abrir enlace', phone: 'Llamar' };
export const CATEGORY_HELP = {
  Marketing: 'Promociones y novedades.',
  Utility: 'Confirmaciones, recordatorios y pedidos.',
  Authentication: 'Códigos de verificación.',
};

/** Header sample files Meta accepts. */
export const MEDIA_SPEC = {
  image: { types: ['image/jpeg', 'image/png'], maxMb: 5, hint: 'JPG o PNG, hasta 5 MB.', upload: 'Subir imagen' },
  video: { types: ['video/mp4'], maxMb: 16, hint: 'MP4, hasta 16 MB.', upload: 'Subir video' },
  document: { types: ['application/pdf'], maxMb: 100, hint: 'PDF, hasta 100 MB.', upload: 'Subir PDF' },
} as const;
