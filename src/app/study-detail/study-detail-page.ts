import { isPlatformBrowser } from '@angular/common';
import { ChangeDetectorRef, Component, OnDestroy, OnInit, PLATFORM_ID, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { HttpResponse } from '@angular/common/http';
import { Subscription } from 'rxjs';
import { ApiRequestError, StudiesApiService } from '../api/studies-api.service';
import { InstanceMetadata, InstancePage, SeriesPage, StudySummary } from '../api/study.models';

type PreviewState = 'idle' | 'loading' | 'pdf' | 'jpeg' | 'unsupported' | 'error';

@Component({
  selector: 'app-study-detail-page',
  imports: [RouterLink],
  templateUrl: './study-detail-page.html',
  styleUrl: './study-detail-page.css',
})
export class StudyDetailPage implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly studiesApi = inject(StudiesApiService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly platformId = inject(PLATFORM_ID);
  private routeRequest?: Subscription;
  private summaryRequest?: Subscription;
  private seriesRequest?: Subscription;
  private instancesRequest?: Subscription;
  private instanceRequest?: Subscription;
  private contentRequest?: Subscription;
  private objectUrl: string | null = null;
  private seriesRequestedOffset = 0;
  private instancesRequestedOffset = 0;

  protected studyUid = '';
  protected readonly seriesPageSizes = [25, 50, 100];
  protected readonly instancePageSize = 50;
  protected seriesLimit = 50;
  protected study: StudySummary | null = null;
  protected seriesPage: SeriesPage | null = null;
  protected instancesPage: InstancePage | null = null;
  protected studyLoading = false;
  protected seriesLoading = false;
  protected studyError = '';
  protected seriesError = '';
  protected instancesError = '';
  protected instancesLoading = false;
  protected routeError = '';
  protected selectedSeriesUid = '';
  protected selectedInstanceUid = '';
  protected instance: InstanceMetadata | null = null;
  protected instanceLoading = false;
  protected instanceError = '';
  protected previewState: PreviewState = 'idle';
  protected previewMessage = '';
  protected previewObjectUrl: string | null = null;
  protected safePdfUrl: SafeResourceUrl | null = null;

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    this.routeRequest = this.route.paramMap.subscribe((params) => {
      this.studyUid = params.get('studyInstanceUid') ?? '';
      this.summaryRequest?.unsubscribe();
      this.seriesRequest?.unsubscribe();
      this.instancesRequest?.unsubscribe();
      this.selectedSeriesUid = '';
      this.selectedInstanceUid = '';
      this.instancesPage = null;
      this.instancesError = '';
      this.instancesLoading = false;
      this.instanceError = '';
      this.clearInstancePreview();
      this.study = null;
      this.seriesPage = null;
      this.studyLoading = false;
      this.seriesLoading = false;
      this.studyError = '';
      this.seriesError = '';
      this.routeError = '';
      if (!this.isValidUid(this.studyUid)) {
        this.routeError = 'The study URL does not contain a valid DICOM Study Instance UID.';
        this.changeDetector.markForCheck();
        return;
      }
      this.loadStudy();
      this.loadSeries(0);
    });
  }

  ngOnDestroy(): void {
    this.routeRequest?.unsubscribe();
    this.summaryRequest?.unsubscribe();
    this.seriesRequest?.unsubscribe();
    this.instancesRequest?.unsubscribe();
    this.instanceRequest?.unsubscribe();
    this.contentRequest?.unsubscribe();
    this.revokePreviewUrl();
  }

  protected nextPage(): void {
    const offset = this.seriesPage?.pagination.nextOffset;
    if (offset !== null && offset !== undefined) this.loadSeries(offset);
  }

  protected previousPage(): void {
    const pagination = this.seriesPage?.pagination;
    if (pagination && pagination.offset > 0) {
      this.loadSeries(Math.max(0, pagination.offset - pagination.limit));
    }
  }

  protected retryStudy(): void {
    this.loadStudy();
  }

  protected retrySeries(): void {
    this.loadSeries(this.seriesRequestedOffset);
  }

  protected retryInstances(): void {
    this.loadInstances(this.instancesRequestedOffset);
  }

  protected nextInstancePage(): void {
    const offset = this.instancesPage?.pagination.nextOffset;
    if (offset !== null && offset !== undefined) this.loadInstances(offset);
  }

  protected previousInstancePage(): void {
    const pagination = this.instancesPage?.pagination;
    if (pagination && pagination.offset > 0) {
      this.loadInstances(Math.max(0, pagination.offset - pagination.limit));
    }
  }

  protected changeSeriesLimit(value: string): void {
    const limit = Number(value);
    if (!this.seriesPageSizes.includes(limit)) return;
    this.seriesLimit = limit;
    this.loadSeries(0);
  }

  protected selectSeries(seriesInstanceUid: string): void {
    this.selectedSeriesUid = seriesInstanceUid;
    this.selectedInstanceUid = '';
    this.instanceError = '';
    this.clearInstancePreview();
    this.instancesPage = null;
    this.instancesError = '';
    if (seriesInstanceUid) this.loadInstances(0);
  }

  protected handleSeriesRowKeydown(seriesInstanceUid: string, event: KeyboardEvent): void {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    this.selectSeries(seriesInstanceUid);
  }

  protected selectInstance(uid: string): void {
    if (!uid || !this.isValidUid(uid) || !this.instancesPage?.items.some((item) => item.sopInstanceUid === uid)) {
      this.selectedInstanceUid = '';
      this.clearInstancePreview();
      return;
    }
    this.selectedInstanceUid = uid;
    this.instanceError = '';
    this.instanceRequest?.unsubscribe();
    this.clearInstancePreview();
    this.instance = null;
    this.instanceLoading = true;
    this.instanceRequest = this.studiesApi
      .getInstanceMetadata(this.studyUid, this.selectedSeriesUid, uid)
      .subscribe({
        next: (metadata) => {
          this.instance = metadata;
          this.instanceLoading = false;
          this.loadPreviewFor(metadata);
          this.changeDetector.markForCheck();
        },
        error: (error: Error) => {
          this.instanceError = error.message;
          this.instanceLoading = false;
          this.previewState = 'idle';
          this.changeDetector.markForCheck();
        },
      });
  }

  protected formatDate(value: string | null): string {
    if (!value) return 'Not provided';
    const match = /^(\d{4})(\d{2})(\d{2})$/.exec(value);
    return match ? `${match[1]}-${match[2]}-${match[3]}` : value;
  }

  protected display(value: string | number | null): string {
    return value === null || value === '' ? 'Not provided' : String(value);
  }

  private loadStudy(): void {
    this.summaryRequest?.unsubscribe();
    this.study = null;
    this.studyError = '';
    this.studyLoading = true;
    this.summaryRequest = this.studiesApi.getStudy(this.studyUid).subscribe({
      next: (study) => {
        this.study = study;
        this.studyLoading = false;
        this.changeDetector.markForCheck();
      },
      error: (error: Error) => {
        this.studyError = error.message;
        this.studyLoading = false;
        this.changeDetector.markForCheck();
      },
    });
  }

  private loadSeries(offset: number): void {
    this.seriesRequest?.unsubscribe();
    this.seriesRequestedOffset = offset;
    this.seriesError = '';
    this.seriesLoading = true;
    this.seriesRequest = this.studiesApi.getSeries(this.studyUid, this.seriesLimit, offset).subscribe({
      next: (page) => {
        this.seriesPage = page;
        this.seriesRequestedOffset = page.pagination.offset;
        if (!page.items.some((item) => item.seriesInstanceUid === this.selectedSeriesUid)) {
          this.selectedSeriesUid = page.items[0]?.seriesInstanceUid ?? '';
          this.selectedInstanceUid = '';
          this.instanceError = '';
          this.clearInstancePreview();
          this.instancesPage = null;
          this.instancesError = '';
          if (this.selectedSeriesUid) this.loadInstances(0);
        }
        this.seriesLoading = false;
        this.changeDetector.markForCheck();
      },
      error: (error: Error) => {
        this.seriesError = error.message;
        this.seriesLoading = false;
        this.changeDetector.markForCheck();
      },
    });
  }

  private loadInstances(offset: number): void {
    if (!this.selectedSeriesUid) return;
    this.instancesRequest?.unsubscribe();
    this.instancesRequestedOffset = offset;
    this.instancesLoading = true;
    this.instancesError = '';
    this.instancesPage = null;
    this.selectedInstanceUid = '';
    this.instanceError = '';
    this.clearInstancePreview();
    this.instancesRequest = this.studiesApi
      .getInstances(this.studyUid, this.selectedSeriesUid, this.instancePageSize, offset)
      .subscribe({
        next: (page) => {
          this.instancesPage = page;
          this.instancesRequestedOffset = page.pagination.offset;
          this.instancesLoading = false;
          this.changeDetector.markForCheck();
        },
        error: (error: Error) => {
          this.instancesError = error.message;
          this.instancesLoading = false;
          this.changeDetector.markForCheck();
        },
      });
  }

  private loadPreviewFor(metadata: InstanceMetadata): void {
    const detectedType = metadata.capabilities.detectedType;
    if (detectedType.toLowerCase().includes('ecg') && detectedType.toLowerCase().includes('waveform')) {
      this.setUnsupported(metadata.capabilities.ecgWaveformPreviewReason
        ?? 'ECG waveform preview is not supported.');
      return;
    }

    const mayContainEncapsulatedContent = detectedType === 'Encapsulated PDF Storage'
      || detectedType === 'Unknown SOP Class';
    if (!mayContainEncapsulatedContent) {
      this.setUnsupported(metadata.capabilities.renderedImageReason
        ?? 'This DICOM instance does not have a browser preview.');
      return;
    }

    this.previewState = 'loading';
    this.previewMessage = 'Checking for supported encapsulated content…';
    this.contentRequest = this.studiesApi
      .getEncapsulatedContent(metadata.studyInstanceUid, metadata.seriesInstanceUid, metadata.sopInstanceUid)
      .subscribe({
        next: (response) => this.handleContentResponse(response, metadata),
        error: (error: ApiRequestError) => {
          if (error.status === 415) {
            this.setUnsupported('The service found no supported encapsulated PDF or JPEG content for this instance.');
          } else {
            this.previewState = 'error';
            this.previewMessage = error.message;
          }
          this.changeDetector.markForCheck();
        },
      });
  }

  private handleContentResponse(response: HttpResponse<Blob>, metadata: InstanceMetadata): void {
    if (response.status !== 200 || !response.body) {
      this.previewState = 'error';
      this.previewMessage = `The preview endpoint returned HTTP ${response.status} without content.`;
      this.changeDetector.markForCheck();
      return;
    }

    const contentType = (response.headers.get('Content-Type') ?? '').split(';', 1)[0].trim().toLowerCase();
    if (contentType !== 'application/pdf' && contentType !== 'image/jpeg') {
      this.setUnsupported(contentType
        ? `Preview is unavailable for the returned content type “${contentType}”.`
        : 'The preview response did not include a supported Content-Type.');
      return;
    }
    if (response.body.size === 0) {
      this.previewState = 'error';
      this.previewMessage = 'The preview endpoint returned an empty file.';
      this.changeDetector.markForCheck();
      return;
    }

    this.revokePreviewUrl();
    this.objectUrl = URL.createObjectURL(response.body);
    if (contentType === 'application/pdf') {
      this.safePdfUrl = this.sanitizer.bypassSecurityTrustResourceUrl(this.objectUrl);
      this.previewState = 'pdf';
      this.previewMessage = 'Encapsulated PDF preview';
    } else {
      this.previewObjectUrl = this.objectUrl;
      this.previewState = 'jpeg';
      this.previewMessage = 'Encapsulated JPEG preview';
    }
    this.changeDetector.markForCheck();
  }

  private setUnsupported(message: string): void {
    this.previewState = 'unsupported';
    this.previewMessage = message;
    this.changeDetector.markForCheck();
  }

  private clearInstancePreview(): void {
    this.instanceRequest?.unsubscribe();
    this.contentRequest?.unsubscribe();
    this.instance = null;
    this.instanceLoading = false;
    this.previewState = 'idle';
    this.previewMessage = '';
    this.safePdfUrl = null;
    this.previewObjectUrl = null;
    this.revokePreviewUrl();
  }

  private revokePreviewUrl(): void {
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
    this.objectUrl = null;
  }

  private isValidUid(value: string): boolean {
    if (!value || value.length > 64) return false;
    return value.split('.').every((part) => /^\d+$/.test(part) && (part.length === 1 || !part.startsWith('0')));
  }
}
