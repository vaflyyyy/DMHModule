import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BedStatus } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import type { CreateBedDto, UpdateBedStatusDto } from './dto/bed.dto';

@Injectable()
export class BedsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  findAll(params?: { status?: BedStatus; wardId?: string }) {
    return this.prisma.bed.findMany({
      where: {
        status: params?.status,
        wardId: params?.wardId,
      },
      orderBy: [{ ward: { code: 'asc' } }, { code: 'asc' }],
      include: {
        ward: {
          include: {
            department: { select: { id: true, code: true, name: true } },
          },
        },
        admissions: {
          where: { status: 'ACTIVE' },
          take: 1,
          include: {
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
      },
    });
  }

  async getSummary() {
    const beds = await this.prisma.bed.findMany({ select: { status: true } });
    const summary: Record<string, number> = {
      total: beds.length,
      AVAILABLE: 0,
      OCCUPIED: 0,
      RESERVED: 0,
      CLEANING: 0,
      MAINTENANCE: 0,
    };
    for (const bed of beds) {
      summary[bed.status] = (summary[bed.status] ?? 0) + 1;
    }
    return summary;
  }

  async create(dto: CreateBedDto) {
    const ward = await this.prisma.ward.findUnique({ where: { id: dto.wardId } });
    if (!ward) {
      throw new NotFoundException('Палата не найдена.');
    }

    const code = dto.code.trim().toUpperCase();
    const existing = await this.prisma.bed.findUnique({
      where: { wardId_code: { wardId: dto.wardId, code } },
    });
    if (existing) {
      throw new ConflictException(
        `Койка "${code}" уже существует в выбранной палате.`,
      );
    }

    return this.prisma.bed.create({
      data: {
        code,
        wardId: dto.wardId,
        bedType: dto.bedType,
        notes: dto.notes?.trim(),
        status: BedStatus.AVAILABLE,
      },
    });
  }

  async updateStatus(
    id: string,
    dto: UpdateBedStatusDto,
    actorId?: string,
    actorEmail?: string,
  ) {
    const bed = await this.prisma.bed.findUnique({ where: { id } });
    if (!bed) {
      throw new NotFoundException('Койка не найдена.');
    }

    const updated = await this.prisma.bed.update({
      where: { id },
      data: {
        status: dto.status,
        notes: dto.notes?.trim(),
      },
    });

    await this.auditService.record({
      actorId,
      actorEmail,
      action: 'BED_STATUS_UPDATED',
      entityType: 'Bed',
      entityId: id,
      metadata: { from: bed.status, to: dto.status, code: bed.code },
    });

    return updated;
  }
}
