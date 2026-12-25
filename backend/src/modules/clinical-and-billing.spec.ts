import { ConflictException } from '@nestjs/common';
import { InvoiceStatus } from '@prisma/client';
import { BillingService, computeBedDays } from './billing/billing.service';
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

  it('prevents duplicate ISSUED/PAID invoices on concurrent requests and allows re-issue after CANCELLED', async () => {
    const invoicesStore: Array<{ id: string; status: InvoiceStatus; invoiceNumber: string }> = [];
    let lockBusy = false;

    const prisma = {
      admission: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'adm-1',
          admittedAt: new Date('2026-12-24T09:00:00Z'),
          dischargedAt: new Date('2026-12-24T15:00:00Z'),
          bedDailyRate: 3500,
          materialWriteOffs: [],
        }),
      },
      $transaction: jest.fn(async (cb: (tx: unknown) => Promise<unknown>) => {
        while (lockBusy) {
          await new Promise((r) => setTimeout(r, 5));
        }
        lockBusy = true;
        try {
          const tx = {
            $executeRaw: jest.fn().mockResolvedValue(1),
            invoice: {
              findFirst: jest.fn().mockImplementation(async ({ where }: { where: { status: { in: InvoiceStatus[] } } }) =>
                invoicesStore.find((inv) => where.status.in.includes(inv.status)) ?? null,
              ),
              create: jest.fn().mockImplementation(async ({ data }: { data: { invoiceNumber: string; status: InvoiceStatus } }) => {
                const created = { id: `inv-${invoicesStore.length + 1}`, ...data };
                invoicesStore.push(created);
                return created;
              }),
            },
          };
          return await cb(tx);
        } finally {
          lockBusy = false;
        }
      }),
    };

    const audit = { record: jest.fn().mockResolvedValue(undefined) };
    const service = new BillingService(prisma as never, audit as never);

    // Two concurrent requests -> strictly 1 fulfilled and 1 ConflictException
    const results = await Promise.allSettled([
      service.calculateAndIssueInvoice('adm-1', 'u-1', 'r@dch.local'),
      service.calculateAndIssueInvoice('adm-1', 'u-1', 'r@dch.local'),
    ]);
    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');
    expect(fulfilled.length).toBe(1);
    expect(rejected.length).toBe(1);
    expect((rejected[0] as PromiseRejectedResult).reason).toBeInstanceOf(ConflictException);

    // Cancel existing invoice and re-issue -> succeeds
    invoicesStore[0].status = InvoiceStatus.CANCELLED;
    const reissued = await service.calculateAndIssueInvoice('adm-1', 'u-1', 'r@dch.local');
    expect(reissued.status).toBe(InvoiceStatus.ISSUED);
    expect(invoicesStore.length).toBe(2);
  });
});
