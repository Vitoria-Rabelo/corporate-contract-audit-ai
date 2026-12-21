import { Prisma } from '../../generated/prisma/client';

import {
  resolveFinancialSnapshot,
  type FinancialInput,
} from './financial.resolver';

describe('resolveFinancialSnapshot', () => {
  const decimal = (value: string) =>
    new Prisma.Decimal(value);

  const referenceDate = new Date('2026-12-31');

  const input: FinancialInput = {
    initialCeiling: decimal('100000.00'),
    events: [],
    movements: [],
  };

  it('should preserve the original ceiling', () => {
    const result = resolveFinancialSnapshot(
      input,
      referenceDate,
    );

    expect(result.effectiveCeiling).toBe('100000.00');
    expect(result.remainingBalance).toBe('100000.00');
  });

  it('should apply financial amendments', () => {
    const result = resolveFinancialSnapshot(
      {
        ...input,
        events: [
          {
            type: 'FINANCIAL_AMENDMENT',
            effectiveDate: new Date('2026-09-01'),
            ceilingDelta: decimal('25000.00'),
          },
        ],
      },
      referenceDate,
    );

    expect(result.effectiveCeiling).toBe('125000.00');
  });

  it('should ignore future financial amendments', () => {
    const result = resolveFinancialSnapshot(
      {
        ...input,
        events: [
          {
            type: 'FINANCIAL_AMENDMENT',
            effectiveDate: new Date('2027-01-01'),
            ceilingDelta: decimal('25000.00'),
          },
        ],
      },
      referenceDate,
    );

    expect(result.effectiveCeiling).toBe('100000.00');
  });

  it('should not increase the ceiling for extensions', () => {
    const result = resolveFinancialSnapshot(
      {
        ...input,
        events: [
          {
            type: 'EXTENSION',
            effectiveDate: new Date('2026-11-01'),
            ceilingDelta: null,
          },
        ],
      },
      referenceDate,
    );

    expect(result.effectiveCeiling).toBe('100000.00');
  });

  it('should subtract reversals from gross invoicing', () => {
    const result = resolveFinancialSnapshot(
      {
        ...input,
        movements: [
          {
            movementType: 'INVOICE',
            issueDate: new Date('2026-04-01'),
            totalAmount: decimal('50000.00'),
          },
          {
            movementType: 'REVERSAL',
            issueDate: new Date('2026-05-01'),
            totalAmount: decimal('10000.00'),
          },
        ],
      },
      referenceDate,
    );

    expect(result.grossInvoiced).toBe('50000.00');
    expect(result.reversals).toBe('10000.00');
    expect(result.netInvoiced).toBe('40000.00');
    expect(result.remainingBalance).toBe('60000.00');
  });

  it('should identify insufficient contract balance', () => {
    const result = resolveFinancialSnapshot(
      {
        ...input,
        movements: [
          {
            movementType: 'INVOICE',
            issueDate: new Date('2026-04-01'),
            totalAmount: decimal('110000.00'),
          },
        ],
      },
      referenceDate,
    );

    expect(result.remainingBalance).toBe('-10000.00');
    expect(result.insufficientBalance).toBe(true);
  });

  it('should preserve decimal precision', () => {
    const result = resolveFinancialSnapshot(
      {
        ...input,
        movements: [
          {
            movementType: 'INVOICE',
            issueDate: new Date('2026-04-01'),
            totalAmount: decimal('0.10'),
          },
          {
            movementType: 'INVOICE',
            issueDate: new Date('2026-04-02'),
            totalAmount: decimal('0.20'),
          },
        ],
      },
      referenceDate,
    );

    expect(result.netInvoiced).toBe('0.30');
    expect(result.remainingBalance).toBe('99999.70');
  });
});