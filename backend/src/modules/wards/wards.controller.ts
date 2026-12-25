import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { RequirePermissions } from '../../common/security/permissions.decorator';
import { AuthGuard, PermissionsGuard } from '../../common/security/rbac.guard';
import { CreateWardDto } from './dto/ward.dto';
import { WardsService } from './wards.service';

@Controller('wards')
@UseGuards(AuthGuard, PermissionsGuard)
export class WardsController {
  constructor(private readonly wardsService: WardsService) {}

  @Get()
  @RequirePermissions('beds:read')
  findAll(@Query('departmentId') departmentId?: string) {
    return this.wardsService.findAll(departmentId);
  }

  @Get(':id')
  @RequirePermissions('beds:read')
  findOne(@Param('id') id: string) {
    return this.wardsService.findOne(id);
  }

  @Post()
  @RequirePermissions('beds:write')
  create(@Body() dto: CreateWardDto) {
    return this.wardsService.create(dto);
  }
}
