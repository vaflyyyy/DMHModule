import { BedStatus } from '@prisma/client';
import {
  IsDateString,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateAdmissionDto {
  @IsUUID()
  patientId: string;

  @IsUUID()
  departmentId: string;

  @IsUUID()
  wardId: string;

  @IsUUID()
  bedId: string;

  @IsOptional()
  @IsUUID()
  attendingDoctorId?: string;

  @IsOptional()
  @IsUUID()
  attendingNurseId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  referralNumber?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  referralDoctor?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  referralOrg?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  diagnosisCode?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  diagnosisText?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  treatmentPlan?: string;

  @IsOptional()
  @IsNumber()
  @Min(0, { message: 'Ставка койко-дня не может быть отрицательной.' })
  @Max(10000000, { message: 'Ставка койко-дня не может превышать 10 000 000 ₽.' })
  bedDailyRate?: number;

  @IsOptional()
  @IsDateString()
  plannedDischargeAt?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}

export class UpdateAdmissionDto {
  @IsOptional()
  @IsUUID()
  attendingDoctorId?: string;

  @IsOptional()
  @IsUUID()
  attendingNurseId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  diagnosisCode?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  diagnosisText?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  treatmentPlan?: string;

  @IsOptional()
  @IsDateString()
  plannedDischargeAt?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}

export class TransferBedDto {
  @IsUUID()
  toBedId: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  reason?: string;

  @IsOptional()
  @IsEnum(BedStatus)
  previousBedStatus?: BedStatus;
}

export class DischargeAdmissionDto {
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  dischargeSummary?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  recommendations?: string;
}
