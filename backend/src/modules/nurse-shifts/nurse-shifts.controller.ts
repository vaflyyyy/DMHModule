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
import { RequirePermissions } from '../../common/security/permissions.decorator';
import {
  AuthGuard,
  PermissionsGuard,
  type AuthenticatedRequest,
} from '../../common/security/rbac.guard';
import { CreateNurseShiftDto } from './dto/nurse-shift.dto';
import { NurseShiftsService } from './nurse-shifts.service';

@Controller('nurse-shifts')
@UseGuards(AuthGuard, PermissionsGuard)
export class NurseShiftsController {
  constructor(private readonly nurseShiftsService: NurseShiftsService) {}

  @Get('snapshot')
  @RequirePermissions('beds:read')
  getSnapshot(@Query('departmentId') departmentId?: string) {
    return this.nurseShiftsService.getSnapshot(departmentId);
  }

  @Get()
  @RequirePermissions('beds:read')
  findAll() {
    return this.nurseShiftsService.findAll();
  }

  @Post()
  @RequirePermissions('observations:write')
  create(
    @Body() dto: CreateNurseShiftDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.nurseShiftsService.create(dto, req.user?.sub, req.user?.email);
  }

  @Patch(':id/accept')
  @RequirePermissions('observations:write')
  accept(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.nurseShiftsService.accept(id, req.user?.sub, req.user?.email);
  }
}
