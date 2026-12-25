import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { PatientStatus } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import type { CreatePatientDto, UpdatePatientDto } from './dto/patient.dto';

@Injectable()
export class PatientsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  findAll(params?: { search?: string; status?: PatientStatus }) {
    const query = params?.search?.trim();
    return this.prisma.patient.findMany({
      where: {
        status: params?.status,
        OR: query
          ? [
              { lastName: { contains: query, mode: 'insensitive' } },
              { firstName: { contains: query, mode: 'insensitive' } },
              { medicalCardNo: { contains: query, mode: 'insensitive' } },
              { nationalId: { contains: query, mode: 'insensitive' } },
            ]
          : undefined,
      },
      orderBy: { createdAt: 'desc' },
      include: {
        admissions: {
          where: { status: 'ACTIVE' },
          take: 1,
          include: {
            bed: { select: { id: true, code: true } },
            ward: { select: { id: true, code: true, name: true } },
          },
        },
      },
    });
  }

  async findOne(id: string) {
    const patient = await this.prisma.patient.findUnique({
      where: { id },
      include: {
        admissions: {
          orderBy: { admittedAt: 'desc' },
          include: {
            department: { select: { id: true, name: true } },
            ward: { select: { id: true, code: true, name: true } },
            bed: { select: { id: true, code: true, status: true } },
            attendingDoctor: { select: { id: true, fullName: true } },
            attendingNurse: { select: { id: true, fullName: true } },
          },
        },
      },
    });
    if (!patient) {
      throw new NotFoundException('Пациент не найден.');
    }
    return patient;
  }

  async create(dto: CreatePatientDto, actorId?: string, actorEmail?: string) {
    const medicalCardNo = dto.medicalCardNo.trim().toUpperCase();
    const existing = await this.prisma.patient.findUnique({
      where: { medicalCardNo },
    });
    if (existing) {
      throw new ConflictException(
        `Пациент с номером карты "${medicalCardNo}" уже зарегистрирован.`,
      );
    }

    const patient = await this.prisma.patient.create({
      data: {
        medicalCardNo,
        externalMisId: dto.externalMisId?.trim() || null,
        nationalId: dto.nationalId?.trim() || null,
        lastName: dto.lastName.trim(),
        firstName: dto.firstName.trim(),
        middleName: dto.middleName?.trim() || null,
        birthDate: new Date(dto.birthDate),
        gender: dto.gender,
        phone: dto.phone?.trim() || null,
        email: dto.email?.trim() || null,
        address: dto.address?.trim() || null,
        occupation: dto.occupation?.trim() || null,
        insuranceOrg: dto.insuranceOrg?.trim() || null,
        insuranceNo: dto.insuranceNo?.trim() || null,
        emergencyContactName: dto.emergencyContactName?.trim() || null,
        emergencyContactPhone: dto.emergencyContactPhone?.trim() || null,
        heightCm: dto.heightCm ?? null,
        weightKg: dto.weightKg ?? null,
        bloodGroup: dto.bloodGroup?.trim() || null,
        allergies: dto.allergies?.trim() || null,
        chronicConditions: dto.chronicConditions?.trim() || null,
      },
    });

    await this.auditService.record({
      actorId,
      actorEmail,
      action: 'PATIENT_CREATED',
      entityType: 'Patient',
      entityId: patient.id,
      metadata: { medicalCardNo: patient.medicalCardNo },
    });

    return patient;
  }

  async update(
    id: string,
    dto: UpdatePatientDto,
    actorId?: string,
    actorEmail?: string,
  ) {
    await this.findOne(id);
    const updated = await this.prisma.patient.update({
      where: { id },
      data: {
        nationalId: dto.nationalId?.trim(),
        phone: dto.phone?.trim(),
        email: dto.email?.trim(),
        address: dto.address?.trim(),
        occupation: dto.occupation?.trim(),
        insuranceOrg: dto.insuranceOrg?.trim(),
        insuranceNo: dto.insuranceNo?.trim(),
        emergencyContactName: dto.emergencyContactName?.trim(),
        emergencyContactPhone: dto.emergencyContactPhone?.trim(),
        heightCm: dto.heightCm,
        weightKg: dto.weightKg,
        bloodGroup: dto.bloodGroup?.trim(),
        allergies: dto.allergies?.trim(),
        chronicConditions: dto.chronicConditions?.trim(),
        status: dto.status,
      },
    });

    await this.auditService.record({
      actorId,
      actorEmail,
      action: 'PATIENT_UPDATED',
      entityType: 'Patient',
      entityId: id,
    });

    return updated;
  }
}
