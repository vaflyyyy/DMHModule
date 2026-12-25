import { Global, Module } from '@nestjs/common';
import { DCH_MIS_ADAPTER } from './dch-mis.port';
import { IntegrationsController } from './integrations.controller';
import { UnconfiguredDchMisAdapter } from './unconfigured-dch-mis.adapter';

@Global()
@Module({
  controllers: [IntegrationsController],
  providers: [
    {
      provide: DCH_MIS_ADAPTER,
      useClass: UnconfiguredDchMisAdapter,
    },
  ],
  exports: [DCH_MIS_ADAPTER],
})
export class IntegrationsModule {}
