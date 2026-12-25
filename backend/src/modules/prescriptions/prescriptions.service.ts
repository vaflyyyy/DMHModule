import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AdmissionStatus,
  ExecutionStatus,
  PrescriptionStatus,
  type PrescriptionType,
} from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import type { AccessTokenPayload } from '../../common/security/token.util';
import { AuditService } from '../audit/audit.service';
import type {
  CreatePrescriptionDto,
  ExecutePrescriptionDto,
  UpdatePrescriptionDto,
} from './dto/prescription.dto';

export interface MissedPrescriptionAlert {
  prescriptionId: string;
  admissionId: string;
  admissionNumber: string;
  patientName: string;
  bedCode: string;
  prescriptionName: string;
  type: PrescriptionType;
  scheduledTime: string;
  overdueMinutes: number;
}

@Injectable()
export class PrescriptionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  findAll(params?: {
    admissionId?: string;
    status?: PrescriptionStatus;
    type?: PrescriptionType;
  }) {
    return this.prisma.prescription.findMany({
      where: {
        admissionId: params?.admissionId,
        status: params?.status,
        type: params?.type,
      },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      include: {
        admission: {
          select: {
            id: true,
            admissionNumber: true,
            status: true,
            bed: { select: { code: true } },
            patient: {
              select: {
                id: true,
                medicalCardNo: true,
                lastName: true,
                firstName: true,
                middleName: true,
              },
            },
          },
        },
        prescribedBy: { select: { id: true, fullName: true } },
        executions: {
          orderBy: { executedAt: 'desc' },
          take: 10,
          include: {
            executor: { select: { id: true, fullName: true } },
          },
        },
      },
    });
  }

  async create(
    dto: CreatePrescriptionDto,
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
        'Назначения можно создавать только для активной госпитализации.',
      );
    }

    const created = await this.prisma.prescription.create({
      data: {
        admissionId: dto.admissionId,
        prescribedById: actorId ?? null,
        type: dto.type,
        name: dto.name.trim(),
        dosage: dto.dosage?.trim() || null,
        route: dto.route?.trim() || null,
        frequencyPerDay: dto.frequencyPerDay ?? 1,
        scheduledTimes: dto.scheduledTimes?.length
          ? dto.scheduledTimes
          : ['09:00'],
        endDate: dto.endDate ? new Date(dto.endDate) : null,
        instructions: dto.instructions?.trim() || null,
      },
      include: {
        prescribedBy: { select: { id: true, fullName: true } },
      },
    });

    await this.auditService.record({
      actorId,
      actorEmail,
      action: 'PRESCRIPTION_CREATED',
      entityType: 'Prescription',
      entityId: created.id,
      metadata: {
        admissionId: dto.admissionId,
        type: dto.type,
        name: created.name,
      },
    });

    return created;
  }

  async update(
    id: string,
    dto: UpdatePrescriptionDto,
    actor: Pick<AccessTokenPayload, 'sub' | 'email' | 'roleCode'>,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    if (
      !actor?.sub ||
      (actor.roleCode !== 'DOCTOR' && actor.roleCode !== 'ADMIN')
    ) {
      await this.auditService.record({
        actorId: actor?.sub,
        actorEmail: actor?.email,
        action: 'PRESCRIPTION_EDIT_FORBIDDEN',
        entityType: 'Prescription',
        entityId: id,
        metadata: { roleCode: actor?.roleCode ?? 'UNKNOWN' },
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent,
      });
      throw new ForbiddenException(
        'Изменять назначение и дозировку может только врач.',
      );
    }

    const existing = await this.prisma.prescription.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Назначение не найдено.');
    }
    if (existing.status === PrescriptionStatus.COMPLETED) {
      await this.auditService.record({
        actorId: actor.sub,
        actorEmail: actor.email,
        action: 'PRESCRIPTION_EDIT_BLOCKED_COMPLETED',
        entityType: 'Prescription',
        entityId: id,
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent,
      });
      throw new ConflictException(
        'Выполненное назначение нельзя редактировать.',
      );
    }
    if (existing.status === PrescriptionStatus.CANCELLED) {
      throw new ConflictException('Отменённое назначение нельзя редактировать.');
    }

    const updated = await this.prisma.prescription.update({
      where: { id },
      data: {
        name: dto.name !== undefined ? dto.name.trim() : existing.name,
        dosage: dto.dosage !== undefined ? dto.dosage.trim() || null : existing.dosage,
        route: dto.route !== undefined ? dto.route.trim() || null : existing.route,
        frequencyPerDay: dto.frequencyPerDay ?? existing.frequencyPerDay,
        scheduledTimes: dto.scheduledTimes?.length
          ? dto.scheduledTimes
          : existing.scheduledTimes,
        instructions:
          dto.instructions !== undefined
            ? dto.instructions.trim() || null
            : existing.instructions,
      },
    });

    await this.auditService.record({
      actorId: actor.sub,
      actorEmail: actor.email,
      action: 'PRESCRIPTION_UPDATED',
      entityType: 'Prescription',
      entityId: id,
      metadata: {
        changedAt: new Date().toISOString(),
        changedByRole: actor.roleCode,
        before: {
          name: existing.name,
          dosage: existing.dosage,
          route: existing.route,
          frequencyPerDay: existing.frequencyPerDay,
          scheduledTimes: existing.scheduledTimes,
          instructions: existing.instructions,
        },
        after: {
          name: updated.name,
          dosage: updated.dosage,
          route: updated.route,
          frequencyPerDay: updated.frequencyPerDay,
          scheduledTimes: updated.scheduledTimes,
          instructions: updated.instructions,
        },
      },
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
    });

    return updated;
  }

  async updateStatus(
    id: string,
    status: PrescriptionStatus,
    actorId?: string,
    actorEmail?: string,
  ) {
    const existing = await this.prisma.prescription.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Назначение не найдено.');
    }
    if (existing.status === PrescriptionStatus.COMPLETED) {
      await this.auditService.record({
        actorId,
        actorEmail,
        action: 'PRESCRIPTION_STATUS_CHANGE_BLOCKED_COMPLETED',
        entityType: 'Prescription',
        entityId: id,
        metadata: { attemptedStatus: status },
      });
      throw new ConflictException(
        'Выполненное назначение нельзя отменить или изменить.',
      );
    }

    const updated = await this.prisma.prescription.update({
      where: { id },
      data: { status },
    });

    await this.auditService.record({
      actorId,
      actorEmail,
      action:
        status === PrescriptionStatus.CANCELLED
          ? 'PRESCRIPTION_CANCELLED'
          : 'PRESCRIPTION_STATUS_UPDATED',
      entityType: 'Prescription',
      entityId: id,
      metadata: { from: existing.status, to: status },
    });

    return updated;
  }

  async execute(
    id: string,
    dto: ExecutePrescriptionDto,
    actor: Pick<AccessTokenPayload, 'sub' | 'email' | 'roleCode'>,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    if (!actor?.sub || actor.roleCode !== 'NURSE') {
      await this.auditService.record({
        actorId: actor?.sub,
        actorEmail: actor?.email,
        action: 'PRESCRIPTION_EXECUTE_FORBIDDEN',
        entityType: 'Prescription',
        entityId: id,
        metadata: { roleCode: actor?.roleCode ?? 'UNKNOWN' },
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent,
      });
      throw new ForbiddenException(
        'Отметка исполнения назначения разрешена только медицинской сестре.',
      );
    }

    const now = new Date();
    const execStatus = dto.status ?? ExecutionStatus.DONE;

    try {
      const execution = await this.prisma.$transaction(async (tx) => {
        const updated = await tx.prescription.updateMany({
          where: {
            id,
            status: PrescriptionStatus.ACTIVE,
          },
          data: {
            status: PrescriptionStatus.COMPLETED,
            executedAt: now,
            executedById: actor.sub,
            executedByRole: actor.roleCode,
          },
        });

        if (updated.count === 0) {
          const existing = await tx.prescription.findUnique({
            where: { id },
            select: { id: true, status: true },
          });
          if (!existing) {
            throw new NotFoundException('Назначение не найдено.');
          }
          throw new ConflictException(
            'Назначение уже выполнено или закрыто. Повторное выполнение запрещено.',
          );
        }

        return tx.prescriptionExecution.create({
          data: {
            prescriptionId: id,
            executorId: actor.sub,
            executorRole: actor.roleCode,
            scheduledAt: dto.scheduledAt ? new Date(dto.scheduledAt) : null,
            executedAt: now,
            status: execStatus,
            notes: dto.notes?.trim() || null,
          },
          include: {
            executor: { select: { id: true, fullName: true } },
            prescription: {
              select: {
                id: true,
                status: true,
                executedAt: true,
                executedById: true,
                executedByRole: true,
              },
            },
          },
        });
      });

      await this.auditService.record({
        actorId: actor.sub,
        actorEmail: actor.email,
        action: 'PRESCRIPTION_EXECUTED',
        entityType: 'Prescription',
        entityId: id,
        metadata: {
          executionId: execution.id,
          status: execStatus,
          executorRole: actor.roleCode,
          executedAt: now.toISOString(),
        },
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent,
      });

      return execution;
    } catch (error) {
      if (error instanceof ConflictException) {
        await this.auditService.record({
          actorId: actor.sub,
          actorEmail: actor.email,
          action: 'PRESCRIPTION_EXECUTE_CONFLICT',
          entityType: 'Prescription',
          entityId: id,
          metadata: { reason: 'already_completed_or_closed' },
          ipAddress: meta?.ipAddress,
          userAgent: meta?.userAgent,
        });
      }
      throw error;
    }
  }

  /**
   * Выявляет активные назначения на сегодня, по которым плановое время
   * уже прошло более чем на 30 минут, но отметка о выполнении отсутствует.
   */
  async getMissedAlerts(now = new Date()): Promise<MissedPrescriptionAlert[]> {
    const startOfDay = new Date(now);
    startOfDay.setHours(0, 0, 0, 0);

    const active = await this.prisma.prescription.findMany({
      where: {
        status: PrescriptionStatus.ACTIVE,
        admission: { status: AdmissionStatus.ACTIVE },
      },
      include: {
        admission: {
          select: {
            id: true,
            admissionNumber: true,
            bed: { select: { code: true } },
            patient: {
              select: { lastName: true, firstName: true, middleName: true },
            },
          },
        },
        executions: {
          where: {
            executedAt: { gte: startOfDay },
            status: ExecutionStatus.DONE,
          },
        },
      },
    });

    const alerts: MissedPrescriptionAlert[] = [];
    for (const item of active) {
      const doneTodayCount = item.executions.length;
      const times = [...item.scheduledTimes].sort();
      for (let i = 0; i < times.length; i += 1) {
        if (i < doneTodayCount) continue;
        const [hhStr, mmStr] = times[i].split(':');
        const hh = Number.parseInt(hhStr ?? '', 10);
        const mm = Number.parseInt(mmStr ?? '', 10);
        if (Number.isNaN(hh) || Number.isNaN(mm)) continue;

        const scheduled = new Date(now);
        scheduled.setHours(hh, mm, 0, 0);
        const overdueMinutes = Math.floor(
          (now.getTime() - scheduled.getTime()) / 60000,
        );
        if (overdueMinutes >= 30) {
          const p = item.admission.patient;
          alerts.push({
            prescriptionId: item.id,
            admissionId: item.admission.id,
            admissionNumber: item.admission.admissionNumber,
            patientName: [p.lastName, p.firstName, p.middleName]
              .filter(Boolean)
              .join(' '),
            bedCode: item.admission.bed.code,
            prescriptionName: item.name,
            type: item.type,
            scheduledTime: times[i],
            overdueMinutes,
          });
        }
      }
    }

    return alerts.sort((a, b) => b.overdueMinutes - a.overdueMinutes);
  }
}
