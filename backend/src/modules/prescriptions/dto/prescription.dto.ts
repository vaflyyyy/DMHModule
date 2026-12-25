import {
  ExecutionStatus,
  PrescriptionStatus,
  PrescriptionType,
} from '@prisma/client';
import {
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreatePrescriptionDto {
  @IsUUID()
  admissionId: string;

  @IsEnum(PrescriptionType)
  type: PrescriptionType;

  @IsString()
  @MinLength(2)
  @MaxLength(200)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  dosage?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  route?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(24)
  frequencyPerDay?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  scheduledTimes?: string[];

  @IsOptional()
  @IsDateString()
  endDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  instructions?: string;
}

export class UpdatePrescriptionStatusDto {
  @IsEnum(PrescriptionStatus)
  status: PrescriptionStatus;
}

export class UpdatePrescriptionDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  dosage?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  route?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(24)
  frequencyPerDay?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  scheduledTimes?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  instructions?: string;
}

export class ExecutePrescriptionDto {
  @IsOptional()
  @IsEnum(ExecutionStatus)
  status?: ExecutionStatus;

  @IsOptional()
  @IsDateString()
  scheduledAt?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}
