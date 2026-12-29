import { Routes } from '@angular/router';
import { StudyDetailPage } from './study-detail/study-detail-page';
import { StudiesPage } from './studies/studies-page';
import { LoginPage } from './auth/login-page';
import { authenticatedGuard } from './auth/auth.guard';

export const routes: Routes = [
  { path: 'login', component: LoginPage, title: 'Sign in | PACS Study Preview' },
  { path: 'studies', component: StudiesPage, canActivate: [authenticatedGuard], title: 'Studies | PACS Study Preview' },
  { path: 'studies/:studyInstanceUid', component: StudyDetailPage, canActivate: [authenticatedGuard], title: 'Study details | PACS Study Preview' },
  { path: '', pathMatch: 'full', redirectTo: 'studies' },
  { path: '**', redirectTo: 'studies' },
];
