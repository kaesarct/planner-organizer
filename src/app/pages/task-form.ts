import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { dayFromInput, dayToInput, formatDate } from '../core/dates';
import { Member, Members, nameOf } from '../core/members';
import { takeNotice } from '../core/notice';
import { Reports } from '../core/reports';
import { Session, signedInUser } from '../core/session';
import { share } from '../core/share';
import {
  MAX_ASSIGNEES,
  TASK_STATUSES,
  Task,
  TaskInput,
  TaskStatus,
  Tasks,
} from '../core/tasks';

@Component({
  selector: 'app-task-form',
  imports: [ReactiveFormsModule, RouterLink, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  template: `
    <main class="page">
      <p><a routerLink="/incarichi">← Incarichi</a></p>
      <h1>{{ id ? 'Incarico' : 'Nuovo incarico' }}</h1>

      @if (error(); as message) {
        <p class="error" role="alert">{{ message }}</p>
      }
      @if (notice(); as message) {
        <p role="status">{{ message }}</p>
      }

      @if (notFound()) {
        <p>Questo incarico non esiste più: forse è stato eliminato.</p>
      } @else if (!loading()) {
        @if (reportGone()) {
          <p>
            @if (task()) {
              Nato da un resoconto che è stato eliminato.
            } @else {
              Il resoconto indicato non esiste più: l'incarico verrà creato senza collegamento.
            }
          </p>
        } @else if (reportId(); as report) {
          <p>Nato dal <a [routerLink]="['/resoconti', report]">resoconto della riunione</a>.</p>
        }

        <p id="privacy"><strong>Non scrivere dati sanitari o informazioni personali dei ragazzi: il titolo può essere condiviso su WhatsApp.</strong></p>
        <form [formGroup]="form" (ngSubmit)="save()">
          <mat-form-field appearance="outline">
            <mat-label>Titolo</mat-label>
            <input matInput maxlength="120" formControlName="title" aria-describedby="privacy" required />
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Descrizione (facoltativa)</mat-label>
            <textarea matInput rows="4" maxlength="2000" formControlName="description"></textarea>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Responsabili</mat-label>
            <mat-select formControlName="assignees" multiple required>
              @for (person of people(); track person.email) {
                <mat-option [value]="person.email">{{ person.name }}</mat-option>
              }
            </mat-select>
            @if (form.controls.assignees.hasError('maxlength')) {
              <mat-error>Al massimo {{ maxAssignees }} responsabili.</mat-error>
            }
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Scadenza (facoltativa)</mat-label>
            <input matInput type="date" formControlName="dueDate" />
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Stato</mat-label>
            <mat-select formControlName="status">
              @for (status of statuses; track status.value) {
                <mat-option [value]="status.value">{{ status.label }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
          <button mat-flat-button type="submit" [disabled]="busy() || form.invalid">
            {{ task() ? 'Salva modifiche' : 'Crea incarico' }}
          </button>
        </form>

        @if (task(); as current) {
          <p>
            <small>
              Creato da {{ name(current.createdBy) }} il {{ format(current.createdAt) }} · ultima modifica di
              {{ name(current.updatedBy) }} il {{ format(current.updatedAt) }}
            </small>
          </p>
          <button mat-stroked-button type="button" (click)="shareTask(current)">Condividi</button>
          @if (canDelete()) {
            <button mat-button type="button" [disabled]="busy()" (click)="remove()">Elimina</button>
          }
        }
      }
    </main>
  `,
})
export class TaskForm implements OnInit {
  private readonly session = inject(Session);
  private readonly tasksService = inject(Tasks);
  private readonly membersService = inject(Members);
  private readonly reportsService = inject(Reports);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly id = this.route.snapshot.paramMap.get('id');
  protected readonly statuses = TASK_STATUSES;
  protected readonly maxAssignees = MAX_ASSIGNEES;
  protected readonly user = computed(() => signedInUser(this.session.state()));
  protected readonly task = signal<Task | null>(null);
  protected readonly members = signal<Member[]>([]);
  protected readonly reportId = signal<string | null>(null);
  protected readonly reportGone = signal(false);
  protected readonly loading = signal(true);
  protected readonly notFound = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly notice = signal<string | null>(null);

  // Chi è già responsabile ma non è più tra i capi resta selezionabile, così lo si può togliere.
  protected readonly people = computed(() => {
    const assigned = this.task()?.assignees ?? [];
    const former = assigned
      .filter((email) => !this.members().some((member) => member.email === email))
      .map((email) => ({ email, name: email }));
    return [...this.members(), ...former];
  });

  protected readonly canDelete = computed(() => {
    const task = this.task();
    const user = this.user();
    return task !== null && (task.createdBy === user.email || user.isAdmin);
  });

  protected readonly form = new FormGroup({
    title: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(120), Validators.pattern(/\S/)],
    }),
    description: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(2000)] }),
    assignees: new FormControl<string[]>([], {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(MAX_ASSIGNEES)],
    }),
    dueDate: new FormControl('', { nonNullable: true }),
    status: new FormControl<TaskStatus>('todo', { nonNullable: true }),
  });

  async ngOnInit(): Promise<void> {
    this.notice.set(takeNotice());
    try {
      const [members, task] = await Promise.all([
        this.membersService.list(),
        this.id ? this.tasksService.get(this.id) : Promise.resolve(null),
      ]);
      this.members.set(members);
      if (this.id) {
        this.show(task);
        if (task?.reportId) {
          this.reportGone.set((await this.reportsService.get(task.reportId)) === null);
        }
      } else {
        this.form.controls.assignees.setValue([this.user().email]);
        await this.linkReport(this.route.snapshot.queryParamMap.get('resoconto'));
      }
    } catch {
      this.error.set('Non è stato possibile caricare i dati. Controlla la connessione e riprova.');
    } finally {
      this.loading.set(false);
    }
  }

  protected name(email: string): string {
    return nameOf(this.members(), email);
  }

  protected format(date: Date | null): string {
    return formatDate(date) ?? '';
  }

  protected async save(): Promise<void> {
    const value = this.form.getRawValue();
    const input: TaskInput = {
      title: value.title.trim(),
      description: value.description.trim(),
      assignees: value.assignees,
      dueDate: dayFromInput(value.dueDate),
      status: value.status,
    };
    this.busy.set(true);
    this.error.set(null);
    this.notice.set(null);
    try {
      const current = this.task();
      if (current) {
        await this.tasksService.update(current.id, input, this.user().email);
        this.notice.set('Modifiche salvate.');
        await this.refresh(current.id);
      } else {
        const id = await this.tasksService.create(input, this.reportId(), this.user().email);
        await this.router.navigate(['/incarichi', id], { state: { notice: 'Incarico creato.' } });
      }
    } catch {
      this.error.set('Salvataggio non riuscito: controlla la connessione, o forse l\'incarico è stato eliminato nel frattempo.');
    } finally {
      this.busy.set(false);
    }
  }

  protected shareTask(task: Task): Promise<void> {
    return share(`Incarico: ${task.title}:`, `/incarichi/${task.id}`);
  }

  protected async remove(): Promise<void> {
    const task = this.task()!;
    if (!confirm(`Eliminare l'incarico «${task.title}»? Non si potrà recuperare.`)) {
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    try {
      await this.tasksService.remove(task.id);
      await this.router.navigateByUrl('/incarichi');
    } catch {
      this.error.set('Eliminazione non riuscita. Controlla la connessione e riprova.');
    } finally {
      this.busy.set(false);
    }
  }

  // Le regole accettano solo id di resoconti esistenti: un link sbagliato o vecchio non deve bloccare il salvataggio.
  private async linkReport(reportId: string | null): Promise<void> {
    if (!reportId) {
      return;
    }
    const exists = /^[A-Za-z0-9]{1,40}$/.test(reportId) && (await this.reportsService.get(reportId)) !== null;
    this.reportId.set(exists ? reportId : null);
    this.reportGone.set(!exists);
  }

  private async refresh(id: string): Promise<void> {
    try {
      this.show(await this.tasksService.get(id));
    } catch {
      // Le modifiche sono salvate: si vedranno ricaricando la pagina.
    }
  }

  private show(task: Task | null): void {
    this.task.set(task);
    this.notFound.set(task === null);
    if (task) {
      this.reportId.set(task.reportId);
      this.form.setValue({
        title: task.title,
        description: task.description,
        assignees: task.assignees,
        dueDate: dayToInput(task.dueDate),
        status: task.status,
      });
    }
  }
}
