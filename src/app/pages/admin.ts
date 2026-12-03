import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, FormGroupDirective, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { AccessRequest, AccessRequests, formatDate } from '../core/access-requests';
import { Administration, BlockedEmail } from '../core/administration';
import { Member, Members } from '../core/members';
import { Session } from '../core/session';

const nameValidators = [Validators.required, Validators.maxLength(80), Validators.pattern(/\S/)];

@Component({
  selector: 'app-admin',
  imports: [ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule],
  template: `
    <main class="page">
      <h1>Amministrazione</h1>

      @if (error(); as message) {
        <p class="error" role="alert">{{ message }}</p>
      }
      @if (notice(); as message) {
        <p role="status">{{ message }}</p>
      }

      @if (!loading()) {
        <h2>Richieste in attesa</h2>
        <ul class="people">
          @for (request of pending(); track request.email) {
            <li>
              <span><strong>{{ request.name }}</strong> · {{ request.email }}{{ since(request.requestedAt, 'chiesta') }}</span>
              <span>
                <button mat-flat-button type="button" [disabled]="busy()" (click)="approve(request)">Approva</button>
                <button mat-button type="button" [disabled]="busy()" (click)="reject(request)">Rifiuta</button>
                <button mat-button type="button" [disabled]="busy()" (click)="rejectAndBlock(request)">Rifiuta e blocca</button>
              </span>
            </li>
          } @empty {
            <li>Nessuna richiesta in attesa.</li>
          }
        </ul>

        <h2>Capi</h2>
        <ul class="people">
          @for (member of members(); track member.email) {
            <li>
              @if (editing() === member.email) {
                <form [formGroup]="nameForm" (ngSubmit)="saveName(member)">
                  <mat-form-field appearance="outline">
                    <mat-label>Nome di {{ member.email }}</mat-label>
                    <input matInput maxlength="80" formControlName="name" required />
                  </mat-form-field>
                  <button mat-flat-button type="submit" [disabled]="busy() || nameForm.invalid">Salva</button>
                  <button mat-button type="button" (click)="editing.set(null)">Annulla</button>
                </form>
              } @else {
                <span>
                  <strong>{{ member.name }}</strong> · {{ member.email }}
                  @if (member.email === me()) {
                    (tu)
                  }
                </span>
                <span>
                  <button mat-button type="button" [disabled]="busy()" (click)="startEditName(member)">Modifica nome</button>
                  @if (member.email !== me()) {
                    <button mat-button type="button" [disabled]="busy()" (click)="remove(member)">Rimuovi</button>
                    <button mat-button type="button" [disabled]="busy()" (click)="removeAndBlock(member)">Rimuovi e blocca</button>
                  }
                </span>
              }
            </li>
          } @empty {
            <li>Nessun capo.</li>
          }
        </ul>

        <h2>Aggiungi un capo</h2>
        <p>Entra al primo accesso con questa email, senza dover chiedere.</p>
        <form [formGroup]="addForm" #addFormDirective="ngForm" (ngSubmit)="add(addFormDirective)">
          <mat-form-field appearance="outline">
            <mat-label>Nome e cognome</mat-label>
            <input matInput maxlength="80" formControlName="name" required />
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Email con cui accederà</mat-label>
            <input matInput type="email" formControlName="email" required />
          </mat-form-field>
          <button mat-flat-button type="submit" [disabled]="busy() || addForm.invalid">Aggiungi</button>
        </form>

        <h2>Email bloccate</h2>
        <ul class="people">
          @for (blocked of blockedEmails(); track blocked.email) {
            <li>
              <span>{{ blocked.email }}{{ since(blocked.blockedAt, 'bloccata') }}</span>
              <button mat-button type="button" [disabled]="busy()" (click)="unblock(blocked)">Sblocca</button>
            </li>
          } @empty {
            <li>Nessuna email bloccata.</li>
          }
        </ul>
      }
    </main>
  `,
})
export class Admin implements OnInit {
  private readonly session = inject(Session);
  private readonly administration = inject(Administration);
  private readonly membersService = inject(Members);
  private readonly requests = inject(AccessRequests);

  protected readonly me = computed(() => {
    const state = this.session.state();
    return state.status === 'member' || state.status === 'not-invited' ? state.email : '';
  });
  protected readonly pending = signal<AccessRequest[]>([]);
  protected readonly members = signal<Member[]>([]);
  protected readonly blockedEmails = signal<BlockedEmail[]>([]);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly editing = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly notice = signal<string | null>(null);

  protected readonly nameForm = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: nameValidators }),
  });
  protected readonly addForm = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: nameValidators }),
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
  });

  ngOnInit(): Promise<void> {
    return this.load();
  }

  protected since(date: Date | null, verb: string): string {
    const formatted = formatDate(date);
    return formatted ? ` — ${verb} il ${formatted}` : '';
  }

  protected approve(request: AccessRequest): Promise<boolean> {
    return this.run(() => this.administration.approve(request), `${request.name} ora è tra i capi.`);
  }

  protected reject(request: AccessRequest): Promise<boolean> {
    if (!confirm(`Rifiutare la richiesta di ${request.name} (${request.email})? Potrà chiedere di nuovo.`)) {
      return Promise.resolve(false);
    }
    return this.run(() => this.administration.reject(request.email), `Richiesta di ${request.name} rifiutata.`);
  }

  protected rejectAndBlock(request: AccessRequest): Promise<boolean> {
    if (!confirm(`Rifiutare e bloccare ${request.email}? Da questa email non arriveranno più richieste.`)) {
      return Promise.resolve(false);
    }
    return this.run(
      () => this.administration.rejectAndBlock(request.email),
      `Richiesta di ${request.name} rifiutata e ${request.email} bloccata.`,
    );
  }

  protected startEditName(member: Member): void {
    this.nameForm.setValue({ name: member.name });
    this.editing.set(member.email);
  }

  protected async saveName(member: Member): Promise<void> {
    const name = this.nameForm.controls.name.value.trim();
    if (await this.run(() => this.membersService.rename(member.email, name), `Nome aggiornato: ${name}.`)) {
      this.editing.set(null);
    }
  }

  protected remove(member: Member): Promise<boolean> {
    if (!confirm(`Rimuovere ${member.name} (${member.email}) dai capi? Non potrà più accedere al planner.`)) {
      return Promise.resolve(false);
    }
    return this.run(() => this.membersService.remove(member.email), `${member.name} è stato rimosso.`);
  }

  protected removeAndBlock(member: Member): Promise<boolean> {
    if (!confirm(`Rimuovere ${member.name} dai capi e bloccare ${member.email}? Non potrà più accedere né chiedere di rientrare.`)) {
      return Promise.resolve(false);
    }
    return this.run(
      () => this.administration.removeAndBlock(member.email),
      `${member.name} è stato rimosso e ${member.email} bloccata.`,
    );
  }

  protected async add(formDirective: FormGroupDirective): Promise<void> {
    const name = this.addForm.controls.name.value.trim();
    const email = this.addForm.controls.email.value.trim().toLowerCase();
    const problem = this.whyCannotAdd(email);
    if (problem) {
      this.notice.set(null);
      this.error.set(problem);
      return;
    }
    if (await this.run(() => this.administration.addMember(email, name), `${name} è stato aggiunto ai capi.`)) {
      formDirective.resetForm();
    }
  }

  protected unblock(blocked: BlockedEmail): Promise<boolean> {
    return this.run(() => this.administration.unblock(blocked.email), `${blocked.email} sbloccata.`);
  }

  private whyCannotAdd(email: string): string | null {
    if (this.members().some((member) => member.email === email)) {
      return `${email} è già tra i capi.`;
    }
    if (this.pending().some((request) => request.email === email)) {
      return `${email} ha già una richiesta in attesa: approvala dall'elenco.`;
    }
    if (this.blockedEmails().some((blocked) => blocked.email === email)) {
      return `${email} è bloccata: sbloccala prima di aggiungerla.`;
    }
    return null;
  }

  private async load(): Promise<void> {
    try {
      const [pending, members, blockedEmails] = await Promise.all([
        this.requests.list(),
        this.membersService.list(),
        this.administration.listBlocked(),
        this.administration.refreshPendingCount(),
      ]);
      this.pending.set(pending);
      this.members.set(members);
      this.blockedEmails.set(blockedEmails);
    } catch {
      this.error.set('Non è stato possibile caricare i dati. Controlla la connessione e riprova.');
    } finally {
      this.loading.set(false);
    }
  }

  private async run(action: () => Promise<void>, successMessage: string): Promise<boolean> {
    this.busy.set(true);
    this.error.set(null);
    this.notice.set(null);
    let ok = true;
    try {
      await action();
      this.notice.set(successMessage);
    } catch {
      ok = false;
      this.error.set("Operazione non riuscita: forse i dati sono cambiati nel frattempo. L'elenco è stato aggiornato.");
    }
    await this.load();
    this.busy.set(false);
    return ok;
  }
}
