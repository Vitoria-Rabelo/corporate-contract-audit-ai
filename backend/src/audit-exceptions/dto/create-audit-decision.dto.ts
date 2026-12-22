import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { DecisionType, FeedbackReason } from '../../generated/prisma/enums';

export class CreateAuditDecisionDto {
  @IsEnum(DecisionType)
  decision!: DecisionType;

  @IsOptional()
  @IsEnum(FeedbackReason)
  reason?: FeedbackReason;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  feedback?: string;
}
