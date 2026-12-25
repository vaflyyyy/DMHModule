import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import type { CreateWardDto } from './dto/ward.dto';

@Injectable()
export class WardsService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(departmentId?: string) {
    return this.prisma.ward.findMany({
      where: departmentId ? { departmentId } : undefined,
      orderBy: [{ department: { name: 'asc' } }, { code: 'asc' }],
      include: {
        department: { select: { id: true, code: true, name: true } },
        beds: { orderBy: { code: 'asc' } },
      },
    });
  }

  async findOne(id: string) {
    const ward = await this.prisma.ward.findUnique({
      where: { id },
      include: {
        department: { select: { id: true, code: true, name: true } },
        beds: { orderBy: { code: 'asc' } },
      },
    });
    if (!ward) {
      throw new NotFoundException('Палата не найдена.');
    }
    return ward;
  }

  async create(dto: CreateWardDto) {
    const department = await this.prisma.department.findUnique({
      where: { id: dto.departmentId },
    });
    if (!department) {
      throw new NotFoundException('Отделение не найдено.');
    }

    const code = dto.code.trim().toUpperCase();
    const existing = await this.prisma.ward.findUnique({
      where: {
        departmentId_code: {
          departmentId: dto.departmentId,
          code,
        },
      },
    });
    if (existing) {
      throw new ConflictException(
        `Палата с кодом "${code}" уже существует в выбранном отделении.`,
      );
    }

    return this.prisma.ward.create({
      data: {
        code,
        name: dto.name.trim(),
        departmentId: dto.departmentId,
        capacity: dto.capacity ?? 1,
        genderPolicy: dto.genderPolicy,
      },
    });
  }
}
