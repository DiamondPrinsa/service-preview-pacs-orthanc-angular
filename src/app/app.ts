import { Component, ElementRef, HostListener, ViewChild, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  @ViewChild('mobileMenuButton') private mobileMenuButton?: ElementRef<HTMLButtonElement>;

  protected readonly sidebarCollapsed = signal(false);
  protected readonly mobileNavOpen = signal(false);

  protected toggleSidebar(): void {
    this.sidebarCollapsed.update((collapsed) => !collapsed);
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
