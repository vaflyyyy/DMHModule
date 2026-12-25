import { Controller, Get, NotImplementedException, UseGuards } from '@nestjs/common';
import { RequirePermissions } from '../../common/security/permissions.decorator';
import { AuthGuard, PermissionsGuard } from '../../common/security/rbac.guard';

@Controller('treatments')
@UseGuards(AuthGuard, PermissionsGuard)
export class TreatmentsController {
  @Get('meta')
  @RequirePermissions('admissions:read')
  getModuleInfo() {
    return {
      module: 'treatments',
      status: 'phase_2_planned',
      message: 'Схема курсов лечения и процедур будет добавлена на этапе 2.',
    };
  }

  @Get()
  @RequirePermissions('admissions:read')
  findAll() {
    throw new NotImplementedException(
      'Модуль treatments подготовлен архитектурно; таблицы БД планируются на этапе 2.',
    );
  }
}
