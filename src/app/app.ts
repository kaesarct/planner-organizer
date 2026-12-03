import { Component, computed, effect, inject, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatToolbarModule } from '@angular/material/toolbar';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { Administration } from './core/administration';
import { Session } from './core/session';

@Component({
  imports: [RouterOutlet, RouterLink, MatToolbarModule, MatButtonModule, MatMenuModule, MatProgressBarModule],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  private readonly administration = inject(Administration);

  protected readonly state = this.session.state;
  protected readonly signedIn = computed(() => {
    const status = this.state().status;
    return status === 'member' || status === 'not-invited';
  });
  protected readonly isAdmin = computed(() => {
    const state = this.state();
    return (state.status === 'member' || state.status === 'not-invited') && state.isAdmin;
  });
  protected readonly pendingCount = this.administration.pendingCount;
  protected readonly links = computed(() => {
    const links: { path: string; label: string }[] = [];
    if (this.state().status === 'member') {
      links.push({ path: '/resoconti', label: 'Resoconti' }, { path: '/incarichi', label: 'Incarichi' });
    }
    if (this.isAdmin()) {
      const pending = this.pendingCount();
      links.push({ path: '/admin', label: pending > 0 ? `Amministrazione (${pending})` : 'Amministrazione' });
    }
    return links;
  });

  constructor() {
    effect(() => {
      if (this.isAdmin()) {
        // Il contatore è solo un promemoria: se la lettura fallisce resta l'ultimo valore e la pagina admin mostra i dati veri.
        untracked(() => this.administration.refreshPendingCount().catch(() => undefined));
      }
    });
  }

  protected async signOut(): Promise<void> {
    await this.session.signOut();
    await this.router.navigateByUrl('/accesso');
  }

  protected reload(): void {
    location.reload();
  }
}
