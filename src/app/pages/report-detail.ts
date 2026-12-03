import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { formatDate } from '../core/dates';
import { Member, Members, nameOf } from '../core/members';
import { takeNotice } from '../core/notice';
import { Report, Reports, reportTitle } from '../core/reports';
import { Session, signedInUser } from '../core/session';
import { share } from '../core/share';
import { TASK_STATUSES, Task, Tasks } from '../core/tasks';

@Component({
  selector: 'app-report-detail',
  imports: [RouterLink, MatButtonModule],
  styles: `
    .body {
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
    }
  `,
  template: `
    <main class="page">
      <p><a routerLink="/resoconti">← Resoconti</a></p>

      @if (error(); as message) {
        <p class="error" role="alert">{{ message }}</p>
      }
      @if (notice(); as message) {
        <p role="status">{{ message }}</p>
      }

      @if (notFound()) {
        <h1>Resoconto</h1>
        <p>Questo resoconto non esiste più: forse è stato eliminato.</p>
      } @else if (report(); as current) {
        <h1>{{ title(current) }}</h1>
        <p class="body">{{ current.body }}</p>
        <p>
          <small>
            Scritto da {{ name(current.createdBy) }} il {{ format(current.createdAt) }} · ultima modifica di
            {{ name(current.updatedBy) }} il {{ format(current.updatedAt) }}
          </small>
        </p>
        <div class="actions">
          <a mat-stroked-button [routerLink]="['/resoconti', current.id, 'modifica']">Modifica</a>
          <button mat-stroked-button type="button" (click)="shareReport(current)">Condividi</button>
          @if (canDelete()) {
            <button mat-button type="button" [disabled]="busy()" (click)="remove()">Elimina</button>
          }
        </div>

        <h2>Incarichi emersi</h2>
        <a mat-flat-button routerLink="/incarichi/nuovo" [queryParams]="{ resoconto: current.id }">Aggiungi incarico</a>
        <ul class="people">
          @for (task of tasks(); track task.id) {
            <li>
              <a [routerLink]="['/incarichi', task.id]">{{ task.title }}</a>
              <small>{{ statusLabel(task) }}</small>
            </li>
          } @empty {
            <li>Nessun incarico collegato.</li>
          }
        </ul>
      }
    </main>
  `,
})
export class ReportDetail implements OnInit {
  private readonly session = inject(Session);
  private readonly reportsService = inject(Reports);
  private readonly tasksService = inject(Tasks);
  private readonly membersService = inject(Members);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  private readonly id = this.route.snapshot.paramMap.get('id')!;
  protected readonly user = computed(() => signedInUser(this.session.state()));
  protected readonly report = signal<Report | null>(null);
  protected readonly tasks = signal<Task[]>([]);
  protected readonly members = signal<Member[]>([]);
  protected readonly notFound = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly notice = signal<string | null>(null);

  protected readonly canDelete = computed(() => {
    const report = this.report();
    const user = this.user();
    return report !== null && (report.createdBy === user.email || user.isAdmin);
  });

  async ngOnInit(): Promise<void> {
    this.notice.set(takeNotice());
    try {
      const [report, tasks, members] = await Promise.all([
        this.reportsService.get(this.id),
        this.tasksService.listForReport(this.id),
        // Senza elenco dei capi si vedono le email al posto dei nomi.
        this.membersService.list().catch(() => []),
      ]);
      this.report.set(report);
      this.notFound.set(report === null);
      this.tasks.set(tasks);
      this.members.set(members);
    } catch {
      this.error.set('Non è stato possibile caricare il resoconto. Controlla la connessione e riprova.');
    }
  }

  protected title(report: Report): string {
    return reportTitle(report);
  }

  protected name(email: string): string {
    return nameOf(this.members(), email);
  }

  protected format(date: Date | null): string {
    return formatDate(date) ?? '';
  }

  protected statusLabel(task: Task): string {
    return TASK_STATUSES.find((status) => status.value === task.status)!.label;
  }

  protected shareReport(report: Report): Promise<void> {
    return share(`Resoconto ${reportTitle(report)}:`, `/resoconti/${report.id}`);
  }

  protected async remove(): Promise<void> {
    const report = this.report()!;
    if (!confirm(`Eliminare il resoconto «${reportTitle(report)}»? Gli incarichi collegati restano. Non si potrà recuperare.`)) {
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    try {
      await this.reportsService.remove(report.id);
      await this.router.navigateByUrl('/resoconti');
    } catch {
      this.error.set('Eliminazione non riuscita. Controlla la connessione e riprova.');
    } finally {
      this.busy.set(false);
    }
  }
}
