import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { hashPassword } from '../../common/security/password.util';
import { AuditService } from '../audit/audit.service';
import type { CreateUserDto, UpdateUserDto } from './dto/user.dto';

const safeUserSelect = {
  id: true,
  email: true,
  fullName: true,
  phone: true,
  position: true,
  isActive: true,
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true,
  role: {
    select: {
      id: true,
      code: true,
      name: true,
    },
  },
} as const;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  findAll() {
    return this.prisma.user.findMany({
      select: safeUserSelect,
      orderBy: { createdAt: 'desc' },
    });
  }

  findStaff() {
    return this.prisma.user.findMany({
      where: {
        isActive: true,
        role: { code: { in: ['DOCTOR', 'NURSE'] } },
      },
      select: {
        id: true,
        fullName: true,
        position: true,
        role: {
          select: { code: true, name: true },
        },
      },
      orderBy: { fullName: 'asc' },
    });
  }

  async findOne(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: safeUserSelect,
    });
    if (!user) {
      throw new NotFoundException('Пользователь не найден.');
    }
    return user;
  }

  async create(dto: CreateUserDto, actorId?: string, actorEmail?: string) {
    const email = dto.email.toLowerCase().trim();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException(`Пользователь с email "${email}" уже существует.`);
    }

    const role = await this.prisma.role.findUnique({ where: { id: dto.roleId } });
    if (!role) {
      throw new NotFoundException('Указанная роль не найдена.');
    }

    const created = await this.prisma.user.create({
      data: {
        email,
        fullName: dto.fullName.trim(),
        passwordHash: hashPassword(dto.password),
        roleId: dto.roleId,
        phone: dto.phone?.trim(),
        position: dto.position?.trim(),
        isActive: true,
      },
      select: safeUserSelect,
    });

    await this.auditService.record({
      actorId,
      actorEmail,
      action: 'USER_CREATED',
      entityType: 'User',
      entityId: created.id,
      metadata: { email: created.email, roleCode: role.code },
    });

    return created;
  }

  async setActive(
    id: string,
    isActive: boolean,
    actorId?: string,
    actorEmail?: string,
  ) {
    await this.findOne(id);
    const updated = await this.prisma.user.update({
      where: { id },
      data: { isActive },
      select: safeUserSelect,
    });

    await this.auditService.record({
      actorId,
      actorEmail,
      action: isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
      entityType: 'User',
      entityId: id,
    });

    return updated;
  }

  async update(
    id: string,
    dto: UpdateUserDto,
    actorId?: string,
    actorEmail?: string,
  ) {
    await this.findOne(id);
    if (dto.roleId) {
      const role = await this.prisma.role.findUnique({ where: { id: dto.roleId } });
      if (!role) {
        throw new NotFoundException('Указанная роль не найдена.');
      }
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data: {
        fullName: dto.fullName?.trim(),
        roleId: dto.roleId,
        phone: dto.phone?.trim(),
        position: dto.position?.trim(),
      },
      select: safeUserSelect,
    });

    await this.auditService.record({
      actorId,
      actorEmail,
      action: 'USER_UPDATED',
      entityType: 'User',
      entityId: id,
      metadata: { roleId: dto.roleId },
    });

    return updated;
  }

  async resetPassword(
    id: string,
    newPassword: string,
    actorId?: string,
    actorEmail?: string,
  ) {
    await this.findOne(id);
    await this.prisma.user.update({
      where: { id },
      data: { passwordHash: hashPassword(newPassword) },
    });

    await this.auditService.record({
      actorId,
      actorEmail,
      action: 'USER_PASSWORD_RESET',
      entityType: 'User',
      entityId: id,
    });

    return { ok: true };
  }

  async remove(id: string, actorId?: string, actorEmail?: string) {
    if (actorId && id === actorId) {
      throw new ConflictException('Нельзя удалить собственную учётную запись.');
    }

    const user = await this.findOne(id);
    if (user.role.code === 'ADMIN' && user.isActive) {
      const otherAdmins = await this.prisma.user.count({
        where: {
          id: { not: id },
          isActive: true,
          role: { code: 'ADMIN' },
        },
      });
      if (otherAdmins === 0) {
        throw new ConflictException(
          'Нельзя удалить единственного активного администратора системы.',
        );
      }
    }

    await this.prisma.user.delete({ where: { id } });

    await this.auditService.record({
      actorId,
      actorEmail,
      action: 'USER_DELETED',
      entityType: 'User',
      entityId: id,
      metadata: {
        deletedEmail: user.email,
        deletedFullName: user.fullName,
        roleCode: user.role.code,
      },
    });

    return { deleted: true, id };
  }
}
