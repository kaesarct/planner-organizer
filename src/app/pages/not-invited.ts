import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import { AccessRequests } from '../core/access-requests';
import { Session } from '../core/session';

type RequestStatus = 'checking' | 'none' | 'pending';

@Component({
  selector: 'app-not-invited',
  imports: [ReactiveFormsModule, RouterLink, MatButtonModule, MatFormFieldModule, MatInputModule],
  template: `
    <main class="page">
      <h1>Non sei ancora tra i capi</h1>
      <p>L'account <strong>{{ email() }}</strong> non è ancora abilitato al planner.</p>

      @switch (status()) {
        @case ('pending') {
          <p role="status">La tua richiesta di accesso è in attesa dell'approvazione dell'amministratore.</p>
        }
        @case ('none') {
          <p>Puoi chiedere l'accesso: l'amministratore la approverà o la rifiuterà.</p>
          <form [formGroup]="form" (ngSubmit)="requestAccess()">
            <mat-form-field appearance="outline">
              <mat-label>Nome e cognome</mat-label>
              <input matInput autocomplete="name" maxlength="80" formControlName="name" required />
            </mat-form-field>
            <button mat-flat-button type="submit" [disabled]="busy() || form.invalid">Chiedi l'accesso</button>
          </form>
        }
      }

      @if (error(); as message) {
        <p class="error" role="alert">{{ message }}</p>
      }

      <button mat-button type="button" (click)="signOut()">Esci e usa un altro account</button>
      @if (isAdmin()) {
        <a mat-button routerLink="/admin">Vai all'amministrazione</a>
      }
    </main>
  `,
})
export class NotInvited implements OnInit {
  private readonly session = inject(Session);
  private readonly requests = inject(AccessRequests);
  private readonly router = inject(Router);

  private readonly signedIn = computed(() => {
    const state = this.session.state();
    return state.status === 'not-invited' ? state : null;
  });
  protected readonly email = computed(() => this.signedIn()?.email ?? '');
  protected readonly isAdmin = computed(() => this.signedIn()?.isAdmin ?? false);

  protected readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(80), Validators.pattern(/\S/)],
    }),
  });
  protected readonly status = signal<RequestStatus>('checking');
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  async ngOnInit(): Promise<void> {
    try {
      this.status.set((await this.requests.exists(this.email())) ? 'pending' : 'none');
    } catch {
      this.error.set('Non è stato possibile verificare la richiesta di accesso. Riprova più tardi.');
    }
  }

  protected async requestAccess(): Promise<void> {
    const email = this.email();
    this.busy.set(true);
    this.error.set(null);
    try {
      await this.requests.create(email, this.form.controls.name.value.trim());
      this.status.set('pending');
    } catch {
      // Le regole rifiutano anche le email bloccate: non lo si dice esplicitamente.
      this.error.set("Non è stato possibile inviare la richiesta. Contatta un capo.");
    } finally {
      this.busy.set(false);
    }
  }

  protected async signOut(): Promise<void> {
    await this.session.signOut();
    await this.router.navigateByUrl('/accesso');
  }
}
