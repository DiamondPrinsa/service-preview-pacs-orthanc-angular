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
});
