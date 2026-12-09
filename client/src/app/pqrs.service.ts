import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, shareReplay } from 'rxjs';
import {
  CreatePqrsRequest, PagedResult, PqrsStats, Pqrs, PqrsHistory, PqrsListItem, PqrsQuery, PqrsStatus, PqrsTypeInfo,
} from './models';

@Injectable({ providedIn: 'root' })
export class PqrsService {
  private readonly http = inject(HttpClient);

  /** The type catalog never changes at runtime: fetch once and share. */
  readonly types$: Observable<PqrsTypeInfo[]> = this.http.get<PqrsTypeInfo[]>('/api/pqrs/types').pipe(shareReplay(1));

  list(query: PqrsQuery): Observable<PagedResult<PqrsListItem>> {
    let params = new HttpParams();
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== '') params = params.set(k, String(v));
    }
    return this.http.get<PagedResult<PqrsListItem>>('/api/pqrs', { params });
  }

  stats(cedula: string, desde?: string): Observable<PqrsStats> {
    let params = new HttpParams().set('cedula', cedula);
    if (desde) params = params.set('desde', desde);
    return this.http.get<PqrsStats>('/api/pqrs/stats', { params });
  }

  get(radicado: string): Observable<Pqrs> {
    return this.http.get<Pqrs>(`/api/pqrs/${encodeURIComponent(radicado)}`);
  }

  history(radicado: string): Observable<PqrsHistory[]> {
    return this.http.get<PqrsHistory[]>(`/api/pqrs/${encodeURIComponent(radicado)}/history`);
  }

  create(request: CreatePqrsRequest): Observable<Pqrs> {
    return this.http.post<Pqrs>('/api/pqrs', request);
  }

  transition(radicado: string, toStatus: PqrsStatus, comment?: string): Observable<Pqrs> {
    return this.http.post<Pqrs>(`/api/pqrs/${encodeURIComponent(radicado)}/transitions`, { toStatus, comment });
  }
}
