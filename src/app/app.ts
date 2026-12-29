import { Component, ElementRef, HostListener, ViewChild, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './auth/auth.service';

@Component({
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  @ViewChild('mobileMenuButton') private mobileMenuButton?: ElementRef<HTMLButtonElement>;

  protected readonly sidebarCollapsed = signal(false);
  protected readonly mobileNavOpen = signal(false);

  protected toggleSidebar(): void {
    this.sidebarCollapsed.update((collapsed) => !collapsed);
  }

  protected signOut(): void {
    this.auth.logout().subscribe({
      next: () => { void this.router.navigateByUrl('/login'); },
      error: () => { void this.router.navigateByUrl('/login'); },
    });
  }

  protected toggleMobileNav(): void {
    this.mobileNavOpen.update((open) => !open);
  }

  protected closeMobileNav(restoreFocus = false): void {
    if (!this.mobileNavOpen()) return;
    this.mobileNavOpen.set(false);
    if (restoreFocus) {
      queueMicrotask(() => this.mobileMenuButton?.nativeElement.focus());
    }
  }

  @HostListener('document:keydown.escape')
  protected handleEscape(): void {
    this.closeMobileNav(true);
  }
}
