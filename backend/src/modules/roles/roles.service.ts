import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import type { CreateRoleDto } from './dto/role.dto';

@Injectable()
export class RolesService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.role.findMany({
      orderBy: { code: 'asc' },
      include: { _count: { select: { users: true } } },
    });
  }

  async findOne(id: string) {
    const role = await this.prisma.role.findUnique({
      where: { id },
      include: { _count: { select: { users: true } } },
    });
    if (!role) {
      throw new NotFoundException('Роль не найдена.');
    }
    return role;
  }

  async create(dto: CreateRoleDto) {
    const code = dto.code.trim().toUpperCase();
    const existing = await this.prisma.role.findUnique({ where: { code } });
    if (existing) {
      throw new ConflictException(`Роль с кодом "${code}" уже существует.`);
    }

    return this.prisma.role.create({
      data: {
        code,
        name: dto.name.trim(),
        description: dto.description?.trim(),
        permissions: dto.permissions ?? [],
        isSystem: false,
      },
    });
  }
}
