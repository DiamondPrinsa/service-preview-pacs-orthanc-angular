import { Routes } from '@angular/router';
import { StudyDetailPage } from './study-detail/study-detail-page';
import { StudiesPage } from './studies/studies-page';

export const routes: Routes = [
  { path: 'studies', component: StudiesPage, title: 'Studies | PACS Study Preview' },
  { path: 'studies/:studyInstanceUid', component: StudyDetailPage, title: 'Study details | PACS Study Preview' },
  { path: '', pathMatch: 'full', redirectTo: 'studies' },
  { path: '**', redirectTo: 'studies' },
];
