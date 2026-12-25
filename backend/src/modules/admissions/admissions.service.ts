import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AdmissionStatus, BedStatus, PatientStatus } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import type {
  CreateAdmissionDto,
  DischargeAdmissionDto,
  TransferBedDto,
  UpdateAdmissionDto,
} from './dto/admission.dto';

@Injectable()
export class AdmissionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  findAll(status?: AdmissionStatus) {
    return this.prisma.admission.findMany({
      where: status ? { status } : undefined,
      orderBy: { admittedAt: 'desc' },
      include: {
        patient: {
          select: {
            id: true,
            medicalCardNo: true,
            lastName: true,
            firstName: true,
            middleName: true,
            allergies: true,
          },
        },
        department: { select: { id: true, code: true, name: true } },
        ward: { select: { id: true, code: true, name: true } },
        bed: { select: { id: true, code: true, status: true } },
        attendingDoctor: { select: { id: true, fullName: true } },
        attendingNurse: { select: { id: true, fullName: true } },
      },
    });
  }

  async findOne(id: string) {
    const admission = await this.prisma.admission.findUnique({
      where: { id },
      include: {
        patient: true,
        department: true,
        ward: true,
        bed: true,
        attendingDoctor: { select: { id: true, fullName: true, email: true } },
        attendingNurse: { select: { id: true, fullName: true, email: true } },
        bedTransfers: {
          orderBy: { transferredAt: 'desc' },
          include: {
            fromBed: { select: { id: true, code: true } },
            toBed: { select: { id: true, code: true } },
            transferredBy: { select: { id: true, fullName: true } },
          },
        },
        prescriptions: {
          orderBy: { createdAt: 'desc' },
          include: {
            executions: { orderBy: { executedAt: 'desc' }, take: 5 },
          },
        },
        observations: { orderBy: { recordedAt: 'desc' }, take: 20 },
        materialWriteOffs: { orderBy: { writtenOffAt: 'desc' } },
        invoices: { orderBy: { issuedAt: 'desc' } },
      },
    });
    if (!admission) {
      throw new NotFoundException('Госпитализация не найдена.');
    }
    return admission;
  }

  async create(dto: CreateAdmissionDto, actorId?: string, actorEmail?: string) {
    const [patient, bed, doctor, nurse] = await Promise.all([
      this.prisma.patient.findUnique({ where: { id: dto.patientId } }),
      this.prisma.bed.findUnique({
        where: { id: dto.bedId },
        include: { ward: true },
      }),
      dto.attendingDoctorId
        ? this.prisma.user.findUnique({
            where: { id: dto.attendingDoctorId },
            include: { role: true },
          })
        : Promise.resolve(null),
      dto.attendingNurseId
        ? this.prisma.user.findUnique({
            where: { id: dto.attendingNurseId },
            include: { role: true },
          })
        : Promise.resolve(null),
    ]);

    if (!patient) {
      throw new NotFoundException('Пациент не найден.');
    }
    if (!bed) {
      throw new NotFoundException('Койка не найдена.');
    }
    if (bed.wardId !== dto.wardId || bed.ward.departmentId !== dto.departmentId) {
      throw new BadRequestException(
        'Выбранная койка не принадлежит указанной палате/отделению.',
      );
    }
    if (dto.attendingDoctorId) {
      if (!doctor || !doctor.isActive || doctor.role.code !== 'DOCTOR') {
        throw new BadRequestException(
          'Указанный лечащий врач не найден, неактивен или не имеет роли DOCTOR.',
        );
      }
    }
    if (dto.attendingNurseId) {
      if (!nurse || !nurse.isActive || nurse.role.code !== 'NURSE') {
        throw new BadRequestException(
          'Указанная палатная медсестра не найдена, неактивна или не имеет роли NURSE.',
        );
      }
    }

    const admissionNumber = `ADM-${new Date().getFullYear()}-${Date.now()
      .toString()
      .slice(-6)}`;

    let admission: Awaited<ReturnType<typeof this.prisma.admission.create>>;
    try {
      admission = await this.prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`admission:${dto.patientId}`}))`;

        const existingActive = await tx.admission.findFirst({
          where: {
            patientId: dto.patientId,
            status: AdmissionStatus.ACTIVE,
          },
          select: { id: true, admissionNumber: true },
        });
        if (existingActive) {
          throw new ConflictException(
            `У пациента уже есть активная госпитализация (${existingActive.admissionNumber}). Повторная госпитализация запрещена.`,
          );
        }

        const lockedBed = await tx.bed.updateMany({
          where: {
            id: dto.bedId,
            status: { in: [BedStatus.AVAILABLE, BedStatus.RESERVED] },
          },
          data: { status: BedStatus.OCCUPIED },
        });
        if (lockedBed.count === 0) {
          throw new ConflictException(
            `Койка "${bed.code}" недоступна (уже занята или на обработке).`,
          );
        }

        const created = await tx.admission.create({
          data: {
            admissionNumber,
            patientId: dto.patientId,
            departmentId: dto.departmentId,
            wardId: dto.wardId,
            bedId: dto.bedId,
            attendingDoctorId: dto.attendingDoctorId ?? null,
            attendingNurseId: dto.attendingNurseId ?? null,
            referralNumber: dto.referralNumber?.trim() || null,
            referralDoctor: dto.referralDoctor?.trim() || null,
            referralOrg: dto.referralOrg?.trim() || null,
            diagnosisCode: dto.diagnosisCode?.trim() || null,
            diagnosisText: dto.diagnosisText?.trim() || null,
            treatmentPlan: dto.treatmentPlan?.trim() || null,
            bedDailyRate: dto.bedDailyRate ?? 3500,
            plannedDischargeAt: dto.plannedDischargeAt
              ? new Date(dto.plannedDischargeAt)
              : null,
            notes: dto.notes?.trim() || null,
            status: AdmissionStatus.ACTIVE,
          },
          include: {
            patient: {
              select: {
                id: true,
                medicalCardNo: true,
                lastName: true,
                firstName: true,
              },
            },
            bed: { select: { id: true, code: true, status: true } },
            ward: { select: { id: true, code: true, name: true } },
            attendingDoctor: { select: { id: true, fullName: true } },
            attendingNurse: { select: { id: true, fullName: true } },
          },
        });

        await tx.patient.update({
          where: { id: dto.patientId },
          data: { status: PatientStatus.IN_TREATMENT },
        });

        return created;
      });
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        (error as { code?: string }).code === 'P2002'
      ) {
        throw new ConflictException(
          'У пациента уже есть активная госпитализация. Повторная госпитализация запрещена.',
        );
      }
      throw error;
    }

    await this.auditService.record({
      actorId,
      actorEmail,
      action: 'ADMISSION_CREATED',
      entityType: 'Admission',
      entityId: admission.id,
      metadata: {
        admissionNumber: admission.admissionNumber,
        patientId: dto.patientId,
        bedId: dto.bedId,
      },
    });

    return admission;
  }

  async update(
    id: string,
    dto: UpdateAdmissionDto,
    actorId?: string,
    actorEmail?: string,
  ) {
    await this.findOne(id);
    const updated = await this.prisma.admission.update({
      where: { id },
      data: {
        attendingDoctorId: dto.attendingDoctorId,
        attendingNurseId: dto.attendingNurseId,
        diagnosisCode: dto.diagnosisCode?.trim(),
        diagnosisText: dto.diagnosisText?.trim(),
        treatmentPlan: dto.treatmentPlan?.trim(),
        plannedDischargeAt: dto.plannedDischargeAt
          ? new Date(dto.plannedDischargeAt)
          : undefined,
        notes: dto.notes?.trim(),
      },
    });

    await this.auditService.record({
      actorId,
      actorEmail,
      action: 'ADMISSION_UPDATED',
      entityType: 'Admission',
      entityId: id,
    });

    return updated;
  }

  async transferBed(
    id: string,
    dto: TransferBedDto,
    actorId?: string,
    actorEmail?: string,
  ) {
    const admission = await this.prisma.admission.findUnique({
      where: { id },
      include: { bed: true },
    });
    if (!admission) {
      throw new NotFoundException('Госпитализация не найдена.');
    }
    if (admission.status !== AdmissionStatus.ACTIVE) {
      throw new ConflictException(
        'Перевод между койками возможен только для активной госпитализации.',
      );
    }
    if (admission.bedId === dto.toBedId) {
      throw new BadRequestException('Пациент уже размещён на этой койке.');
    }

    const targetBed = await this.prisma.bed.findUnique({
      where: { id: dto.toBedId },
      include: { ward: true },
    });
    if (!targetBed) {
      throw new NotFoundException('Целевая койка не найдена.');
    }
    if (
      targetBed.status !== BedStatus.AVAILABLE &&
      targetBed.status !== BedStatus.RESERVED
    ) {
      throw new ConflictException(
        `Целевая койка "${targetBed.code}" недоступна (статус: ${targetBed.status}).`,
      );
    }

    const oldBedStatus =
      dto.previousBedStatus &&
      dto.previousBedStatus !== BedStatus.OCCUPIED
        ? dto.previousBedStatus
        : BedStatus.CLEANING;

    const result = await this.prisma.$transaction(async (tx) => {
      await tx.bed.update({
        where: { id: admission.bedId },
        data: { status: oldBedStatus },
      });

      await tx.bed.update({
        where: { id: targetBed.id },
        data: { status: BedStatus.OCCUPIED },
      });

      const updatedAdmission = await tx.admission.update({
        where: { id: admission.id },
        data: {
          departmentId: targetBed.ward.departmentId,
          wardId: targetBed.wardId,
          bedId: targetBed.id,
        },
        include: {
          ward: { select: { id: true, code: true, name: true } },
          bed: { select: { id: true, code: true, status: true } },
        },
      });

      const transfer = await tx.bedTransfer.create({
        data: {
          admissionId: admission.id,
          fromBedId: admission.bedId,
          toBedId: targetBed.id,
          reason: dto.reason?.trim() || null,
          transferredById: actorId ?? null,
        },
      });

      return { admission: updatedAdmission, transfer };
    });

    await this.auditService.record({
      actorId,
      actorEmail,
      action: 'BED_TRANSFERRED',
      entityType: 'Admission',
      entityId: admission.id,
      metadata: {
        fromBedCode: admission.bed.code,
        toBedCode: targetBed.code,
        reason: dto.reason,
      },
    });

    return result;
  }

  async discharge(
    id: string,
    dto: DischargeAdmissionDto,
    actorId?: string,
    actorEmail?: string,
  ) {
    const admission = await this.findOne(id);
    if (admission.status !== AdmissionStatus.ACTIVE) {
      throw new ConflictException(
        `Нельзя выписать госпитализацию в статусе "${admission.status}".`,
      );
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const discharged = await tx.admission.update({
        where: { id },
        data: {
          status: AdmissionStatus.DISCHARGED,
          dischargedAt: new Date(),
          dischargeSummary: dto.dischargeSummary?.trim() || null,
          recommendations: dto.recommendations?.trim() || null,
        },
      });

      await tx.bed.update({
        where: { id: admission.bedId },
        data: { status: BedStatus.CLEANING },
      });

      await tx.patient.update({
        where: { id: admission.patientId },
        data: { status: PatientStatus.DISCHARGED },
      });

      return discharged;
    });

    await this.auditService.record({
      actorId,
      actorEmail,
      action: 'ADMISSION_DISCHARGED',
      entityType: 'Admission',
      entityId: id,
      metadata: {
        admissionNumber: admission.admissionNumber,
        bedMovedTo: BedStatus.CLEANING,
      },
    });

    return updated;
  }
}
