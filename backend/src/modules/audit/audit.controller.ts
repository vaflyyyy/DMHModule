import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { RequirePermissions } from '../../common/security/permissions.decorator';
import { AuthGuard, PermissionsGuard } from '../../common/security/rbac.guard';
import { AuditService } from './audit.service';

@Controller('audit-logs')
@UseGuards(AuthGuard, PermissionsGuard)
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get()
  @RequirePermissions('audit:read')
  findAll(
    @Query('limit') limit?: string,
    @Query('entityType') entityType?: string,
  ) {
    const parsedLimit = limit ? Number.parseInt(limit, 10) : 50;
    return this.auditService.findRecent(
      Number.isNaN(parsedLimit) ? 50 : parsedLimit,
      entityType,
    );
  }
}
