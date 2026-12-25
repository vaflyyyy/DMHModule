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
import type { BedStatus } from '@prisma/client';
import { RequirePermissions } from '../../common/security/permissions.decorator';
import {
  AuthGuard,
  PermissionsGuard,
  type AuthenticatedRequest,
} from '../../common/security/rbac.guard';
import { BedsService } from './beds.service';
import { CreateBedDto, UpdateBedStatusDto } from './dto/bed.dto';

@Controller('beds')
@UseGuards(AuthGuard, PermissionsGuard)
export class BedsController {
  constructor(private readonly bedsService: BedsService) {}

  @Get()
  @RequirePermissions('beds:read')
  findAll(@Query('status') status?: BedStatus, @Query('wardId') wardId?: string) {
    return this.bedsService.findAll({ status, wardId });
  }

  @Get('summary')
  @RequirePermissions('beds:read')
  summary() {
    return this.bedsService.getSummary();
  }

  @Post()
  @RequirePermissions('beds:write')
  create(@Body() dto: CreateBedDto) {
    return this.bedsService.create(dto);
  }

  @Patch(':id/status')
  @RequirePermissions('beds:write')
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateBedStatusDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.bedsService.updateStatus(
      id,
      dto,
      req.user?.sub,
      req.user?.email,
    );
  }
}
