import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { RequirePermissions } from '../common/security/permissions.decorator';
import { AuthGuard, PermissionsGuard } from '../common/security/rbac.guard';
import { ReportsService } from './reports.service';

@Controller('reports')
@UseGuards(AuthGuard, PermissionsGuard)
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('overview')
  @RequirePermissions('reports:read')
  getOverview(
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('departmentId') departmentId?: string,
  ) {
    return this.reportsService.getOverview(from, to, departmentId);
  }
}
