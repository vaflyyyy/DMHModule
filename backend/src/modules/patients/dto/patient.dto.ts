import { Gender, PatientStatus } from '@prisma/client';
import {
  IsDateString,
  IsEmail,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreatePatientDto {
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  medicalCardNo: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  externalMisId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  nationalId?: string;

  @IsString()
  @MinLength(1)
  @MaxLength(100)
  lastName: string;

  @IsString()
  @MinLength(1)
  @MaxLength(100)
  firstName: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  middleName?: string;

  @IsDateString()
  birthDate: string;

  @IsEnum(Gender)
  gender: Gender;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  phone?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  address?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  occupation?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  insuranceOrg?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  insuranceNo?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  emergencyContactName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  emergencyContactPhone?: string;

  @IsOptional()
  @IsInt()
  @Min(30)
  @Max(260)
  heightCm?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(400)
  weightKg?: number;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  bloodGroup?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  allergies?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  chronicConditions?: string;
}

export class UpdatePatientDto {
  @IsOptional()
  @IsString()
  @MaxLength(40)
  nationalId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  phone?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  address?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  occupation?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  insuranceOrg?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  insuranceNo?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  emergencyContactName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  emergencyContactPhone?: string;

  @IsOptional()
  @IsInt()
  @Min(30)
  @Max(260)
  heightCm?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(400)
  weightKg?: number;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  bloodGroup?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  allergies?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  chronicConditions?: string;

  @IsOptional()
  @IsEnum(PatientStatus)
  status?: PatientStatus;
}
