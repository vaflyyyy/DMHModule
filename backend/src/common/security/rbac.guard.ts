import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { AuditService } from '../../modules/audit/audit.service';
import {
  IS_PUBLIC_KEY,
  REQUIRED_PERMISSIONS_KEY,
  REQUIRED_ROLES_KEY,
} from './permissions.decorator';
import { type AccessTokenPayload, verifyAccessToken } from './token.util';

export interface AuthenticatedRequest extends Request {
  user?: AccessTokenPayload;
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly configService: ConfigService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authHeader = request.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Требуется авторизация (Bearer token).');
    }

    const token = authHeader.slice('Bearer '.length).trim();
    const secret = this.configService.get<string>('AUTH_TOKEN_SECRET') ?? '';
    const payload = verifyAccessToken(token, secret);
    if (!payload) {
      throw new UnauthorizedException('Недействительный или истекший токен доступа.');
    }

    request.user = payload;
    return true;
  }
}

const STRICT_EXPLICIT_PERMISSIONS = new Set(['prescriptions:execute']);

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Optional() private readonly auditService?: AuditService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles =
      this.reflector.getAllAndOverride<string[]>(REQUIRED_ROLES_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];

    const requiredPermissions =
      this.reflector.getAllAndOverride<string[]>(REQUIRED_PERMISSIONS_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];

    if (requiredRoles.length === 0 && requiredPermissions.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = request.user;
    if (!user) {
      throw new UnauthorizedException('Пользователь не аутентифицирован.');
    }

    if (requiredRoles.length > 0 && !requiredRoles.includes(user.roleCode)) {
      void this.auditService?.record({
        actorId: user.sub,
        actorEmail: user.email,
        action: 'RBAC_ACCESS_DENIED',
        entityType: 'Authorization',
        metadata: {
          method: request.method,
          path: request.url,
          roleCode: user.roleCode,
          requiredRoles,
        },
        ipAddress: request.ip,
        userAgent: request.headers['user-agent'],
      });
      throw new ForbiddenException('Недостаточно прав (роль не разрешена).');
    }

    const hasAllPermissions = requiredPermissions.every((perm) => {
      if (STRICT_EXPLICIT_PERMISSIONS.has(perm)) {
        return user.permissions.includes(perm);
      }
      return user.permissions.includes('*') || user.permissions.includes(perm);
    });

    if (!hasAllPermissions) {
      void this.auditService?.record({
        actorId: user.sub,
        actorEmail: user.email,
        action: 'RBAC_ACCESS_DENIED',
        entityType: 'Authorization',
        metadata: {
          method: request.method,
          path: request.url,
          roleCode: user.roleCode,
          requiredPermissions,
        },
        ipAddress: request.ip,
        userAgent: request.headers['user-agent'],
      });
      throw new ForbiddenException('Недостаточно прав для выполнения операции.');
    }

    return true;
  }
}
