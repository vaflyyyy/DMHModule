import { Module } from '@nestjs/common';
import { NurseShiftsController } from './nurse-shifts.controller';
import { NurseShiftsService } from './nurse-shifts.service';

@Module({
  controllers: [NurseShiftsController],
  providers: [NurseShiftsService],
  exports: [NurseShiftsService],
})
export class NurseShiftsModule {}
