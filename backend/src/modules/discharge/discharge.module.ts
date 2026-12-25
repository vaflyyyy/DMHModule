import { Module } from '@nestjs/common';
import { AdmissionsModule } from '../admissions/admissions.module';
import { DischargeController } from './discharge.controller';
import { DischargeService } from './discharge.service';

@Module({
  imports: [AdmissionsModule],
  controllers: [DischargeController],
  providers: [DischargeService],
  exports: [DischargeService],
})
export class DischargeModule {}
