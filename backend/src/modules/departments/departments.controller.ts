import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { RequirePermissions } from '../../common/security/permissions.decorator';
import { AuthGuard, PermissionsGuard } from '../../common/security/rbac.guard';
import { DepartmentsService } from './departments.service';
import { CreateDepartmentDto } from './dto/department.dto';

@Controller('departments')
@UseGuards(AuthGuard, PermissionsGuard)
export class DepartmentsController {
  constructor(private readonly departmentsService: DepartmentsService) {}

  @Get()
  @RequirePermissions('beds:read')
  findAll() {
    return this.departmentsService.findAll();
  }

  @Get(':id')
  @RequirePermissions('beds:read')
  findOne(@Param('id') id: string) {
    return this.departmentsService.findOne(id);
  }

  @Post()
  @RequirePermissions('beds:write')
  create(@Body() dto: CreateDepartmentDto) {
    return this.departmentsService.create(dto);
  }
}
