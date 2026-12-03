import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { dayFromInput, dayToInput, todayInput } from '../core/dates';
import { MAX_BODY_LENGTH, MEETING_TYPES, MeetingType, ReportInput, Reports } from '../core/reports';
import { Session, signedInUser } from '../core/session';

@Component({
  selector: 'app-report-form',
  imports: [ReactiveFormsModule, RouterLink, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  template: `
    <main class="page">
      <p>
        @if (id) {
          <a [routerLink]="['/resoconti', id]">← Resoconto</a>
        } @else {
          <a routerLink="/resoconti">← Resoconti</a>
        }
      </p>
      <h1>{{ id ? 'Modifica resoconto' : 'Nuovo resoconto' }}</h1>

      @if (error(); as message) {
        <p class="error" role="alert">{{ message }}</p>
      }

      @if (notFound()) {
        <p>Questo resoconto non esiste più: forse è stato eliminato.</p>
      } @else if (!loading()) {
        <form [formGroup]="form" (ngSubmit)="save()">
          <mat-form-field appearance="outline">
            <mat-label>Data della riunione</mat-label>
            <input matInput type="date" formControlName="date" required />
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Riunione</mat-label>
            <mat-select formControlName="meetingType">
              @for (type of meetingTypes; track type.value) {
                <mat-option [value]="type.value">{{ type.label }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
          <p id="privacy"><strong>Non scrivere dati sanitari o informazioni personali dei ragazzi.</strong></p>
          <mat-form-field appearance="outline">
            <mat-label>Resoconto</mat-label>
            <textarea
              matInput
              rows="12"
              [attr.maxlength]="maxBodyLength"
              formControlName="body"
              aria-describedby="privacy"
              required
            ></textarea>
          </mat-form-field>
          <button mat-flat-button type="submit" [disabled]="busy() || form.invalid">
            {{ id ? 'Salva modifiche' : 'Salva resoconto' }}
          </button>
        </form>
      }
    </main>
  `,
})
export class ReportForm implements OnInit {
  private readonly session = inject(Session);
  private readonly reportsService = inject(Reports);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly id = this.route.snapshot.paramMap.get('id');
  protected readonly meetingTypes = MEETING_TYPES;
  protected readonly maxBodyLength = MAX_BODY_LENGTH;
  protected readonly me = computed(() => signedInUser(this.session.state()).email);
  protected readonly loading = signal(true);
  protected readonly notFound = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = new FormGroup({
    date: new FormControl(todayInput(), { nonNullable: true, validators: [Validators.required] }),
    meetingType: new FormControl<MeetingType>('coca', { nonNullable: true }),
    body: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(MAX_BODY_LENGTH), Validators.pattern(/\S/)],
    }),
  });

  async ngOnInit(): Promise<void> {
    if (this.id) {
      try {
        const report = await this.reportsService.get(this.id);
        this.notFound.set(report === null);
        if (report) {
          this.form.setValue({ date: dayToInput(report.date), meetingType: report.meetingType, body: report.body });
        }
      } catch {
        this.error.set('Non è stato possibile caricare il resoconto. Controlla la connessione e riprova.');
      }
    }
    this.loading.set(false);
  }

  protected async save(): Promise<void> {
    const value = this.form.getRawValue();
    const input: ReportInput = {
      date: dayFromInput(value.date)!,
      meetingType: value.meetingType,
      body: value.body.trim(),
    };
    this.busy.set(true);
    this.error.set(null);
    try {
      if (this.id) {
        await this.reportsService.update(this.id, input, this.me());
        await this.router.navigate(['/resoconti', this.id], { state: { notice: 'Modifiche salvate.' } });
      } else {
        const id = await this.reportsService.create(input, this.me());
        await this.router.navigate(['/resoconti', id], { state: { notice: 'Resoconto salvato.' } });
      }
    } catch {
      this.error.set('Salvataggio non riuscito: controlla la connessione, o forse il resoconto è stato eliminato nel frattempo.');
    } finally {
      this.busy.set(false);
    }
  }
}
