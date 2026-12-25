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
import type { PatientStatus } from '@prisma/client';
import { RequirePermissions } from '../../common/security/permissions.decorator';
import {
  AuthGuard,
  PermissionsGuard,
  type AuthenticatedRequest,
} from '../../common/security/rbac.guard';
import { CreatePatientDto, UpdatePatientDto } from './dto/patient.dto';
import { PatientsService } from './patients.service';

@Controller('patients')
@UseGuards(AuthGuard, PermissionsGuard)
export class PatientsController {
  constructor(private readonly patientsService: PatientsService) {}

  @Get()
  @RequirePermissions('patients:read')
  findAll(
    @Query('search') search?: string,
    @Query('status') status?: PatientStatus,
  ) {
    return this.patientsService.findAll({ search, status });
  }

  @Get(':id')
  @RequirePermissions('patients:read')
  findOne(@Param('id') id: string) {
    return this.patientsService.findOne(id);
  }

  @Post()
  @RequirePermissions('patients:write')
  create(@Body() dto: CreatePatientDto, @Req() req: AuthenticatedRequest) {
    return this.patientsService.create(dto, req.user?.sub, req.user?.email);
  }

  @Patch(':id')
  @RequirePermissions('patients:write')
  update(
    @Param('id') id: string,
    @Body() dto: UpdatePatientDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.patientsService.update(id, dto, req.user?.sub, req.user?.email);
  }
}
