import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { formatDate } from '../core/dates';
import { Member, Members, nameOf } from '../core/members';
import { Session, signedInUser } from '../core/session';
import { TASK_STATUSES, Task, TaskStatus, Tasks, isOverdue } from '../core/tasks';

type View = 'mine' | 'all';

const FILTERS: { value: string; label: string; statuses: TaskStatus[] }[] = [
  { value: 'open', label: 'Aperti', statuses: ['todo', 'doing'] },
  { value: 'todo', label: 'Da fare', statuses: ['todo'] },
  { value: 'doing', label: 'In corso', statuses: ['doing'] },
  { value: 'done', label: 'Fatti', statuses: ['done'] },
];

@Component({
  selector: 'app-tasks-list',
  imports: [RouterLink, MatButtonModule, MatButtonToggleModule, MatFormFieldModule, MatSelectModule],
  styles: `
    .filters {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 1rem;
      margin: 1rem 0 0;
    }
    .filters mat-form-field,
    .status {
      display: inline-block;
      width: 10rem;
    }
    .overdue {
      color: var(--mat-sys-error);
    }
  `,
  template: `
    <main class="page">
      <h1>Incarichi</h1>
      <a mat-flat-button routerLink="/incarichi/nuovo">Nuovo incarico</a>

      <div class="filters">
        <mat-button-toggle-group [value]="view()" (change)="setView($event.value)" aria-label="Quali incarichi">
          <mat-button-toggle value="mine">I miei</mat-button-toggle>
          <mat-button-toggle value="all">Tutti</mat-button-toggle>
        </mat-button-toggle-group>
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>Stato</mat-label>
          <mat-select [value]="filter()" (selectionChange)="setFilter($event.value)">
            @for (option of filters; track option.value) {
              <mat-option [value]="option.value">{{ option.label }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
      </div>

      @if (error(); as message) {
        <p class="error" role="alert">{{ message }}</p>
      }
      @if (notice(); as message) {
        <p role="status">{{ message }}</p>
      }

      @if (!loading()) {
        <ul class="people">
          @for (task of tasks(); track task.id) {
            <li>
              <span>
                <a [routerLink]="['/incarichi', task.id]"><strong>{{ task.title }}</strong></a><br />
                <small>
                  {{ assigneeNames(task) }}
                  @if (task.dueDate) {
                    · <span [class.overdue]="overdue(task)">entro il {{ format(task.dueDate) }}@if (overdue(task)) { (scaduto)}</span>
                  }
                </small>
              </span>
              <mat-form-field appearance="outline" class="status" subscriptSizing="dynamic">
                <mat-select [attr.aria-label]="'Stato di ' + task.title" [value]="task.status" [disabled]="busy()" (selectionChange)="changeStatus(task, $event.value)">
                  @for (status of statuses; track status.value) {
                    <mat-option [value]="status.value">{{ status.label }}</mat-option>
                  }
                </mat-select>
              </mat-form-field>
            </li>
          } @empty {
            <li>Nessun incarico.</li>
          }
        </ul>
      }
    </main>
  `,
})
export class TasksList implements OnInit {
  private readonly session = inject(Session);
  private readonly tasksService = inject(Tasks);
  private readonly membersService = inject(Members);

  protected readonly filters = FILTERS;
  protected readonly statuses = TASK_STATUSES;
  protected readonly me = computed(() => signedInUser(this.session.state()).email);
  protected readonly view = signal<View>('mine');
  protected readonly filter = signal('open');
  protected readonly tasks = signal<Task[]>([]);
  protected readonly members = signal<Member[]>([]);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly notice = signal<string | null>(null);

  async ngOnInit(): Promise<void> {
    try {
      this.members.set(await this.membersService.list());
    } catch {
      // Senza elenco dei capi si vedono le email al posto dei nomi.
    }
    await this.load();
  }

  protected setView(view: View): Promise<void> {
    this.view.set(view);
    return this.reload();
  }

  protected setFilter(filter: string): Promise<void> {
    this.filter.set(filter);
    return this.reload();
  }

  private reload(): Promise<void> {
    this.error.set(null);
    this.notice.set(null);
    return this.load();
  }

  protected assigneeNames(task: Task): string {
    return task.assignees.map((email) => nameOf(this.members(), email)).join(', ');
  }

  protected format(date: Date): string | null {
    return formatDate(date);
  }

  protected overdue(task: Task): boolean {
    return isOverdue(task);
  }

  protected async changeStatus(task: Task, status: TaskStatus): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    this.notice.set(null);
    try {
      await this.tasksService.setStatus(task.id, status, this.me());
      this.notice.set(`«${task.title}»: ${TASK_STATUSES.find((s) => s.value === status)!.label.toLowerCase()}.`);
    } catch {
      this.error.set("Non è stato possibile cambiare lo stato: forse l'incarico è stato eliminato. L'elenco è stato aggiornato.");
    }
    await this.load();
    this.busy.set(false);
  }

  private async load(): Promise<void> {
    const statuses = FILTERS.find((option) => option.value === this.filter())!.statuses;
    try {
      const tasks =
        this.view() === 'mine'
          ? (await this.tasksService.listMine(this.me())).filter((task) => statuses.includes(task.status))
          : await this.tasksService.list(statuses);
      this.tasks.set(tasks);
    } catch {
      this.error.set('Non è stato possibile caricare gli incarichi. Controlla la connessione e riprova.');
    } finally {
      this.loading.set(false);
    }
  }
}
