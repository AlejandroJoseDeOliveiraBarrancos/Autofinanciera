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
