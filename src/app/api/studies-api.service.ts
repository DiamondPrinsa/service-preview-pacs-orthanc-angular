import { HttpClient, HttpErrorResponse, HttpParams, HttpResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, Observable, throwError } from 'rxjs';
import { API_BASE_URL } from './api.config';
import { ApiErrorEnvelope, InstanceMetadata, SeriesPage, StudyPage, StudySearchFilters, StudySummary } from './study.models';

@Injectable({ providedIn: 'root' })
export class StudiesApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL).replace(/\/+$/, '');

  search(filters: StudySearchFilters): Observable<StudyPage> {
    let params = new HttpParams()
      .set('limit', filters.limit)
      .set('offset', filters.offset);

    if (filters.patientId) params = params.set('patientId', filters.patientId);
    if (filters.accessionNumber) params = params.set('accessionNumber', filters.accessionNumber);
    if (filters.studyDate) params = params.set('studyDate', filters.studyDate);
    if (filters.modality) params = params.set('modality', filters.modality);

    return this.http
      .get<StudyPage>(`${this.baseUrl}/api/v1/studies`, { params })
      .pipe(catchError((error: HttpErrorResponse) => throwError(() => this.toMessage(error))));
  }

  getStudy(studyInstanceUid: string): Observable<StudySummary> {
    const uid = encodeURIComponent(studyInstanceUid);
    return this.http
      .get<StudySummary>(`${this.baseUrl}/api/v1/studies/${uid}`)
      .pipe(catchError((error: HttpErrorResponse) => throwError(() => this.toMessage(error))));
  }

  getSeries(studyInstanceUid: string, limit = 50, offset = 0): Observable<SeriesPage> {
    const uid = encodeURIComponent(studyInstanceUid);
    const params = new HttpParams().set('limit', limit).set('offset', offset);
    return this.http
      .get<SeriesPage>(`${this.baseUrl}/api/v1/studies/${uid}/series`, { params })
      .pipe(catchError((error: HttpErrorResponse) => throwError(() => this.toMessage(error))));
  }

  getInstanceMetadata(
    studyInstanceUid: string,
    seriesInstanceUid: string,
    sopInstanceUid: string,
  ): Observable<InstanceMetadata> {
    const path = this.instancePath(studyInstanceUid, seriesInstanceUid, sopInstanceUid);
    return this.http
      .get<InstanceMetadata>(`${path}/metadata`)
      .pipe(catchError((error: HttpErrorResponse) => throwError(() => this.toMessage(error))));
  }

  getEncapsulatedContent(
    studyInstanceUid: string,
    seriesInstanceUid: string,
    sopInstanceUid: string,
  ): Observable<HttpResponse<Blob>> {
    const path = this.instancePath(studyInstanceUid, seriesInstanceUid, sopInstanceUid);
    return this.http.get(`${path}/content`, { observe: 'response', responseType: 'blob' });
  }

  private toMessage(error: HttpErrorResponse): Error {
    const body = error.error as Partial<ApiErrorEnvelope> | string | null;
    if (body && typeof body === 'object' && body.error?.message) {
      return new Error(body.error.message);
    }
    if (error.status === 0) {
      return new Error('Could not reach the PACS service. Check the API address and try again.');
    }
    if (typeof body === 'string' && body.trim()) {
      return new Error(body.trim());
    }
    return new Error(`The PACS service returned an error (${error.status}). Please try again.`);
  }

  private instancePath(studyInstanceUid: string, seriesInstanceUid: string, sopInstanceUid: string): string {
    return `${this.baseUrl}/api/v1/studies/${encodeURIComponent(studyInstanceUid)}`
      + `/series/${encodeURIComponent(seriesInstanceUid)}/instances/${encodeURIComponent(sopInstanceUid)}`;
  }
}
