import { Controller, Get, Inject } from '@nestjs/common';
import { Public } from '../../common/security/permissions.decorator';
import { DCH_MIS_ADAPTER, type DchMisAdapterPort } from './dch-mis.port';

@Controller('integrations/dch')
export class IntegrationsController {
  constructor(
    @Inject(DCH_MIS_ADAPTER)
    private readonly dchMisAdapter: DchMisAdapterPort,
  ) {}

  @Public()
  @Get('status')
  getStatus() {
    return this.dchMisAdapter.getStatus();
  }

  @Public()
  @Get('contracts')
  getContracts() {
    return this.dchMisAdapter.getContracts();
  }
}
