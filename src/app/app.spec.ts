import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter(routes)],
    })
      .compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render studies after the initial request succeeds', async () => {
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl('/studies');
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    const request = http.expectOne((candidate) => candidate.url.endsWith('/api/v1/studies'));
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Contacting the PACS service');

    request.flush({
      items: [{
        studyInstanceUid: '1.2.3',
        studyDate: '20250131',
        accessionNumber: 'ACC-7',
        modalitiesInStudy: ['CT'],
        studyDescription: 'Chest study',
        numberOfSeries: 2,
        numberOfInstances: 18,
      }],
      pagination: { limit: 50, offset: 0, returned: 1, nextOffset: null },
    });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(compiled.querySelector('h1')?.textContent).toContain('Studies');
    expect(compiled.textContent).not.toContain('Contacting the PACS service');
    expect(compiled.textContent).toContain('Chest study');
    expect(compiled.textContent).toContain('ACC-7');
  });

  it('shows the empty state after an empty successful response', async () => {
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl('/studies');
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne((request) => request.url.endsWith('/api/v1/studies')).flush({
      items: [],
      pagination: { limit: 50, offset: 0, returned: 0, nextOffset: null },
    });
    await fixture.whenStable();
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('No studies found');
    expect(compiled.textContent).not.toContain('Contacting the PACS service');
  });

  it('shows an error and stops loading after a failed request', async () => {
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl('/studies');
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne((request) => request.url.endsWith('/api/v1/studies')).flush(
      { error: { code: 'unavailable', message: 'PACS is unavailable.' } },
      { status: 503, statusText: 'Service Unavailable' },
    );
    await fixture.whenStable();
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Studies could not be loaded');
    expect(compiled.textContent).toContain('PACS is unavailable.');
    expect(compiled.textContent).not.toContain('Contacting the PACS service');
  });

  it('opens a study, loads series, and displays instance metadata without treating DICOM pixels as a preview', async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    const http = TestBed.inject(HttpTestingController);
    await router.navigateByUrl('/studies');
    fixture.detectChanges();
    http.expectOne((request) => request.url.endsWith('/api/v1/studies')).flush({
      items: [{
        studyInstanceUid: '1.2.3',
        patientName: null,
        patientBirthDate: null,
        patientSex: null,
        studyDate: '20250131',
        accessionNumber: 'ACC-7',
        modalitiesInStudy: ['CT'],
        studyDescription: 'Chest study',
        numberOfSeries: 1,
        numberOfInstances: 1,
      }],
      pagination: { limit: 50, offset: 0, returned: 1, nextOffset: null },
    });
    await fixture.whenStable();
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('.study-link') as HTMLAnchorElement).click();
    await fixture.whenStable();
    fixture.detectChanges();
    http.expectOne('http://127.0.0.1:8080/api/v1/studies/1.2.3').flush({
      studyInstanceUid: '1.2.3', patientName: null, patientBirthDate: null, patientSex: null,
      studyDate: '20250131', accessionNumber: 'ACC-7', modalitiesInStudy: ['CT'],
      studyDescription: 'Chest study', numberOfSeries: 1, numberOfInstances: 1,
    });
    http.expectOne((request) => request.url.endsWith('/api/v1/studies/1.2.3/series')
      && request.params.get('limit') === '50' && request.params.get('offset') === '0').flush({
      items: [{ seriesInstanceUid: '1.2.3.4', modality: 'CT', seriesDescription: 'Axial', seriesNumber: 1, numberOfInstances: 1 }],
      pagination: { limit: 50, offset: 0, returned: 1, nextOffset: 50 },
    });
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Axial');
    http.expectOne((request) => request.url.endsWith('/api/v1/studies/1.2.3/series/1.2.3.4/instances')
      && request.params.get('limit') === '50' && request.params.get('offset') === '0').flush({
      items: [{ sopInstanceUid: '1.2.3.4.5', sopClassUid: '1.2.840.10008.5.1.4.1.1.2', modality: 'CT', instanceNumber: 1,
        rows: 512, columns: 512, numberOfFrames: null }],
      pagination: { limit: 50, offset: 0, returned: 1, nextOffset: null },
    });
    await fixture.whenStable();
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('.series-pagination button:last-child') as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.detectChanges();
    http.expectOne((request) => request.url.endsWith('/api/v1/studies/1.2.3/series')
      && request.params.get('limit') === '50' && request.params.get('offset') === '50').flush({
      items: [{ seriesInstanceUid: '1.2.3.5', modality: 'MR', seriesDescription: 'T1', seriesNumber: 2, numberOfInstances: 1 }],
      pagination: { limit: 50, offset: 50, returned: 1, nextOffset: null },
    });
    await fixture.whenStable();
    fixture.detectChanges();
    http.expectOne((request) => request.url.endsWith('/api/v1/studies/1.2.3/series/1.2.3.5/instances')
      && request.params.get('limit') === '50' && request.params.get('offset') === '0').flush({
      items: [{ sopInstanceUid: '1.2.3.4.5', sopClassUid: '1.2.840.10008.5.1.4.1.1.2', modality: 'CT', instanceNumber: 1,
        rows: 512, columns: 512, numberOfFrames: null }],
      pagination: { limit: 50, offset: 0, returned: 1, nextOffset: null },
    });
    await fixture.whenStable();
    fixture.detectChanges();
    const instanceChoice = fixture.nativeElement.querySelector('#instance-choice') as HTMLSelectElement;
    instanceChoice.value = '1.2.3.4.5';
    instanceChoice.dispatchEvent(new Event('change', { bubbles: true }));
    fixture.detectChanges();
    http.expectOne('http://127.0.0.1:8080/api/v1/studies/1.2.3/series/1.2.3.5/instances/1.2.3.4.5/metadata').flush({
      studyInstanceUid: '1.2.3', seriesInstanceUid: '1.2.3.5', sopInstanceUid: '1.2.3.4.5',
      sopClassUid: '1.2.840.10008.5.1.4.1.1.2', modality: 'CT', instanceNumber: 1,
      rows: 512, columns: 512, numberOfFrames: null,
      capabilities: {
        detectedType: 'CT Image Storage', originalDicomRetrievalAvailable: true,
        renderedImageAvailable: false, renderedImageReason: 'No rendered image route.',
        ecgWaveformPreviewAvailable: false, ecgWaveformPreviewReason: 'Not an ECG waveform.',
      },
    });
    await fixture.whenStable();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('CT Image Storage');
    expect(text).toContain('512');
    expect(text).toContain('Preview not supported');
    http.expectNone((request) => request.url.endsWith('/content'));
  });

  it('rejects an invalid study UID route without requesting the API', async () => {
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl('/studies/not-a-dicom-uid');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Study cannot be opened');
    expect(compiled.textContent).toContain('valid DICOM Study Instance UID');
    TestBed.inject(HttpTestingController).expectNone((request) => request.url.includes('/api/v1/studies/'));
  });

  it('toggles desktop sidebar collapse and mobile navigation drawer', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    const collapseBtn = compiled.querySelector('.sidebar-collapse-btn') as HTMLButtonElement;
    const workspace = compiled.querySelector('.workspace') as HTMLElement;
    expect(collapseBtn.getAttribute('aria-expanded')).toBe('true');
    expect(workspace.classList.contains('sidebar-collapsed')).toBe(false);

    collapseBtn.click();
    fixture.detectChanges();
    expect(collapseBtn.getAttribute('aria-expanded')).toBe('false');
    expect(workspace.classList.contains('sidebar-collapsed')).toBe(true);

    const mobileToggle = compiled.querySelector('.mobile-nav-toggle') as HTMLButtonElement;
    const sidebar = compiled.querySelector('#workspace-sidebar') as HTMLElement;
    expect(mobileToggle.getAttribute('aria-expanded')).toBe('false');
    expect(sidebar.classList.contains('is-mobile-open')).toBe(false);

    mobileToggle.click();
    fixture.detectChanges();
    expect(mobileToggle.getAttribute('aria-expanded')).toBe('true');
    expect(sidebar.classList.contains('is-mobile-open')).toBe(true);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(mobileToggle.getAttribute('aria-expanded')).toBe('false');
    expect(sidebar.classList.contains('is-mobile-open')).toBe(false);
  });
});
