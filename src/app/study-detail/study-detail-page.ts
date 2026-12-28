import { isPlatformBrowser } from '@angular/common';
import { ChangeDetectorRef, Component, OnDestroy, OnInit, PLATFORM_ID, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { StudiesApiService } from '../api/studies-api.service';
import { SeriesPage, StudySummary } from '../api/study.models';

@Component({
  selector: 'app-study-detail-page',
  imports: [RouterLink],
  templateUrl: './study-detail-page.html',
  styleUrl: './study-detail-page.css',
})
export class StudyDetailPage implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly studiesApi = inject(StudiesApiService);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly platformId = inject(PLATFORM_ID);
  private routeRequest?: Subscription;
  private summaryRequest?: Subscription;
  private seriesRequest?: Subscription;

  protected studyUid = '';
  protected readonly seriesPageSizes = [25, 50, 100];
  protected seriesLimit = 50;
  protected study: StudySummary | null = null;
  protected seriesPage: SeriesPage | null = null;
  protected studyLoading = false;
  protected seriesLoading = false;
  protected studyError = '';
  protected seriesError = '';

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    this.routeRequest = this.route.paramMap.subscribe((params) => {
      this.studyUid = params.get('studyInstanceUid') ?? '';
      this.seriesPage = null;
      this.loadStudy();
      this.loadSeries(0);
    });
  }

  ngOnDestroy(): void {
    this.routeRequest?.unsubscribe();
    this.summaryRequest?.unsubscribe();
    this.seriesRequest?.unsubscribe();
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
    this.loadSeries(this.seriesPage?.pagination.offset ?? 0);
  }

  protected changeSeriesLimit(value: string): void {
    const limit = Number(value);
    if (!this.seriesPageSizes.includes(limit)) return;
    this.seriesLimit = limit;
    this.loadSeries(0);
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
    this.seriesError = '';
    this.seriesLoading = true;
    this.seriesRequest = this.studiesApi.getSeries(this.studyUid, this.seriesLimit, offset).subscribe({
      next: (page) => {
        this.seriesPage = page;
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
}
