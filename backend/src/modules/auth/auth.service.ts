import {
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../common/prisma/prisma.service';
import { verifyPassword } from '../../common/security/password.util';
import { signAccessToken } from '../../common/security/token.util';
import { AuditService } from '../audit/audit.service';
import type { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly auditService: AuditService,
  ) {}

  async login(dto: LoginDto, meta?: { ipAddress?: string; userAgent?: string }) {
    const secret = this.configService.get<string>('AUTH_TOKEN_SECRET') ?? '';
    if (!secret || secret.startsWith('CHANGE_ME')) {
      throw new ServiceUnavailableException(
        'Аутентификация не настроена: задайте безопасный AUTH_TOKEN_SECRET в .env.',
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase().trim() },
      include: { role: true },
    });

    if (!user || !user.isActive) {
      await this.auditService.record({
        actorEmail: dto.email,
        action: 'AUTH_LOGIN_FAILED',
        entityType: 'User',
        metadata: { reason: user ? 'inactive_user' : 'user_not_found' },
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent,
      });
      throw new UnauthorizedException('Неверный email или пароль.');
    }

    const valid = verifyPassword(dto.password, user.passwordHash);
    if (!valid) {
      await this.auditService.record({
        actorId: user.id,
        actorEmail: user.email,
        action: 'AUTH_LOGIN_FAILED',
        entityType: 'User',
        entityId: user.id,
        metadata: { reason: 'invalid_password' },
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent,
      });
      throw new UnauthorizedException('Неверный email или пароль.');
    }

    const ttlSeconds = Number.parseInt(
      this.configService.get<string>('AUTH_TOKEN_TTL_SECONDS') ?? '28800',
      10,
    );
    const accessToken = signAccessToken(
      {
        sub: user.id,
        email: user.email,
        roleCode: user.role.code,
        permissions: user.role.permissions,
      },
      secret,
      Number.isNaN(ttlSeconds) ? 28800 : ttlSeconds,
    );

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    await this.auditService.record({
      actorId: user.id,
      actorEmail: user.email,
      action: 'AUTH_LOGIN_SUCCESS',
      entityType: 'User',
      entityId: user.id,
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
    });

    return {
      accessToken,
      tokenType: 'Bearer',
      expiresIn: Number.isNaN(ttlSeconds) ? 28800 : ttlSeconds,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        position: user.position,
        role: {
          id: user.role.id,
          code: user.role.code,
          name: user.role.name,
          permissions: user.role.permissions,
        },
      },
    };
  }

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        position: true,
        isActive: true,
        lastLoginAt: true,
        role: {
          select: {
            id: true,
            code: true,
            name: true,
            permissions: true,
          },
        },
      },
    });
    if (!user) {
      throw new UnauthorizedException('Пользователь не найден.');
    }
    return user;
  }
}
