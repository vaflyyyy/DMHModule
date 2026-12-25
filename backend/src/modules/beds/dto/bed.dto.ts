import { BedStatus, BedType } from '@prisma/client';
import {
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateBedDto {
  @IsString()
  @MinLength(1)
  @MaxLength(30)
  code: string;

  @IsUUID()
  wardId: string;

  @IsOptional()
  @IsEnum(BedType)
  bedType?: BedType;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  notes?: string;
}

export class UpdateBedStatusDto {
  @IsEnum(BedStatus)
  status: BedStatus;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  notes?: string;
}
