import { HttpClient, HttpErrorResponse, HttpHeaders, HttpParams, HttpResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, from, map, Observable, throwError } from 'rxjs';
import { API_BASE_URL, API_DEV_AUTH_TOKEN } from './api.config';
import { ApiErrorEnvelope, InstanceMetadata, InstancePage, SeriesPage, StudyPage, StudySearchFilters, StudySummary } from './study.models';

export class ApiRequestError extends Error {
  constructor(readonly status: number, message: string, readonly code?: string) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

@Injectable({ providedIn: 'root' })
export class StudiesApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL).replace(/\/+$/, '');
  private readonly devAuthToken = inject(API_DEV_AUTH_TOKEN);

  search(filters: StudySearchFilters): Observable<StudyPage> {
    let params = new HttpParams()
      .set('limit', filters.limit)
      .set('offset', filters.offset);

    if (filters.patientId) params = params.set('patientId', filters.patientId);
    if (filters.accessionNumber) params = params.set('accessionNumber', filters.accessionNumber);
    if (filters.studyDate) params = params.set('studyDate', filters.studyDate);
    if (filters.modality) params = params.set('modality', filters.modality);

    return this.http
      .get<StudyPage>(`${this.baseUrl}/api/v1/studies`, { params, headers: this.authHeaders() })
      .pipe(catchError((error: HttpErrorResponse) => throwError(() => this.toMessage(error))));
  }

  getStudy(studyInstanceUid: string): Observable<StudySummary> {
    const uid = encodeURIComponent(studyInstanceUid);
    return this.http
      .get<StudySummary>(`${this.baseUrl}/api/v1/studies/${uid}`, { headers: this.authHeaders() })
      .pipe(catchError((error: HttpErrorResponse) => throwError(() => this.toMessage(error))));
  }

  getSeries(studyInstanceUid: string, limit = 50, offset = 0): Observable<SeriesPage> {
    const uid = encodeURIComponent(studyInstanceUid);
    const params = new HttpParams().set('limit', limit).set('offset', offset);
    return this.http
      .get<SeriesPage>(`${this.baseUrl}/api/v1/studies/${uid}/series`, { params, headers: this.authHeaders() })
      .pipe(catchError((error: HttpErrorResponse) => throwError(() => this.toMessage(error))));
  }

  getInstances(studyInstanceUid: string, seriesInstanceUid: string, limit = 50, offset = 0): Observable<InstancePage> {
    const studyUid = encodeURIComponent(studyInstanceUid);
    const seriesUid = encodeURIComponent(seriesInstanceUid);
    const params = new HttpParams().set('limit', limit).set('offset', offset);
    return this.http.get<InstancePage>(
      `${this.baseUrl}/api/v1/studies/${studyUid}/series/${seriesUid}/instances`,
      { params, headers: this.authHeaders() },
    ).pipe(catchError((error: HttpErrorResponse) => throwError(() => this.toMessage(error))));
  }

  getInstanceMetadata(
    studyInstanceUid: string,
    seriesInstanceUid: string,
    sopInstanceUid: string,
  ): Observable<InstanceMetadata> {
    const path = this.instancePath(studyInstanceUid, seriesInstanceUid, sopInstanceUid);
    return this.http
      .get<InstanceMetadata>(`${path}/metadata`, { headers: this.authHeaders() })
      .pipe(catchError((error: HttpErrorResponse) => throwError(() => this.toMessage(error))));
  }

  getEncapsulatedContent(
    studyInstanceUid: string,
    seriesInstanceUid: string,
    sopInstanceUid: string,
  ): Observable<HttpResponse<Blob>> {
    const path = this.instancePath(studyInstanceUid, seriesInstanceUid, sopInstanceUid);
    return this.http.get(`${path}/content`, {
      observe: 'response', responseType: 'blob', headers: this.authHeaders(),
    }).pipe(
      catchError((error: HttpErrorResponse) => {
        if (error.error instanceof Blob) {
          return from(error.error.text()).pipe(
            map((body) => { throw this.toContentError(error, body); }),
          );
        }
        return throwError(() => this.toContentError(error, error.error));
      }),
    );
  }

  private toMessage(error: HttpErrorResponse): Error {
    const body = error.error as Partial<ApiErrorEnvelope> | string | null;
    if (body && typeof body === 'object' && body.error?.message) {
      return new Error(body.error.message);
    }
    if (error.status === 0) {
      return new Error('No HTTP response was received. Check the network, API base URL, and Rust CORS origin configuration.');
    }
    if (typeof body === 'string' && body.trim()) {
      return new Error(body.trim());
    }
    return new Error(`The PACS service returned an error (${error.status}). Please try again.`);
  }

  private toContentError(error: HttpErrorResponse, responseBody: unknown): ApiRequestError {
    if (error.status === 0) {
      return new ApiRequestError(0, 'No HTTP response was received. Check the network, API base URL, and Rust CORS origin configuration.');
    }

    let body: Partial<ApiErrorEnvelope> | null = null;
    if (typeof responseBody === 'string') {
      try { body = JSON.parse(responseBody) as Partial<ApiErrorEnvelope>; } catch { /* non-JSON error body */ }
    } else if (responseBody && typeof responseBody === 'object') {
      body = responseBody as Partial<ApiErrorEnvelope>;
    }
    if (body?.error?.message) {
      return new ApiRequestError(error.status, body.error.message, body.error.code);
    }
    return new ApiRequestError(error.status, `The Rust API returned HTTP ${error.status} while loading preview content.`);
  }

  private instancePath(studyInstanceUid: string, seriesInstanceUid: string, sopInstanceUid: string): string {
    return `${this.baseUrl}/api/v1/studies/${encodeURIComponent(studyInstanceUid)}`
      + `/series/${encodeURIComponent(seriesInstanceUid)}/instances/${encodeURIComponent(sopInstanceUid)}`;
  }

  private authHeaders(): HttpHeaders {
    return this.devAuthToken ? new HttpHeaders().set('Authorization', `Bearer ${this.devAuthToken}`) : new HttpHeaders();
  }
}
