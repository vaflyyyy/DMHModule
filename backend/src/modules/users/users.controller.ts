import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { RequirePermissions } from '../../common/security/permissions.decorator';
import {
  AuthGuard,
  PermissionsGuard,
  type AuthenticatedRequest,
} from '../../common/security/rbac.guard';
import {
  CreateUserDto,
  ResetUserPasswordDto,
  UpdateUserDto,
  UpdateUserStatusDto,
} from './dto/user.dto';
import { UsersService } from './users.service';

@Controller('users')
@UseGuards(AuthGuard, PermissionsGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @RequirePermissions('users:read')
  findAll() {
    return this.usersService.findAll();
  }

  @Get('staff')
  @RequirePermissions('admissions:read')
  findStaff() {
    return this.usersService.findStaff();
  }

  @Get(':id')
  @RequirePermissions('users:read')
  findOne(@Param('id') id: string) {
    return this.usersService.findOne(id);
  }

  @Post()
  @RequirePermissions('users:write')
  create(@Body() dto: CreateUserDto, @Req() req: AuthenticatedRequest) {
    return this.usersService.create(dto, req.user?.sub, req.user?.email);
  }

  @Patch(':id/status')
  @RequirePermissions('users:write')
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateUserStatusDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.usersService.setActive(
      id,
      dto.isActive,
      req.user?.sub,
      req.user?.email,
    );
  }

  @Patch(':id')
  @RequirePermissions('users:write')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateUserDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.usersService.update(id, dto, req.user?.sub, req.user?.email);
  }

  @Patch(':id/password')
  @RequirePermissions('users:write')
  resetPassword(
    @Param('id') id: string,
    @Body() dto: ResetUserPasswordDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.usersService.resetPassword(
      id,
      dto.password,
      req.user?.sub,
      req.user?.email,
    );
  }

  @Delete(':id')
  @RequirePermissions('users:write')
  remove(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.usersService.remove(id, req.user?.sub, req.user?.email);
  }
}
