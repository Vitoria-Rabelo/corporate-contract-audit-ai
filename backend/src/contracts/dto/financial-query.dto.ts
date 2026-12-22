import {
  IsDateString,
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

export class FinancialSnapshotDto {
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  asOfDate!: string;
}

export class UnitPriceQueryDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  itemCode!: string;

  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  serviceDate!: string;
}
