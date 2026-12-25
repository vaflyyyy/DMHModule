import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateDischargeTemplateDto {
  @IsString()
  @MinLength(2)
  @MaxLength(50)
  code: string;

  @IsString()
  @MinLength(2)
  @MaxLength(160)
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  diagnosisCode?: string;

  @IsString()
  @MinLength(5)
  @MaxLength(4000)
  summaryTemplate: string;

  @IsString()
  @MinLength(5)
  @MaxLength(2000)
  recommendationsTemplate: string;
}
