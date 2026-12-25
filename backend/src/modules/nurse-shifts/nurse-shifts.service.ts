import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { AdmissionStatus, ExecutionStatus, PrescriptionStatus } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import type { CreateNurseShiftDto } from './dto/nurse-shift.dto';

@Injectable()
export class NurseShiftsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async getSnapshot(departmentId?: string) {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const [activeAdmissions, activePrescriptions] = await Promise.all([
      this.prisma.admission.findMany({
        where: {
          status: AdmissionStatus.ACTIVE,
          departmentId,
        },
        include: {
          bed: { select: { code: true } },
          ward: { select: { code: true, name: true } },
          patient: {
            select: {
              id: true,
              medicalCardNo: true,
              lastName: true,
              firstName: true,
              middleName: true,
              allergies: true,
              chronicConditions: true,
            },
          },
          observations: {
            where: { hasAlert: true },
            orderBy: { recordedAt: 'desc' },
            take: 1,
          },
        },
      }),
      this.prisma.prescription.findMany({
        where: {
          status: PrescriptionStatus.ACTIVE,
          admission: {
            status: AdmissionStatus.ACTIVE,
            departmentId,
          },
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
      }),
    ]);

    const pendingPrescriptions = activePrescriptions
      .filter((p) => p.executions.length < p.frequencyPerDay)
      .map((p) => ({
        id: p.id,
        name: p.name,
        type: p.type,
        dosage: p.dosage,
        bedCode: p.admission.bed.code,
        patientName: [
          p.admission.patient.lastName,
          p.admission.patient.firstName,
          p.admission.patient.middleName,
        ]
          .filter(Boolean)
          .join(' '),
        doneToday: p.executions.length,
        frequencyPerDay: p.frequencyPerDay,
      }));

    const patientHighlights = activeAdmissions.map((a) => ({
      admissionId: a.id,
      admissionNumber: a.admissionNumber,
      bedCode: a.bed.code,
      wardName: a.ward.name,
      patientName: [a.patient.lastName, a.patient.firstName, a.patient.middleName]
        .filter(Boolean)
        .join(' '),
      allergies: a.patient.allergies,
      chronicConditions: a.patient.chronicConditions,
      latestAlert: a.observations[0]?.alertReasons ?? [],
    }));

    return {
      pendingPrescriptionsCount: pendingPrescriptions.length,
      pendingPrescriptions,
      activePatientsCount: patientHighlights.length,
      patientHighlights,
    };
  }

  findAll() {
    return this.prisma.nurseShiftHandover.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        department: { select: { id: true, name: true } },
        outgoingNurse: { select: { id: true, fullName: true } },
        incomingNurse: { select: { id: true, fullName: true } },
      },
    });
  }

  async create(
    dto: CreateNurseShiftDto,
    actorId?: string,
    actorEmail?: string,
  ) {
    const department = await this.prisma.department.findUnique({
      where: { id: dto.departmentId },
    });
    if (!department) {
      throw new NotFoundException('Отделение не найдено.');
    }

    const snapshot = await this.getSnapshot(dto.departmentId);

    const handover = await this.prisma.nurseShiftHandover.create({
      data: {
        departmentId: dto.departmentId,
        shiftType: dto.shiftType,
        outgoingNurseId: actorId ?? null,
        incomingNurseId: dto.incomingNurseId ?? null,
        pendingPrescriptionsCount: snapshot.pendingPrescriptionsCount,
        patientNotes: dto.patientNotes?.trim() || null,
        handoverSummary: dto.handoverSummary.trim(),
      },
      include: {
        department: { select: { id: true, name: true } },
        outgoingNurse: { select: { id: true, fullName: true } },
        incomingNurse: { select: { id: true, fullName: true } },
      },
    });

    await this.auditService.record({
      actorId,
      actorEmail,
      action: 'NURSE_SHIFT_HANDOVER_CREATED',
      entityType: 'NurseShiftHandover',
      entityId: handover.id,
      metadata: {
        shiftType: dto.shiftType,
        pendingPrescriptionsCount: handover.pendingPrescriptionsCount,
      },
    });

    return handover;
  }

  async accept(id: string, actorId?: string, actorEmail?: string) {
    const existing = await this.prisma.nurseShiftHandover.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Запись передачи смены не найдена.');
    }
    if (existing.acceptedAt) {
      throw new ConflictException('Смена уже принята.');
    }

    const updated = await this.prisma.nurseShiftHandover.update({
      where: { id },
      data: {
        incomingNurseId: actorId ?? existing.incomingNurseId,
        acceptedAt: new Date(),
      },
    });

    await this.auditService.record({
      actorId,
      actorEmail,
      action: 'NURSE_SHIFT_ACCEPTED',
      entityType: 'NurseShiftHandover',
      entityId: id,
    });

    return updated;
  }
}
