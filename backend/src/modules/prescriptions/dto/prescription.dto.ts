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
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

const TEXT_WITH_LETTERS_REGEX =
  /^(?=.*[A-Za-zА-Яа-яЁёӘәҒғҚқҢңӨөҰұҮүҺһІі]).+$/;

export class CreatePrescriptionDto {
  @IsUUID()
  admissionId: string;

  @IsEnum(PrescriptionType)
  type: PrescriptionType;

  @IsString()
  @MinLength(2, { message: 'Наименование назначения должно быть не короче 2 символов.' })
  @MaxLength(200)
  @Matches(TEXT_WITH_LETTERS_REGEX, {
    message: 'Наименование назначения должно содержать буквы.',
  })
  name: string;

  @IsOptional()
  @IsString()
  @MinLength(2, { message: 'Дозировка должна быть не короче 2 символов.' })
  @MaxLength(120)
  @Matches(TEXT_WITH_LETTERS_REGEX, {
    message: 'Дозировка должна содержать единицы измерения или текст (например, 200 мл).',
  })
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
  @Matches(TEXT_WITH_LETTERS_REGEX, {
    message: 'Наименование назначения должно содержать буквы.',
  })
  name?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  @Matches(TEXT_WITH_LETTERS_REGEX, {
    message: 'Дозировка должна содержать единицы измерения или текст.',
  })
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
