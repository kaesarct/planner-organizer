import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { formatDate } from '../core/dates';
import { Report, Reports, reportTitle } from '../core/reports';
import { Session, signedInUser } from '../core/session';
import { DUE_SOON_DAYS, Task, Tasks, isDueSoon, isOverdue } from '../core/tasks';

// Calendario pubblico del Gruppo (scelta dell'utente): l'indirizzo è visibile a chiunque legga il codice.
export const CALENDAR_URL = 'https://calendar.google.com/calendar/u/0/r?cid=trec1agesci@gmail.com';

const LATEST_REPORTS = 3;

@Component({
  selector: 'app-home',
  imports: [RouterLink, MatButtonModule],
  styles: `
    .overdue {
      color: var(--mat-sys-error);
    }
    .reminder {
      padding: 0.75rem 1rem;
      border-radius: 12px;
      border-left: 6px solid var(--brand-red);
      background: color-mix(in srgb, var(--brand-gold) 22%, #ffffff);
    }
  `,
  template: `
    <main class="page">
      <h1>Benvenuto</h1>
      @if (reminder(); as message) {
        <p class="reminder"><strong>{{ message }}</strong></p>
      }
      <a mat-stroked-button [href]="calendarUrl" target="_blank" rel="noopener noreferrer">Calendario</a>

      <section class="card">
        <h2>I miei incarichi aperti</h2>
        @if (tasksError()) {
          <p class="error" role="alert">Non è stato possibile caricare gli incarichi. Controlla la connessione e riprova.</p>
        } @else if (tasks(); as list) {
          <ul class="people">
            @for (task of list; track task.id) {
              <li>
                <span>
                  <a [routerLink]="['/incarichi', task.id]">{{ task.title }}</a>
                  @if (task.dueDate) {
                    <br /><small [class.overdue]="overdue(task)">entro il {{ format(task.dueDate) }}@if (overdue(task)) { (scaduto)}</small>
                  }
                </span>
              </li>
            } @empty {
              <li>Nessun incarico aperto.</li>
            }
          </ul>
        }
        <p><a routerLink="/incarichi">Tutti gli incarichi →</a></p>
      </section>

      <section class="card">
        <h2>Ultimi resoconti</h2>
        @if (reportsError()) {
          <p class="error" role="alert">Non è stato possibile caricare i resoconti. Controlla la connessione e riprova.</p>
        } @else if (reports(); as list) {
          <ul class="people">
            @for (report of list; track report.id) {
              <li>
                <a [routerLink]="['/resoconti', report.id]">{{ title(report) }}</a>
              </li>
            } @empty {
              <li>Nessun resoconto.</li>
            }
          </ul>
        }
        <p><a routerLink="/resoconti">Tutti i resoconti →</a></p>
      </section>
    </main>
  `,
})
export class Home implements OnInit {
  private readonly session = inject(Session);
  private readonly tasksService = inject(Tasks);
  private readonly reportsService = inject(Reports);

  protected readonly calendarUrl = CALENDAR_URL;
  protected readonly me = computed(() => signedInUser(this.session.state()).email);
  protected readonly tasks = signal<Task[] | null>(null);
  protected readonly reports = signal<Report[] | null>(null);
  protected readonly tasksError = signal(false);
  protected readonly reportsError = signal(false);

  protected readonly reminder = computed(() => {
    const tasks = this.tasks() ?? [];
    const overdue = tasks.filter((task) => isOverdue(task)).length;
    const dueSoon = tasks.filter((task) => isDueSoon(task)).length;
    const parts = [
      overdue ? `${overdue} ${overdue === 1 ? 'incarico scaduto' : 'incarichi scaduti'}` : '',
      dueSoon ? `${dueSoon} ${dueSoon === 1 ? 'incarico' : 'incarichi'} in scadenza nei prossimi ${DUE_SOON_DAYS} giorni` : '',
    ].filter(Boolean);
    return parts.length ? `Hai ${parts.join(' e ')}.` : null;
  });

  async ngOnInit(): Promise<void> {
    await Promise.all([this.loadTasks(), this.loadReports()]);
  }

  protected title(report: Report): string {
    return reportTitle(report);
  }

  protected format(date: Date): string | null {
    return formatDate(date);
  }

  protected overdue(task: Task): boolean {
    return isOverdue(task);
  }

  private async loadTasks(): Promise<void> {
    try {
      this.tasks.set((await this.tasksService.listMine(this.me())).filter((task) => task.status !== 'done'));
    } catch {
      this.tasksError.set(true);
    }
  }

  private async loadReports(): Promise<void> {
    try {
      this.reports.set(await this.reportsService.latest(LATEST_REPORTS));
    } catch {
      this.reportsError.set(true);
    }
  }
}
