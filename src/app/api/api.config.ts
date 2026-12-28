import { InjectionToken } from '@angular/core';
import { environment } from '../../environments/environment';

export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  providedIn: 'root',
  factory: () => environment.apiBaseUrl,
});

export const API_DEV_AUTH_TOKEN = new InjectionToken<string>('API_DEV_AUTH_TOKEN', {
  providedIn: 'root',
  factory: () => environment.apiDevAuthToken,
});
