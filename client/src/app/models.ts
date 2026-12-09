// Mirrors the service DTOs and domain rules (service/Autofinanciera.Service/Domain/Pqrs.cs).
export const RULES = {
  loginPattern: /^\d{1,20}$/,
  cedulaPattern: /^\d{6,10}$/,
  creditoPattern: /^[A-Za-z0-9-]{4,20}$/,
  descripcionMin: 20,
  descripcionMax: 2000,
} as const;

export type PqrsType =
  | 'Peticion' | 'Queja' | 'Reclamo' | 'Sugerencia' | 'Denuncia'
  | 'Felicitacion' | 'SolicitudInformacion' | 'Consulta';

export type PqrsStatus = 'Radicada' | 'EnGestion' | 'Respondida' | 'Cerrada';

export const STATUS_LABELS: Record<PqrsStatus, string> = {
  Radicada: 'Radicada',
  EnGestion: 'En gestión',
  Respondida: 'Respondida',
  Cerrada: 'Cerrada',
};

export interface PqrsTypeInfo {
  type: PqrsType;
  label: string;
  description: string;
  deadlineBusinessDays: number;
}

export interface Pqrs {
  radicado: string;
  tipo: PqrsType;
  radicada: string;
  descripcion: string;
  cedula: string;
  credito: string;
  status: PqrsStatus;
  vence: string;
  vencida: boolean;
  siguienteEstado: PqrsStatus | null;
}

export interface PqrsListItem {
  radicado: string;
  tipo: PqrsType;
  radicada: string;
  resumen: string;
  cedula: string;
  credito: string;
  status: PqrsStatus;
  vence: string;
  vencida: boolean;
}

export interface PagedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface PqrsQuery {
  radicado?: string;
  cedula?: string;
  credito?: string;
  tipo?: PqrsType;
  status?: PqrsStatus;
  vencidas?: boolean;
  desde?: string; // yyyy-MM-dd
  hasta?: string;
  sort?: 'Radicada' | 'Vence';
  dir?: 'Asc' | 'Desc';
  page?: number;
  pageSize?: number;
}

export interface PqrsHistory {
  fromStatus: PqrsStatus | null;
  toStatus: PqrsStatus;
  changedBy: string;
  changedAt: string;
  comment: string | null;
}

export interface CreatePqrsRequest {
  tipo: PqrsType;
  descripcion: string;
  cedula: string;
  credito: string;
}

export interface LoginResponse {
  id: number;
  nationalId: string;
  name: string;
  token: string;
}

/** Extracts a readable message from ASP.NET ValidationProblemDetails / ProblemDetails. */
export function apiErrorMessage(err: any): string {
  const body = err?.error;
  if (body?.errors) return Object.values(body.errors as Record<string, string[]>).flat().join(' ');
  return body?.detail ?? body?.title ?? 'Ocurrió un error inesperado.';
}

export interface PqrsStats {
  total: number;
  pendientes: number;
  vencidas: number;
  porVencer: number;
  respondidas: number;
  respondidasATiempo: number;
  porEstado: { status: PqrsStatus; count: number }[];
  porTipo: { tipo: PqrsType; count: number }[];
  porMes: { mes: string; count: number }[]; // yyyy-MM
  proximas: {
    radicado: string;
    tipo: PqrsType;
    status: PqrsStatus;
    radicada: string;
    vence: string;
    diasHabilesRestantes: number;
    diasHabilesPlazo: number;
    vencida: boolean;
  }[];
}

/**
 * Ordinal ramp for the state machine (one hue, light → dark = earlier → later).
 * Validated with the dataviz validator (--ordinal, white surface): all checks pass.
 * `ink` is the label color for text printed inside a block of that fill.
 */
export const STATUS_COLORS: Record<PqrsStatus, { fill: string; ink: string }> = {
  Radicada: { fill: '#5fbfb6', ink: '#00002a' },
  EnGestion: { fill: '#00958d', ink: '#ffffff' },
  Respondida: { fill: '#006b65', ink: '#ffffff' },
  Cerrada: { fill: '#00413d', ink: '#ffffff' },
};
