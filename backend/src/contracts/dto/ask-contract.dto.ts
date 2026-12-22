import {
  IsString,
  IsOptional,
  IsIn,
  IsUUID,
  IsDateString,
  Length,
  Matches,
} from 'class-validator';

export class AskContractDto {
  @IsString()
  @Length(1, 1000)
  @Matches(/\S/)
  question!: string;

  @IsIn(['QA', 'NOTIFICATION'])
  purpose: 'QA' | 'NOTIFICATION' = 'QA';

  @IsOptional()
  @IsUUID()
  exceptionId?: string;

  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  competenceDate?: string;

  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  asOfDate?: string;
}
