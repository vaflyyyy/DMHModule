import {
  Body,
  Controller,
  Get,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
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
  CreateObservationDto,
  UpdateVitalThresholdsDto,
} from './dto/observation.dto';
import { ObservationsService } from './observations.service';

@Controller('observations')
@UseGuards(AuthGuard, PermissionsGuard)
export class ObservationsController {
  constructor(private readonly observationsService: ObservationsService) {}

  @Get()
  @RequirePermissions('observations:read')
  findAll(
    @Query('admissionId') admissionId?: string,
    @Query('alertsOnly') alertsOnly?: string,
  ) {
    return this.observationsService.findAll({
      admissionId,
      alertsOnly: alertsOnly === 'true',
    });
  }

  @Get('alerts')
  @RequirePermissions('observations:read')
  getAlerts() {
    return this.observationsService.getActiveAlerts();
  }

  @Get('thresholds')
  @RequirePermissions('observations:read')
  getThresholds() {
    return this.observationsService.getThresholds();
  }

  @Patch('thresholds')
  @Roles('ADMIN', 'DOCTOR')
  @RequirePermissions('observations:thresholds:write')
  updateThresholds(
    @Body() dto: UpdateVitalThresholdsDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.observationsService.updateThresholds(dto, req.user!, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }

  @Post()
  @RequirePermissions('observations:write')
  create(
    @Body() dto: CreateObservationDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.observationsService.create(
      dto,
      req.user?.sub,
      req.user?.email,
    );
  }
}
