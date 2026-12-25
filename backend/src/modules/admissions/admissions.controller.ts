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
import type { AdmissionStatus } from '@prisma/client';
import { RequirePermissions } from '../../common/security/permissions.decorator';
import {
  AuthGuard,
  PermissionsGuard,
  type AuthenticatedRequest,
} from '../../common/security/rbac.guard';
import { AdmissionsService } from './admissions.service';
import {
  CreateAdmissionDto,
  DischargeAdmissionDto,
  TransferBedDto,
  UpdateAdmissionDto,
} from './dto/admission.dto';

@Controller('admissions')
@UseGuards(AuthGuard, PermissionsGuard)
export class AdmissionsController {
  constructor(private readonly admissionsService: AdmissionsService) {}

  @Get()
  @RequirePermissions('admissions:read')
  findAll(@Query('status') status?: AdmissionStatus) {
    return this.admissionsService.findAll(status);
  }

  @Get(':id')
  @RequirePermissions('admissions:read')
  findOne(@Param('id') id: string) {
    return this.admissionsService.findOne(id);
  }

  @Post()
  @RequirePermissions('admissions:write')
  create(@Body() dto: CreateAdmissionDto, @Req() req: AuthenticatedRequest) {
    return this.admissionsService.create(dto, req.user?.sub, req.user?.email);
  }

  @Patch(':id')
  @RequirePermissions('admissions:write')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateAdmissionDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.admissionsService.update(id, dto, req.user?.sub, req.user?.email);
  }

  @Post(':id/transfer')
  @RequirePermissions('beds:write')
  transferBed(
    @Param('id') id: string,
    @Body() dto: TransferBedDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.admissionsService.transferBed(
      id,
      dto,
      req.user?.sub,
      req.user?.email,
    );
  }

  @Post(':id/discharge')
  @RequirePermissions('discharge:write')
  discharge(
    @Param('id') id: string,
    @Body() dto: DischargeAdmissionDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.admissionsService.discharge(
      id,
      dto,
      req.user?.sub,
      req.user?.email,
    );
  }
}
