import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import type { CreateDepartmentDto } from './dto/department.dto';

@Injectable()
export class DepartmentsService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.department.findMany({
      orderBy: { name: 'asc' },
      include: {
        _count: { select: { wards: true, admissions: true } },
      },
    });
  }

  async findOne(id: string) {
    const department = await this.prisma.department.findUnique({
      where: { id },
      include: {
        wards: {
          orderBy: { code: 'asc' },
          include: { beds: { orderBy: { code: 'asc' } } },
        },
      },
    });
    if (!department) {
      throw new NotFoundException('Отделение не найдено.');
    }
    return department;
  }

  async create(dto: CreateDepartmentDto) {
    const code = dto.code.trim().toUpperCase();
    const existing = await this.prisma.department.findUnique({ where: { code } });
    if (existing) {
      throw new ConflictException(`Отделение с кодом "${code}" уже существует.`);
    }

    return this.prisma.department.create({
      data: {
        code,
        name: dto.name.trim(),
        floor: dto.floor,
        description: dto.description?.trim(),
      },
    });
  }
}
