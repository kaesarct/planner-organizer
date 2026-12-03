import { dayFromInput } from './dates';
import { Report, reportTitle, sortByDate } from './reports';

function report(id: string, date: string, createdAt: string): Report {
  return {
    id,
    date: dayFromInput(date)!,
    meetingType: 'coca',
    body: 'Testo',
    createdBy: 'capo@example.com',
    createdAt: new Date(createdAt),
    updatedBy: 'capo@example.com',
    updatedAt: new Date(createdAt),
  };
}

describe('reports', () => {
  it('il titolo è tipo di riunione e data in italiano', () => {
    expect(reportTitle({ date: dayFromInput('2026-12-01')!, meetingType: 'consiglio', body: 'x' })).toBe(
      'Consiglio di Gruppo — 01/12/2026',
    );
  });

  it("ordina dalla riunione più recente; a parità di data, prima l'ultimo scritto", () => {
    const sorted = sortByDate([
      report('vecchia', '2026-10-01', '2026-10-01T20:00:00Z'),
      report('stesso-giorno-prima', '2026-12-01', '2026-12-01T20:00:00Z'),
      report('stesso-giorno-dopo', '2026-12-01', '2026-12-01T21:00:00Z'),
    ]);
    expect(sorted.map((r) => r.id)).toEqual(['stesso-giorno-dopo', 'stesso-giorno-prima', 'vecchia']);
  });
});
