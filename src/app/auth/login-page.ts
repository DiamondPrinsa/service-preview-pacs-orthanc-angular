import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from './auth.service';

@Component({
  imports: [FormsModule],
  selector: 'app-login-page',
  styleUrl: './login-page.css',
  templateUrl: './login-page.html',
})
export class LoginPage implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected username = '';
  protected password = '';
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.auth.checkSession().subscribe((authenticated) => {
      if (authenticated) void this.router.navigateByUrl('/studies');
    });
  }

  protected submit(): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set(null);
    this.auth.login(this.username.trim(), this.password).subscribe({
      next: () => { this.password = ''; void this.router.navigateByUrl('/studies'); },
      error: (failure: { status?: number }) => {
        this.busy.set(false);
        this.error.set(failure.status === 401 ? 'Username atau password salah.' : 'Tidak dapat menghubungi layanan PACS. Coba lagi.');
      },
      complete: () => this.busy.set(false),
    });
  }
}
