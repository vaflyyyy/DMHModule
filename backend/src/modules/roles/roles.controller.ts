import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { RequirePermissions } from '../../common/security/permissions.decorator';
import { AuthGuard, PermissionsGuard } from '../../common/security/rbac.guard';
import { CreateRoleDto } from './dto/role.dto';
import { RolesService } from './roles.service';

@Controller('roles')
@UseGuards(AuthGuard, PermissionsGuard)
export class RolesController {
  constructor(private readonly rolesService: RolesService) {}

  @Get()
  @RequirePermissions('users:read')
  findAll() {
    return this.rolesService.findAll();
  }

  @Get(':id')
  @RequirePermissions('users:read')
  findOne(@Param('id') id: string) {
    return this.rolesService.findOne(id);
  }

  @Post()
  @RequirePermissions('roles:write')
  create(@Body() dto: CreateRoleDto) {
    return this.rolesService.create(dto);
  }
}
