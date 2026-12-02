// Countries of the web (../src/lib/workspace/countries.ts); Peru first.

export const COUNTRIES = [
  { code: 'PE', name: 'Perú', currency: 'PEN', timezone: 'America/Lima' },
  { code: 'MX', name: 'México', currency: 'MXN', timezone: 'America/Mexico_City' },
  { code: 'CO', name: 'Colombia', currency: 'COP', timezone: 'America/Bogota' },
  { code: 'AR', name: 'Argentina', currency: 'ARS', timezone: 'America/Argentina/Buenos_Aires' },
  { code: 'CL', name: 'Chile', currency: 'CLP', timezone: 'America/Santiago' },
  { code: 'EC', name: 'Ecuador', currency: 'USD', timezone: 'America/Guayaquil' },
  { code: 'GT', name: 'Guatemala', currency: 'GTQ', timezone: 'America/Guatemala' },
  { code: 'CR', name: 'Costa Rica', currency: 'CRC', timezone: 'America/Costa_Rica' },
  { code: 'PA', name: 'Panamá', currency: 'USD', timezone: 'America/Panama' },
  { code: 'DO', name: 'República Dominicana', currency: 'DOP', timezone: 'America/Santo_Domingo' },
  { code: 'UY', name: 'Uruguay', currency: 'UYU', timezone: 'America/Montevideo' },
  { code: 'BO', name: 'Bolivia', currency: 'BOB', timezone: 'America/La_Paz' },
  { code: 'PY', name: 'Paraguay', currency: 'PYG', timezone: 'America/Asuncion' },
  { code: 'VE', name: 'Venezuela', currency: 'USD', timezone: 'America/Caracas' },
  { code: 'SV', name: 'El Salvador', currency: 'USD', timezone: 'America/El_Salvador' },
  { code: 'HN', name: 'Honduras', currency: 'HNL', timezone: 'America/Tegucigalpa' },
  { code: 'NI', name: 'Nicaragua', currency: 'NIO', timezone: 'America/Managua' },
  { code: 'ES', name: 'España', currency: 'EUR', timezone: 'Europe/Madrid' },
  { code: 'US', name: 'Estados Unidos', currency: 'USD', timezone: 'America/New_York' },
  { code: 'CA', name: 'Canadá', currency: 'CAD', timezone: 'America/Toronto' },
  { code: 'BR', name: 'Brasil', currency: 'BRL', timezone: 'America/Sao_Paulo' },
  { code: 'IN', name: 'India', currency: 'INR', timezone: 'Asia/Kolkata' },
] as const;

export const CURRENCIES = [
  'PEN',
  'USD',
  'MXN',
  'COP',
  'ARS',
  'CLP',
  'EUR',
  'GTQ',
  'CRC',
  'DOP',
  'UYU',
  'BOB',
  'PYG',
  'HNL',
  'NIO',
  'BRL',
  'CAD',
  'INR',
];

/** Time zones to offer: the device list when available, else the countries' zones. */
export function timeZones(): string[] {
  try {
    const list = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.('timeZone');
    if (list?.length) return list;
  } catch {
    // older engines
  }
  return [...new Set(COUNTRIES.map((c) => c.timezone as string))];
}
