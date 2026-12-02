// Business types of the web (../src/lib/industries/presets.ts), Spanish names and labels only.

export const LABEL_KEYS = [
  'staff',
  'staffPlural',
  'service',
  'servicePlural',
  'booking',
  'bookingPlural',
  'customer',
  'customerPlural',
] as const;
export type LabelKey = (typeof LABEL_KEYS)[number];

export const LABEL_NAMES: Record<LabelKey, string> = {
  staff: 'Equipo (singular)',
  staffPlural: 'Equipo (plural)',
  service: 'Servicio (singular)',
  servicePlural: 'Servicio (plural)',
  booking: 'Reserva (singular)',
  bookingPlural: 'Reserva (plural)',
  customer: 'Cliente (singular)',
  customerPlural: 'Cliente (plural)',
};

/** Menu name of the catalog per business type (web preset `productPlural`); default «Productos». */
export const PRODUCT_PLURAL: Record<string, string> = {
  academy: 'Materiales',
  restaurant: 'Menú',
  real_estate: 'Propiedades',
};

export interface Industry {
  id: string;
  name: string;
  desc: string;
  /** Bookings always go to a staff member (no shared capacity). */
  needsStaff: boolean;
  labels: Record<LabelKey, string>;
}

export const INDUSTRIES: Industry[] = [
  {
    id: 'clinic',
    name: 'Clínica / Consultorio',
    desc: 'Doctores, especialidades y citas médicas',
    needsStaff: true,
    labels: {
      staff: 'Doctor',
      staffPlural: 'Doctores',
      service: 'Servicio',
      servicePlural: 'Servicios',
      booking: 'Cita',
      bookingPlural: 'Citas',
      customer: 'Paciente',
      customerPlural: 'Pacientes',
    },
  },
  {
    id: 'barbershop',
    name: 'Barbería',
    desc: 'Barberos, cortes y turnos',
    needsStaff: true,
    labels: {
      staff: 'Barbero',
      staffPlural: 'Barberos',
      service: 'Servicio',
      servicePlural: 'Servicios',
      booking: 'Turno',
      bookingPlural: 'Turnos',
      customer: 'Cliente',
      customerPlural: 'Clientes',
    },
  },
  {
    id: 'spa_salon',
    name: 'Spa / Salón de belleza',
    desc: 'Terapeutas, tratamientos y reservas',
    needsStaff: false,
    labels: {
      staff: 'Terapeuta',
      staffPlural: 'Terapeutas',
      service: 'Tratamiento',
      servicePlural: 'Tratamientos',
      booking: 'Reserva',
      bookingPlural: 'Reservas',
      customer: 'Cliente',
      customerPlural: 'Clientes',
    },
  },
  {
    id: 'academy',
    name: 'Academia / Clases particulares',
    desc: 'Profesores, cursos y clases',
    needsStaff: false,
    labels: {
      staff: 'Profesor',
      staffPlural: 'Profesores',
      service: 'Curso',
      servicePlural: 'Cursos',
      booking: 'Clase',
      bookingPlural: 'Clases',
      customer: 'Alumno',
      customerPlural: 'Alumnos',
    },
  },
  {
    id: 'restaurant',
    name: 'Restaurante / Cafetería',
    desc: 'Menú, pedidos y reservaciones de mesa',
    needsStaff: false,
    labels: {
      staff: 'Profesional',
      staffPlural: 'Equipo',
      service: 'Servicio',
      servicePlural: 'Servicios',
      booking: 'Reservación',
      bookingPlural: 'Reservaciones',
      customer: 'Cliente',
      customerPlural: 'Clientes',
    },
  },
  {
    id: 'store',
    name: 'Tienda / E-commerce',
    desc: 'Catálogo con stock, variantes y pedidos',
    needsStaff: false,
    labels: {
      staff: 'Profesional',
      staffPlural: 'Equipo',
      service: 'Servicio',
      servicePlural: 'Servicios',
      booking: 'Cita',
      bookingPlural: 'Citas',
      customer: 'Cliente',
      customerPlural: 'Clientes',
    },
  },
  {
    id: 'real_estate',
    name: 'Inmobiliaria',
    desc: 'Propiedades, asesores y visitas',
    needsStaff: false,
    labels: {
      staff: 'Asesor',
      staffPlural: 'Asesores',
      service: 'Servicio',
      servicePlural: 'Servicios',
      booking: 'Visita',
      bookingPlural: 'Visitas',
      customer: 'Cliente',
      customerPlural: 'Clientes',
    },
  },
  {
    id: 'generic',
    name: 'Otro negocio',
    desc: 'Configuración general, ajustable',
    needsStaff: false,
    labels: {
      staff: 'Profesional',
      staffPlural: 'Equipo',
      service: 'Servicio',
      servicePlural: 'Servicios',
      booking: 'Cita',
      bookingPlural: 'Citas',
      customer: 'Cliente',
      customerPlural: 'Clientes',
    },
  },
];
