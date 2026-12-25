import { ShiftType } from '@prisma/client';
import {
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateNurseShiftDto {
  @IsUUID()
  departmentId: string;

  @IsEnum(ShiftType)
  shiftType: ShiftType;

  @IsOptional()
  @IsUUID()
  incomingNurseId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(3000)
  patientNotes?: string;

  @IsString()
  @MinLength(3)
  @MaxLength(3000)
  handoverSummary: string;
}
