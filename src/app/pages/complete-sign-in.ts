import { Component, OnInit, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import { landingFor } from '../core/access.guard';
import { authErrorMessage } from '../core/auth-errors';
import { Session } from '../core/session';

@Component({
  selector: 'app-complete-sign-in',
  imports: [ReactiveFormsModule, RouterLink, MatButtonModule, MatFormFieldModule, MatInputModule],
  template: `
    <main class="page">
      <h1>Accesso con link</h1>

      @if (invalidLink()) {
        <p>Questo indirizzo non è un link di accesso valido.</p>
      } @else if (needsEmail()) {
        <p>Hai aperto il link su un dispositivo diverso: inserisci l'email a cui l'hai ricevuto.</p>
        <form [formGroup]="form" (ngSubmit)="complete(email.value.trim().toLowerCase())">
          <mat-form-field appearance="outline">
            <mat-label>La tua email</mat-label>
            <input matInput type="email" autocomplete="email" formControlName="email" required />
          </mat-form-field>
          <button mat-flat-button type="submit" [disabled]="busy() || email.invalid">Accedi</button>
        </form>
      } @else if (busy()) {
        <p role="status">Accesso in corso…</p>
      }

      @if (error(); as message) {
        <p class="error" role="alert">{{ message }}</p>
      }
      @if (invalidLink() || error()) {
        <a mat-button routerLink="/accesso">Torna alla pagina di accesso</a>
      }
    </main>
  `,
})
export class CompleteSignIn implements OnInit {
  private readonly session = inject(Session);
  private readonly router = inject(Router);

  protected readonly email = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.email],
  });
  protected readonly form = new FormGroup({ email: this.email });
  protected readonly invalidLink = signal(false);
  protected readonly needsEmail = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    if (!this.session.isSignInLink(location.href)) {
      this.invalidLink.set(true);
      return;
    }
    const storedEmail = this.session.storedLinkEmail();
    if (storedEmail) {
      void this.complete(storedEmail);
    } else {
      this.needsEmail.set(true);
    }
  }

  protected async complete(email: string): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      const state = await this.session.completeSignInLink(email, location.href);
      if (state.status !== 'error') {
        // replaceUrl: il codice monouso del link non resta nella cronologia del browser.
        await this.router.navigateByUrl(landingFor(state), { replaceUrl: true });
      }
    } catch (error) {
      this.error.set(authErrorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
