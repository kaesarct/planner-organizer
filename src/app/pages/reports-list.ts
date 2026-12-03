import { Component, OnInit, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { Report, Reports, reportTitle } from '../core/reports';

@Component({
  selector: 'app-reports-list',
  imports: [RouterLink, MatButtonModule],
  template: `
    <main class="page">
      <h1>Resoconti</h1>
      <a mat-flat-button routerLink="/resoconti/nuovo">Nuovo resoconto</a>

      @if (error(); as message) {
        <p class="error" role="alert">{{ message }}</p>
      }

      @if (!loading()) {
        <ul class="people">
          @for (report of reports(); track report.id) {
            <li>
              <a [routerLink]="['/resoconti', report.id]">{{ title(report) }}</a>
            </li>
          } @empty {
            <li>Nessun resoconto.</li>
          }
        </ul>
      }
    </main>
  `,
})
export class ReportsList implements OnInit {
  private readonly reportsService = inject(Reports);

  protected readonly reports = signal<Report[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  async ngOnInit(): Promise<void> {
    try {
      this.reports.set(await this.reportsService.list());
    } catch {
      this.error.set('Non è stato possibile caricare i resoconti. Controlla la connessione e riprova.');
    } finally {
      this.loading.set(false);
    }
  }

  protected title(report: Report): string {
    return reportTitle(report);
  }
}
