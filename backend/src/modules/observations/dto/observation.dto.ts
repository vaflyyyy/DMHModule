import {
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateObservationDto {
  @IsUUID()
  admissionId: string;

  @IsOptional()
  @IsNumber()
  @Min(33)
  @Max(43)
  temperature?: number;

  @IsOptional()
  @IsInt()
  @Min(40)
  @Max(280)
  systolicBp?: number;

  @IsOptional()
  @IsInt()
  @Min(20)
  @Max(180)
  diastolicBp?: number;

  @IsOptional()
  @IsInt()
  @Min(20)
  @Max(250)
  heartRate?: number;

  @IsOptional()
  @IsInt()
  @Min(40)
  @Max(100)
  spo2?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10000)
  diuresisMl?: number;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}

export class UpdateVitalThresholdsDto {
  @IsOptional()
  @IsNumber()
  @Min(35)
  @Max(42)
  tempHigh?: number;

  @IsOptional()
  @IsNumber()
  @Min(32)
  @Max(37)
  tempLow?: number;

  @IsOptional()
  @IsInt()
  @Min(110)
  @Max(260)
  sbpHigh?: number;

  @IsOptional()
  @IsInt()
  @Min(50)
  @Max(120)
  sbpLow?: number;

  @IsOptional()
  @IsInt()
  @Min(70)
  @Max(160)
  dbpHigh?: number;

  @IsOptional()
  @IsInt()
  @Min(80)
  @Max(220)
  hrHigh?: number;

  @IsOptional()
  @IsInt()
  @Min(25)
  @Max(70)
  hrLow?: number;

  @IsOptional()
  @IsInt()
  @Min(70)
  @Max(99)
  spo2Low?: number;
}
