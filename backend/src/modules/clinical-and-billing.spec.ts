import { computeBedDays } from './billing/billing.service';
import { evaluateVitalAlerts } from './observations/observations.service';

describe('Clinical observation thresholds', () => {
  it('returns no alerts for normal vital signs', () => {
    const alerts = evaluateVitalAlerts({
      admissionId: 'adm-1',
      temperature: 36.6,
      systolicBp: 120,
      diastolicBp: 80,
      heartRate: 72,
      spo2: 98,
    });
    expect(alerts).toEqual([]);
  });

  it('detects fever, tachycardia, hypotension, and low SpO2', () => {
    const alerts = evaluateVitalAlerts({
      admissionId: 'adm-1',
      temperature: 38.7,
      systolicBp: 85,
      diastolicBp: 55,
      heartRate: 124,
      spo2: 91,
    });
    expect(alerts.length).toBe(4);
    expect(alerts.some((a) => a.includes('38.7'))).toBe(true);
    expect(alerts.some((a) => a.includes('SpO2 91%'))).toBe(true);
  });
});

describe('Billing bed-days calculation', () => {
  it('charges minimum 1 bed-day for same-day admission and discharge', () => {
    const start = new Date('2026-12-24T09:00:00Z');
    const end = new Date('2026-12-24T15:00:00Z');
    expect(computeBedDays(start, end)).toBe(1);
  });

  it('rounds up partial days across multiple days', () => {
    const start = new Date('2026-12-24T09:00:00Z');
    const end = new Date('2026-12-26T12:00:00Z');
    expect(computeBedDays(start, end)).toBe(3);
  });

  it('uses custom thresholds when provided to evaluateVitalAlerts', () => {
    const custom = {
      tempHigh: 37.2,
      tempLow: 35.4,
      sbpHigh: 140,
      sbpLow: 90,
      dbpHigh: 90,
      hrHigh: 100,
      hrLow: 50,
      spo2Low: 95,
    };
    const alerts = evaluateVitalAlerts(
      { admissionId: 'adm-1', temperature: 37.5, spo2: 94 },
      custom,
    );
    expect(alerts.length).toBe(2);
  });
});
