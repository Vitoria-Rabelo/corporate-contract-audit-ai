import { Prisma } from '../../generated/prisma/client';
import type { ContractEventType } from '../../generated/prisma/enums';

export interface FinancialEvent {
  type: ContractEventType;
  effectiveDate: Date;
  ceilingDelta: Prisma.Decimal | null;
}

export interface FinancialMovement {
  movementType: 'INVOICE' | 'REVERSAL';
  issueDate: Date;
  totalAmount: Prisma.Decimal;
}

export interface FinancialInput {
  initialCeiling: Prisma.Decimal;
  events: FinancialEvent[];
  movements: FinancialMovement[];
}

export function resolveFinancialSnapshot(
  input: FinancialInput,
  asOfDate: Date,
) {
  const referenceDate = asOfDate.toISOString().slice(0, 10);

  let ceilingAdjustments = new Prisma.Decimal(0);
  let grossInvoiced = new Prisma.Decimal(0);
  let reversals = new Prisma.Decimal(0);

  for (const event of input.events) {
    const effectiveDate = event.effectiveDate
      .toISOString()
      .slice(0, 10);

    if (
      event.type !== 'FINANCIAL_AMENDMENT' ||
      effectiveDate > referenceDate
    ) {
      continue;
    }

    if (event.ceilingDelta === null) {
      throw new Error('Financial amendment has no ceiling delta');
    }

    ceilingAdjustments = ceilingAdjustments.plus(
      event.ceilingDelta,
    );
  }

  for (const movement of input.movements) {
    const issueDate = movement.issueDate
      .toISOString()
      .slice(0, 10);

    if (issueDate > referenceDate) {
      continue;
    }

    if (movement.totalAmount.lt(0)) {
      throw new Error('Movement amount must be non-negative');
    }

    if (movement.movementType === 'INVOICE') {
      grossInvoiced = grossInvoiced.plus(
        movement.totalAmount,
      );
    } else {
      reversals = reversals.plus(
        movement.totalAmount,
      );
    }
  }

  const effectiveCeiling = input.initialCeiling.plus(
    ceilingAdjustments,
  );

  const netInvoiced = grossInvoiced.minus(reversals);

  const remainingBalance = effectiveCeiling.minus(
    netInvoiced,
  );

  return {
    asOfDate: referenceDate,
    initialCeiling: input.initialCeiling.toFixed(2),
    ceilingAdjustments: ceilingAdjustments.toFixed(2),
    effectiveCeiling: effectiveCeiling.toFixed(2),
    grossInvoiced: grossInvoiced.toFixed(2),
    reversals: reversals.toFixed(2),
    netInvoiced: netInvoiced.toFixed(2),
    remainingBalance: remainingBalance.toFixed(2),
    insufficientBalance: remainingBalance.lt(0),
  };
}