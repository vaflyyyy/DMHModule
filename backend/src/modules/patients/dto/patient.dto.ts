import { Gender, PatientStatus } from '@prisma/client';
import {
  IsDateString,
  IsEmail,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

const NAME_REGEX =
  /^[A-Za-zА-Яа-яЁёӘәҒғҚқҢңӨөҰұҮүҺһІі][A-Za-zА-Яа-яЁёӘәҒғҚқҢңӨөҰұҮүҺһІі\s\-']*$/;
const PHONE_REGEX = /^\+?[0-9\s\-()]{7,20}$/;
const NATIONAL_ID_REGEX = /^\d{12}$/;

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
  @Matches(NATIONAL_ID_REGEX, {
    message: 'ИИН должен состоять ровно из 12 цифр.',
  })
  nationalId?: string;

  @IsString()
  @MinLength(2, { message: 'Фамилия должна содержать не менее 2 символов.' })
  @MaxLength(100)
  @Matches(NAME_REGEX, {
    message:
      'Фамилия может содержать только буквы (кириллица, казахские буквы, латиница), пробел, дефис и апостроф.',
  })
  lastName: string;

  @IsString()
  @MinLength(2, { message: 'Имя должно содержать не менее 2 символов.' })
  @MaxLength(100)
  @Matches(NAME_REGEX, {
    message:
      'Имя может содержать только буквы (кириллица, казахские буквы, латиница), пробел, дефис и апостроф.',
  })
  firstName: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  @Matches(NAME_REGEX, {
    message:
      'Отчество может содержать только буквы (кириллица, казахские буквы, латиница), пробел, дефис и апостроф.',
  })
  middleName?: string;

  @IsDateString()
  birthDate: string;

  @IsEnum(Gender)
  gender: Gender;

  @IsOptional()
  @IsString()
  @Matches(PHONE_REGEX, {
    message: 'Укажите корректный номер телефона (7–20 символов, цифры, +, -, скобки).',
  })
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
  @Matches(NATIONAL_ID_REGEX, {
    message: 'ИИН должен состоять ровно из 12 цифр.',
  })
  nationalId?: string;

  @IsOptional()
  @IsString()
  @Matches(PHONE_REGEX, {
    message: 'Укажите корректный номер телефона (7–20 символов, цифры, +, -, скобки).',
  })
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
