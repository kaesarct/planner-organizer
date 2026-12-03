import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router } from '@angular/router';
import { landingFor } from '../core/access.guard';
import { authErrorMessage } from '../core/auth-errors';
import { Session } from '../core/session';

@Component({
  selector: 'app-sign-in',
  imports: [ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule],
  styles: `
    .logo {
      display: block;
      margin: 0 auto 1rem;
      border-radius: 50%;
    }
  `,
  template: `
    <main class="page">
      <img class="logo" src="icons/icon-192x192.png" alt="Stemma AGESCI Trecastagni 1" width="120" height="120" />
      <h1>Accedi</h1>
      <p>Il planner è riservato ai capi della Comunità Capi. Chi entra per la prima volta può chiedere l'accesso.</p>

      <button mat-flat-button type="button" [disabled]="busy()" (click)="signInWithGoogle()">
        Accedi con Google
      </button>

      <h2>Non usi Google?</h2>
      @if (linkSentTo(); as sentTo) {
        <p role="status">
          Abbiamo inviato un link di accesso a <strong>{{ sentTo }}</strong>. Aprilo da questo dispositivo.
        </p>
      } @else {
        <form [formGroup]="form" (ngSubmit)="sendLink()">
          <mat-form-field appearance="outline">
            <mat-label>La tua email</mat-label>
            <input matInput type="email" autocomplete="email" formControlName="email" required />
          </mat-form-field>
          <button mat-stroked-button type="submit" [disabled]="busy() || email.invalid">
            Ricevi un link via email
          </button>
        </form>
      }

      @if (error(); as message) {
        <p class="error" role="alert">{{ message }}</p>
      }
    </main>
  `,
})
export class SignIn {
  private readonly session = inject(Session);
  private readonly router = inject(Router);

  protected readonly email = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.email],
  });
  protected readonly form = new FormGroup({ email: this.email });
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly linkSentTo = signal<string | null>(null);

  protected signInWithGoogle(): Promise<void> {
    return this.run(async () => {
      const state = await this.session.signInWithGoogle();
      if (state.status !== 'error') {
        await this.router.navigateByUrl(landingFor(state));
      }
    });
  }

  protected sendLink(): Promise<void> {
    const email = this.email.value.trim().toLowerCase();
    return this.run(async () => {
      await this.session.sendSignInLink(email, `${location.origin}/accesso/completa`);
      this.linkSentTo.set(email);
    });
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      await action();
    } catch (error) {
      this.error.set(authErrorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
