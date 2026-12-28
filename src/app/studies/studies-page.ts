import { isPlatformBrowser } from '@angular/common';
import { ChangeDetectorRef, Component, OnDestroy, OnInit, PLATFORM_ID, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { StudiesApiService } from '../api/studies-api.service';
import { StudyPage, StudySearchFilters } from '../api/study.models';

interface SearchForm {
  patientId: string;
  accessionNumber: string;
  studyDate: string;
  modality: string;
  limit: number;
}

@Component({
  selector: 'app-studies-page',
  imports: [FormsModule, RouterLink],
  templateUrl: './studies-page.html',
  styleUrl: './studies-page.css',
})
export class StudiesPage implements OnInit, OnDestroy {
  private readonly studiesApi = inject(StudiesApiService);
  private readonly router = inject(Router);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly platformId = inject(PLATFORM_ID);
  private activeRequest?: Subscription;
  private appliedFilters: StudySearchFilters | null = null;
  private lastRequestFilters: StudySearchFilters | null = null;

  protected readonly pageSizes = [25, 50, 100];
  protected filters: SearchForm = {
    patientId: '',
    accessionNumber: '',
    studyDate: '',
    modality: '',
    limit: 50,
  };
  protected page: StudyPage | null = null;
  protected loading = false;
  protected errorMessage = '';
  protected validationErrors: Partial<Record<keyof SearchForm, string>> = {};

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) this.load(this.buildFilters(0), true);
  }

  ngOnDestroy(): void {
    this.activeRequest?.unsubscribe();
  }

  protected search(): void {
    this.validationErrors = this.validate();
    if (Object.keys(this.validationErrors).length > 0) return;
    this.load(this.buildFilters(0), true);
  }

  protected hasActiveFilters(): boolean {
    return Boolean(
      this.filters.patientId.trim()
      || this.filters.accessionNumber.trim()
      || this.filters.studyDate.trim()
      || this.filters.modality.trim()
      || this.filters.limit !== 50,
    );
  }

  protected resetFilters(): void {
    this.filters = {
      patientId: '',
      accessionNumber: '',
      studyDate: '',
      modality: '',
      limit: 50,
    };
    this.validationErrors = {};
    this.load(this.buildFilters(0), true);
  }

  protected nextPage(): void {
    const nextOffset = this.page?.pagination.nextOffset;
    if (nextOffset !== null && nextOffset !== undefined && this.appliedFilters && !this.filtersChanged()) {
      this.load({ ...this.appliedFilters, offset: nextOffset });
    }
  }

  protected previousPage(): void {
    const pagination = this.page?.pagination;
    if (pagination && pagination.offset > 0 && this.appliedFilters && !this.filtersChanged()) {
      this.load({ ...this.appliedFilters, limit: pagination.limit, offset: Math.max(0, pagination.offset - pagination.limit) });
    }
  }

  protected retrySearch(): void {
    if (this.lastRequestFilters) this.load({ ...this.lastRequestFilters });
  }

  protected filtersChanged(): boolean {
    if (!this.appliedFilters) return false;
    return this.filters.patientId.trim() !== (this.appliedFilters.patientId ?? '')
      || this.filters.accessionNumber.trim() !== (this.appliedFilters.accessionNumber ?? '')
      || this.filters.studyDate.trim() !== (this.appliedFilters.studyDate ?? '')
      || this.filters.modality.trim().toUpperCase() !== (this.appliedFilters.modality ?? '')
      || this.filters.limit !== this.appliedFilters.limit;
  }

  protected formatDate(value: string | null): string {
    if (!value) return '—';
    const match = /^(\d{4})(\d{2})(\d{2})$/.exec(value);
    return match ? `${match[1]}-${match[2]}-${match[3]}` : value;
  }

  protected formatPatientBirthDate(value: string | null): string {
    if (!value) return '—';
    const match = /^(\d{4})(\d{2})(\d{2})$/.exec(value);
    if (!match) return value;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
      ? `${match[1]}-${match[2]}-${match[3]}`
      : value;
  }

  protected display(value: string | number | null): string {
    return value === null || value === '' ? '—' : String(value);
  }

  protected openStudy(studyUid: string, event: Event): void {
    if (this.isInteractiveTarget(event.target)) return;
    void this.router.navigate(['/studies', studyUid]);
  }

  protected handleStudyRowKeydown(studyUid: string, event: KeyboardEvent): void {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    if (this.isInteractiveTarget(event.target)) return;
    event.preventDefault();
    void this.router.navigate(['/studies', studyUid]);
  }

  private load(filters: StudySearchFilters, applyFilters = false): void {
    this.activeRequest?.unsubscribe();
    this.loading = true;
    this.errorMessage = '';
    this.lastRequestFilters = { ...filters };
    if (applyFilters) {
      this.appliedFilters = { ...filters, offset: 0 };
    }

    this.activeRequest = this.studiesApi.search(filters).subscribe({
      next: (page) => {
        this.page = page;
        this.loading = false;
        this.changeDetector.markForCheck();
      },
      error: (error: Error) => {
        this.errorMessage = error.message;
        this.loading = false;
        this.changeDetector.markForCheck();
      },
    });
  }

  private buildFilters(offset: number): StudySearchFilters {
    return {
      patientId: this.filters.patientId.trim() || undefined,
      accessionNumber: this.filters.accessionNumber.trim() || undefined,
      studyDate: this.filters.studyDate.trim() || undefined,
      modality: this.filters.modality.trim().toUpperCase() || undefined,
      limit: this.filters.limit,
      offset,
    };
  }

  private validate(): Partial<Record<keyof SearchForm, string>> {
    const errors: Partial<Record<keyof SearchForm, string>> = {};
    const patientId = this.filters.patientId.trim();
    const accessionNumber = this.filters.accessionNumber.trim();
    const studyDate = this.filters.studyDate.trim();
    const modality = this.filters.modality.trim();

    if (patientId.length > 64 || !this.isPrintable(patientId)) {
      errors.patientId = 'Use up to 64 printable characters.';
    }
    if (accessionNumber.length > 16 || !this.isPrintable(accessionNumber)) {
      errors.accessionNumber = 'Use up to 16 printable characters.';
    }
    if (studyDate && !this.isValidStudyDate(studyDate)) {
      errors.studyDate = 'Enter a valid date as YYYYMMDD or an inclusive YYYYMMDD-YYYYMMDD range.';
    }
    if (modality && !/^[A-Za-z0-9]{1,16}$/.test(modality)) {
      errors.modality = 'Use 1–16 letters or numbers.';
    }
    if (!Number.isInteger(this.filters.limit) || this.filters.limit < 1 || this.filters.limit > 1000) {
      errors.limit = 'Choose a page size from 1 to 1000.';
    }
    return errors;
  }

  private isPrintable(value: string): boolean {
    return /^[\x20-\x7E]*$/.test(value);
  }

  private isInteractiveTarget(target: EventTarget | null): boolean {
    return target instanceof Element
      && target.closest('a, button, input, select, textarea, [role="button"], [role="link"]') !== null;
  }

  private isValidStudyDate(value: string): boolean {
    const match = /^(\d{8})(?:-(\d{8}))?$/.exec(value);
    if (!match || !this.isRealDate(match[1])) return false;
    return !match[2] || (this.isRealDate(match[2]) && match[1] <= match[2]);
  }

  private isRealDate(value: string): boolean {
    const year = Number(value.slice(0, 4));
    const month = Number(value.slice(4, 6));
    const day = Number(value.slice(6, 8));
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  }
}
