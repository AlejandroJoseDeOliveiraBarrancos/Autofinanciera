import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { LoginResponse } from './models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);

  // Relative URL: nginx (container) or proxy.conf.json (ng serve) forwards /api to the service.
  login(nationalId: string): Observable<LoginResponse> {
    return this.http.post<LoginResponse>('/api/auth/login', { nationalId });
  }
}
