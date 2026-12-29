import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { Observable, catchError, map, of, tap } from 'rxjs';
import { API_BASE_URL } from '../api/api.config';

interface SessionResponse { authenticated: boolean; username: string | null; }

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL).replace(/\/+$/, '');
  readonly username = signal<string | null>(null);
  private sessionChecked = false;

  checkSession(): Observable<boolean> {
    if (this.sessionChecked) return of(this.username() !== null);
    return this.http.get<SessionResponse>(`${this.baseUrl}/api/v1/auth/session`, { withCredentials: true }).pipe(
      map((response) => response.authenticated ? response.username : null),
      tap((username) => { this.username.set(username); this.sessionChecked = true; }),
      map((username) => username !== null),
      catchError(() => { this.username.set(null); this.sessionChecked = true; return of(false); }),
    );
  }

  login(username: string, password: string): Observable<void> {
    return this.http.post<SessionResponse>(`${this.baseUrl}/api/v1/auth/login`, { username, password }, { withCredentials: true }).pipe(
      tap((response) => { this.username.set(response.username); this.sessionChecked = true; }),
      map(() => undefined),
    );
  }

  logout(): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/api/v1/auth/logout`, {}, { withCredentials: true }).pipe(
      tap(() => { this.username.set(null); this.sessionChecked = true; }),
      catchError((error) => { this.username.set(null); this.sessionChecked = true; throw error; }),
    );
  }
}
