import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { PrescriptionStatus, PrescriptionType } from '@prisma/client';
import {
  RequirePermissions,
  Roles,
} from '../../common/security/permissions.decorator';
import {
  AuthGuard,
  PermissionsGuard,
  type AuthenticatedRequest,
} from '../../common/security/rbac.guard';
import {
  CreatePrescriptionDto,
  ExecutePrescriptionDto,
  UpdatePrescriptionDto,
  UpdatePrescriptionStatusDto,
} from './dto/prescription.dto';
import { PrescriptionsService } from './prescriptions.service';

@Controller('prescriptions')
@UseGuards(AuthGuard, PermissionsGuard)
export class PrescriptionsController {
  constructor(private readonly prescriptionsService: PrescriptionsService) {}

  @Get()
  @RequirePermissions('prescriptions:read')
  findAll(
    @Query('admissionId') admissionId?: string,
    @Query('status') status?: PrescriptionStatus,
    @Query('type') type?: PrescriptionType,
  ) {
    return this.prescriptionsService.findAll({ admissionId, status, type });
  }

  @Get('alerts')
  @RequirePermissions('prescriptions:read')
  getAlerts() {
    return this.prescriptionsService.getMissedAlerts();
  }

  @Post()
  @RequirePermissions('prescriptions:write')
  create(
    @Body() dto: CreatePrescriptionDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.prescriptionsService.create(
      dto,
      req.user?.sub,
      req.user?.email,
    );
  }

  @Patch(':id')
  @Roles('DOCTOR', 'ADMIN')
  @RequirePermissions('prescriptions:write')
  update(
    @Param('id') id: string,
    @Body() dto: UpdatePrescriptionDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.prescriptionsService.update(id, dto, req.user!, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }

  @Patch(':id/status')
  @Roles('DOCTOR', 'ADMIN')
  @RequirePermissions('prescriptions:write')
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdatePrescriptionStatusDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.prescriptionsService.updateStatus(
      id,
      dto.status,
      req.user?.sub,
      req.user?.email,
    );
  }

  @Post(':id/execute')
  @Roles('NURSE')
  @RequirePermissions('prescriptions:execute')
  execute(
    @Param('id') id: string,
    @Body() dto: ExecutePrescriptionDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.prescriptionsService.execute(id, dto, req.user!, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }
}
