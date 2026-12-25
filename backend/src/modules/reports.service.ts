import { BadRequestException, Injectable } from '@nestjs/common';
import { BedStatus, ExecutionStatus } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service';
import { computeBedDays } from './billing/billing.service';

function parseDateBoundary(input: string, endOfDay: boolean): Date {
  const trimmed = input.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const suffix = endOfDay ? 'T23:59:59.999' : 'T00:00:00.000';
    const d = new Date(`${trimmed}${suffix}`);
    if (Number.isNaN(d.getTime())) {
      throw new BadRequestException(`Некорректная дата: ${input}`);
    }
    return d;
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    throw new BadRequestException(`Некорректная дата: ${input}`);
  }
  return parsed;
}

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview(from?: string, to?: string, departmentId?: string) {
    const now = new Date();
    const defaultFrom = new Date(now.getTime() - 13 * 86_400_000);
    defaultFrom.setHours(0, 0, 0, 0);

    const fromDate = from ? parseDateBoundary(from, false) : defaultFrom;
    const toDate = to ? parseDateBoundary(to, true) : now;

    if (fromDate > toDate) {
      throw new BadRequestException(
        'Дата начала периода не может быть позже даты окончания.',
      );
    }

    const [departments, beds, admissions, prescriptions, executions, invoices, writeOffs] =
      await Promise.all([
        this.prisma.department.findMany({
          where: departmentId ? { id: departmentId } : undefined,
          include: {
            wards: {
              include: { beds: true },
            },
          },
          orderBy: { name: 'asc' },
        }),
        this.prisma.bed.findMany({
          where: departmentId ? { ward: { departmentId } } : undefined,
          select: { status: true },
        }),
        this.prisma.admission.findMany({
          where: {
            departmentId: departmentId || undefined,
            admittedAt: { gte: fromDate, lte: toDate },
          },
          select: {
            id: true,
            status: true,
            admittedAt: true,
            dischargedAt: true,
          },
        }),
        this.prisma.prescription.findMany({
          where: {
            status: { not: 'CANCELLED' },
            startDate: { lte: toDate },
            admission: departmentId ? { departmentId } : undefined,
          },
          select: {
            id: true,
            startDate: true,
            endDate: true,
            scheduledTimes: true,
            frequencyPerDay: true,
            status: true,
          },
        }),
        this.prisma.prescriptionExecution.findMany({
          where: {
            executedAt: { gte: fromDate, lte: toDate },
            prescription: {
              status: { not: 'CANCELLED' },
              admission: departmentId ? { departmentId } : undefined,
            },
          },
          select: { status: true },
        }),
        this.prisma.invoice.findMany({
          where: {
            issuedAt: { gte: fromDate, lte: toDate },
            status: { not: 'CANCELLED' },
            admission: departmentId ? { departmentId } : undefined,
          },
        }),
        this.prisma.materialWriteOff.findMany({
          where: {
            writtenOffAt: { gte: fromDate, lte: toDate },
            admission: departmentId ? { departmentId } : undefined,
          },
          select: { category: true, totalPrice: true },
        }),
      ]);

    const totalBeds = beds.length;
    const occupiedBeds = beds.filter((b) => b.status === BedStatus.OCCUPIED).length;
    const occupancyRate =
      totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0;

    const byDepartment = departments.map((dept) => {
      const deptBeds = dept.wards.flatMap((w) => w.beds);
      const deptOccupied = deptBeds.filter(
        (b) => b.status === BedStatus.OCCUPIED,
      ).length;
      const deptAvailable = deptBeds.filter(
        (b) => b.status === BedStatus.AVAILABLE,
      ).length;
      return {
        departmentId: dept.id,
        code: dept.code,
        name: dept.name,
        totalBeds: deptBeds.length,
        occupiedBeds: deptOccupied,
        availableBeds: deptAvailable,
        occupancyRate:
          deptBeds.length > 0
            ? Math.round((deptOccupied / deptBeds.length) * 100)
            : 0,
      };
    });

    const dailyMap = new Map<string, number>();
    const cursor = new Date(fromDate);
    cursor.setHours(0, 0, 0, 0);
    const endCursor = new Date(toDate);
    endCursor.setHours(0, 0, 0, 0);

    let safety = 0;
    while (cursor <= endCursor && safety < 366) {
      dailyMap.set(toLocalDateKey(cursor), 0);
      cursor.setDate(cursor.getDate() + 1);
      safety += 1;
    }

    for (const adm of admissions) {
      const key = toLocalDateKey(adm.admittedAt);
      if (dailyMap.has(key)) {
        dailyMap.set(key, (dailyMap.get(key) ?? 0) + 1);
      }
    }
    const admissionsByDay = Array.from(dailyMap.entries()).map(([date, count]) => ({
      date,
      admissionsCount: count,
    }));

    const dischargedCount = admissions.filter(
      (a) => a.status === 'DISCHARGED',
    ).length;
    const bedTurnover =
      totalBeds > 0 ? Number((dischargedCount / totalBeds).toFixed(2)) : 0;

    const stayDays = admissions.map((a) =>
      computeBedDays(a.admittedAt, a.dischargedAt ?? now),
    );
    const averageLengthOfStayDays =
      stayDays.length > 0
        ? Number(
            (stayDays.reduce((acc, v) => acc + v, 0) / stayDays.length).toFixed(
              2,
            ),
          )
        : 0;

    // Расчёт плановых назначений, срок которых уже наступил (без отменённых и будущих)
    const effectiveNow = toDate < now ? toDate : now;
    let plannedDueCount = 0;
    for (const rx of prescriptions) {
      const rxStart = rx.startDate > fromDate ? rx.startDate : fromDate;
      const rxEnd = rx.endDate && rx.endDate < effectiveNow ? rx.endDate : effectiveNow;
      if (rxStart > rxEnd) continue;

      const dayCursor = new Date(rxStart);
      dayCursor.setHours(0, 0, 0, 0);
      const endDay = new Date(rxEnd);
      endDay.setHours(0, 0, 0, 0);

      let daysSafety = 0;
      while (dayCursor <= endDay && daysSafety < 366) {
        const times = rx.scheduledTimes.length > 0 ? rx.scheduledTimes : ['09:00'];
        for (const t of times) {
          const [hhStr, mmStr] = t.split(':');
          const hh = Number.parseInt(hhStr ?? '9', 10);
          const mm = Number.parseInt(mmStr ?? '0', 10);
          const slotTime = new Date(dayCursor);
          slotTime.setHours(Number.isNaN(hh) ? 9 : hh, Number.isNaN(mm) ? 0 : mm, 0, 0);
          if (slotTime >= rxStart && slotTime <= rxEnd) {
            plannedDueCount += 1;
          }
        }
        dayCursor.setDate(dayCursor.getDate() + 1);
        daysSafety += 1;
      }
    }

    const doneExecutions = executions.filter(
      (e) => e.status === ExecutionStatus.DONE,
    ).length;
    const totalExecutions = Math.max(plannedDueCount, doneExecutions);
    const prescriptionExecutionRate =
      totalExecutions > 0
        ? Math.min(100, Math.round((doneExecutions / totalExecutions) * 100))
        : 100;

    let bedDayRevenue = 0;
    let servicesRevenue = 0;
    let proceduresRevenue = 0;
    let materialsRevenue = 0;
    for (const inv of invoices) {
      bedDayRevenue += Number(inv.bedDayAmount);
      servicesRevenue += Number(inv.servicesAmount);
      proceduresRevenue += Number(inv.proceduresAmount);
      materialsRevenue += Number(inv.materialsAmount);
    }

    const totalRevenue = Number(
      (
        bedDayRevenue +
        servicesRevenue +
        proceduresRevenue +
        materialsRevenue
      ).toFixed(2),
    );
    const averageRevenuePerCase =
      invoices.length > 0
        ? Number((totalRevenue / invoices.length).toFixed(2))
        : 0;

    const costStructure = writeOffs.reduce<Record<string, number>>((acc, w) => {
      acc[w.category] = Number(
        ((acc[w.category] ?? 0) + Number(w.totalPrice)).toFixed(2),
      );
      return acc;
    }, {});
    const writeOffsTotal = Number(
      writeOffs.reduce((acc, w) => acc + Number(w.totalPrice), 0).toFixed(2),
    );

    return {
      period: {
        from: fromDate.toISOString(),
        to: toDate.toISOString(),
      },
      departmentId: departmentId ?? null,
      beds: {
        totalBeds,
        occupiedBeds,
        occupancyRate,
        bedTurnover,
      },
      byDepartment,
      admissionsByDay,
      clinical: {
        totalAdmissions: admissions.length,
        dischargedCount,
        averageLengthOfStayDays,
        prescriptionExecutionRate,
        totalExecutions,
        doneExecutions,
      },
      financial: {
        invoicesCount: invoices.length,
        bedDayRevenue: Number(bedDayRevenue.toFixed(2)),
        servicesRevenue: Number(servicesRevenue.toFixed(2)),
        proceduresRevenue: Number(proceduresRevenue.toFixed(2)),
        materialsRevenue: Number(materialsRevenue.toFixed(2)),
        writeOffsTotal,
        totalRevenue,
        averageRevenuePerCase,
        costStructure,
      },
    };
  }
}
