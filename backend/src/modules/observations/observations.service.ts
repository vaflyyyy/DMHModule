import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AdmissionStatus } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import type { AccessTokenPayload } from '../../common/security/token.util';
import { AuditService } from '../audit/audit.service';
import type {
  CreateObservationDto,
  UpdateVitalThresholdsDto,
} from './dto/observation.dto';

export interface VitalAlertThresholds {
  tempHigh: number;
  tempLow: number;
  sbpHigh: number;
  sbpLow: number;
  dbpHigh: number;
  hrHigh: number;
  hrLow: number;
  spo2Low: number;
}

export const DOCUMENTED_DEFAULT_THRESHOLDS: VitalAlertThresholds = {
  tempHigh: 38.0,
  tempLow: 35.4,
  sbpHigh: 160,
  sbpLow: 89,
  dbpHigh: 100,
  hrHigh: 115,
  hrLow: 49,
  spo2Low: 93,
};

export const VITAL_ALERT_DISCLAIMER =
  'Автоматическое техническое оповещение о выходе показателя за настроенный порог. Не является медицинским диагнозом.';

export function evaluateVitalAlerts(
  dto: CreateObservationDto,
  thresholds: VitalAlertThresholds = DOCUMENTED_DEFAULT_THRESHOLDS,
): string[] {
  const reasons: string[] = [];

  if (dto.temperature !== undefined) {
    if (dto.temperature >= thresholds.tempHigh) {
      reasons.push(`Повышенная температура (${dto.temperature.toFixed(1)} °C)`);
    } else if (dto.temperature <= thresholds.tempLow) {
      reasons.push(`Пониженная температура (${dto.temperature.toFixed(1)} °C)`);
    }
  }

  if (dto.systolicBp !== undefined) {
    if (dto.systolicBp >= thresholds.sbpHigh) {
      reasons.push(`Высокое САД (${dto.systolicBp} мм рт. ст.)`);
    } else if (dto.systolicBp <= thresholds.sbpLow) {
      reasons.push(`Гипотензия (САД ${dto.systolicBp} мм рт. ст.)`);
    }
  }

  if (dto.diastolicBp !== undefined && dto.diastolicBp >= thresholds.dbpHigh) {
    reasons.push(`Высокое ДАД (${dto.diastolicBp} мм рт. ст.)`);
  }

  if (dto.heartRate !== undefined) {
    if (dto.heartRate >= thresholds.hrHigh) {
      reasons.push(`Тахикардия (ЧСС ${dto.heartRate} уд/мин)`);
    } else if (dto.heartRate <= thresholds.hrLow) {
      reasons.push(`Брадикардия (ЧСС ${dto.heartRate} уд/мин)`);
    }
  }

  if (dto.spo2 !== undefined && dto.spo2 <= thresholds.spo2Low) {
    reasons.push(`Снижение сатурации (SpO2 ${dto.spo2}%)`);
  }

  return reasons;
}

@Injectable()
export class ObservationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async getThresholds() {
    const record = await this.prisma.vitalAlertSettings.findUnique({
      where: { id: 'default' },
    });

    if (!record) {
      return {
        configured: false,
        disclaimer: VITAL_ALERT_DISCLAIMER,
        thresholds: { ...DOCUMENTED_DEFAULT_THRESHOLDS },
        updatedAt: null,
      };
    }

    return {
      configured: true,
      disclaimer: VITAL_ALERT_DISCLAIMER,
      thresholds: {
        tempHigh: Number(record.tempHigh),
        tempLow: Number(record.tempLow),
        sbpHigh: record.sbpHigh,
        sbpLow: record.sbpLow,
        dbpHigh: record.dbpHigh,
        hrHigh: record.hrHigh,
        hrLow: record.hrLow,
        spo2Low: record.spo2Low,
      },
      updatedAt: record.updatedAt,
    };
  }

  async updateThresholds(
    dto: UpdateVitalThresholdsDto,
    actor: Pick<AccessTokenPayload, 'sub' | 'email' | 'roleCode'>,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    const current = await this.getThresholds();
    const next: VitalAlertThresholds = {
      tempHigh: dto.tempHigh ?? current.thresholds.tempHigh,
      tempLow: dto.tempLow ?? current.thresholds.tempLow,
      sbpHigh: dto.sbpHigh ?? current.thresholds.sbpHigh,
      sbpLow: dto.sbpLow ?? current.thresholds.sbpLow,
      dbpHigh: dto.dbpHigh ?? current.thresholds.dbpHigh,
      hrHigh: dto.hrHigh ?? current.thresholds.hrHigh,
      hrLow: dto.hrLow ?? current.thresholds.hrLow,
      spo2Low: dto.spo2Low ?? current.thresholds.spo2Low,
    };

    const saved = await this.prisma.vitalAlertSettings.upsert({
      where: { id: 'default' },
      update: {
        ...next,
        updatedById: actor.sub,
      },
      create: {
        id: 'default',
        ...next,
        updatedById: actor.sub,
      },
    });

    await this.auditService.record({
      actorId: actor.sub,
      actorEmail: actor.email,
      action: 'VITAL_THRESHOLDS_UPDATED',
      entityType: 'VitalAlertSettings',
      entityId: 'default',
      metadata: {
        changedByRole: actor.roleCode,
        before: current.thresholds,
        after: next,
      },
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
    });

    return {
      configured: true,
      disclaimer: VITAL_ALERT_DISCLAIMER,
      thresholds: next,
      updatedAt: saved.updatedAt,
    };
  }

  findAll(params?: { admissionId?: string; alertsOnly?: boolean }) {
    return this.prisma.observation.findMany({
      where: {
        admissionId: params?.admissionId,
        hasAlert: params?.alertsOnly ? true : undefined,
      },
      orderBy: { recordedAt: 'desc' },
      take: 200,
      include: {
        recordedBy: { select: { id: true, fullName: true } },
        admission: {
          select: {
            id: true,
            admissionNumber: true,
            bed: { select: { code: true } },
            patient: {
              select: {
                id: true,
                lastName: true,
                firstName: true,
                middleName: true,
              },
            },
          },
        },
      },
    });
  }

  getActiveAlerts() {
    return this.prisma.observation.findMany({
      where: {
        hasAlert: true,
        admission: { status: AdmissionStatus.ACTIVE },
      },
      orderBy: { recordedAt: 'desc' },
      take: 50,
      include: {
        recordedBy: { select: { id: true, fullName: true } },
        admission: {
          select: {
            id: true,
            admissionNumber: true,
            bed: { select: { code: true } },
            patient: {
              select: {
                id: true,
                lastName: true,
                firstName: true,
                middleName: true,
              },
            },
          },
        },
      },
    });
  }

  async create(
    dto: CreateObservationDto,
    actorId?: string,
    actorEmail?: string,
  ) {
    const admission = await this.prisma.admission.findUnique({
      where: { id: dto.admissionId },
    });
    if (!admission) {
      throw new NotFoundException('Госпитализация не найдена.');
    }
    if (admission.status !== AdmissionStatus.ACTIVE) {
      throw new ConflictException(
        'Наблюдения можно фиксировать только для активной госпитализации.',
      );
    }

    const { thresholds } = await this.getThresholds();
    const alertReasons = evaluateVitalAlerts(dto, thresholds);
    const hasAlert = alertReasons.length > 0;

    const created = await this.prisma.observation.create({
      data: {
        admissionId: dto.admissionId,
        recordedById: actorId ?? null,
        temperature: dto.temperature,
        systolicBp: dto.systolicBp,
        diastolicBp: dto.diastolicBp,
        heartRate: dto.heartRate,
        spo2: dto.spo2,
        diuresisMl: dto.diuresisMl,
        notes: dto.notes?.trim() || null,
        hasAlert,
        alertReasons,
      },
      include: {
        recordedBy: { select: { id: true, fullName: true } },
      },
    });

    await this.auditService.record({
      actorId,
      actorEmail,
      action: hasAlert ? 'OBSERVATION_ALERT_TRIGGERED' : 'OBSERVATION_RECORDED',
      entityType: 'Observation',
      entityId: created.id,
      metadata: {
        admissionId: dto.admissionId,
        hasAlert,
        alertReasons,
      },
    });

    return created;
  }
}
