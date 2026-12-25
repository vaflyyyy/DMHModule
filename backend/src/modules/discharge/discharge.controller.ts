import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { AdmissionStatus } from '@prisma/client';
import type { Response } from 'express';
import { RequirePermissions } from '../../common/security/permissions.decorator';
import {
  AuthGuard,
  PermissionsGuard,
  type AuthenticatedRequest,
} from '../../common/security/rbac.guard';
import { AdmissionsService } from '../admissions/admissions.service';
import { DischargeAdmissionDto } from '../admissions/dto/admission.dto';
import { DischargeService } from './discharge.service';
import { CreateDischargeTemplateDto } from './dto/discharge.dto';

@Controller('discharge')
@UseGuards(AuthGuard, PermissionsGuard)
export class DischargeController {
  constructor(
    private readonly admissionsService: AdmissionsService,
    private readonly dischargeService: DischargeService,
  ) {}

  @Get('queue')
  @RequirePermissions('admissions:read')
  getActiveQueue() {
    return this.admissionsService.findAll(AdmissionStatus.ACTIVE);
  }

  @Get('templates')
  @RequirePermissions('admissions:read')
  getTemplates() {
    return this.dischargeService.listTemplates();
  }

  @Post('templates')
  @RequirePermissions('discharge:write')
  createTemplate(@Body() dto: CreateDischargeTemplateDto) {
    return this.dischargeService.createTemplate(dto);
  }

  @Get(':admissionId/pdf')
  @RequirePermissions('admissions:read')
  async downloadPdf(
    @Param('admissionId') admissionId: string,
    @Res() res: Response,
  ) {
    const { filename, buffer } =
      await this.dischargeService.generateSummaryPdf(admissionId);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buffer);
  }

  @Post(':admissionId')
  @RequirePermissions('discharge:write')
  completeDischarge(
    @Param('admissionId') admissionId: string,
    @Body() dto: DischargeAdmissionDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.admissionsService.discharge(
      admissionId,
      dto,
      req.user?.sub,
      req.user?.email,
    );
  }
}
