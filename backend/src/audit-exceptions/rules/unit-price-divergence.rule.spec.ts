import { Prisma } from '../../generated/prisma/client';
import type { ContractPrice } from '../../contracts/financial/unit-price.resolver';

import {
  evaluateUnitPriceDivergence,
  type AuditInvoice,
  type AuditMeasurement,
} from './unit-price-divergence.rule';

describe('evaluateUnitPriceDivergence', () => {
  const decimal = (value: string) =>
    new Prisma.Decimal(value);

  const invoice: AuditInvoice = {
    id: 'invoice-1',
    documentNumber: 'MIRO-001',
    bulletinRef: 'BOL-001',
    movementType: 'INVOICE',
    quantity: decimal('200'),
    unitPrice: decimal('130'),
    totalAmount: decimal('26000'),
  };

  const measurement: AuditMeasurement = {
    id: 'measurement-1',
    bulletinId: 'BOL-001',
    itemCode: 'ITEM-001',
    serviceDate: new Date('2026-04-15'),
  };

  const prices: ContractPrice[] = [
    {
      id: 'price-1',
      itemCode: 'ITEM-001',
      unitPrice: decimal('100'),
      validFrom: new Date('2026-01-01'),
      validTo: null,
    },
    {
      id: 'price-2',
      itemCode: 'ITEM-001',
      unitPrice: decimal('120'),
      validFrom: new Date('2026-03-01'),
      validTo: null,
    },
  ];

  it('should detect an overcharged unit price', () => {
    const result = evaluateUnitPriceDivergence(
      invoice,
      [measurement],
      prices,
    );

    expect(result).toMatchObject({
      status: 'DIVERGENCE',
      type: 'UNIT_PRICE_DIVERGENCE',
      expectedAmount: '24000.00',
      chargedAmount: '26000.00',
      differenceAmount: '2000.00',
      priceId: 'price-2',
    });
  });

  it('should accept a correct unit price', () => {
    const result = evaluateUnitPriceDivergence(
      {
        ...invoice,
        unitPrice: decimal('120'),
        totalAmount: decimal('24000'),
      },
      [measurement],
      prices,
    );

    expect(result.status).toBe('MATCH');
  });

  it('should identify a missing measurement', () => {
    const result = evaluateUnitPriceDivergence(
      invoice,
      [],
      prices,
    );

    expect(result).toEqual({
      status: 'REVIEW_REQUIRED',
      reason: 'MISSING_MEASUREMENT',
    });
  });

  it('should identify a missing bulletin reference', () => {
    const result = evaluateUnitPriceDivergence(
      { ...invoice, bulletinRef: null },
      [measurement],
      prices,
    );

    expect(result).toEqual({
      status: 'REVIEW_REQUIRED',
      reason: 'MISSING_BULLETIN_REFERENCE',
    });
  });

  it('should identify multiple matching measurements', () => {
    const result = evaluateUnitPriceDivergence(
      invoice,
      [
        measurement,
        { ...measurement, id: 'measurement-2' },
      ],
      prices,
    );

    expect(result).toEqual({
      status: 'REVIEW_REQUIRED',
      reason: 'AMBIGUOUS_MEASUREMENT',
    });
  });

  it('should skip reversal movements', () => {
    const result = evaluateUnitPriceDivergence(
      { ...invoice, movementType: 'REVERSAL' },
      [measurement],
      prices,
    );

    expect(result.status).toBe('SKIPPED');
  });

  it('should identify a missing contractual price', () => {
    const result = evaluateUnitPriceDivergence(
      invoice,
      [measurement],
      [],
    );

    expect(result).toEqual({
      status: 'REVIEW_REQUIRED',
      reason: 'PRICE_NOT_FOUND',
    });
  });

  it('should identify an inconsistent invoice total', () => {
    const result = evaluateUnitPriceDivergence(
      {
        ...invoice,
        totalAmount: decimal('25000'),
      },
      [measurement],
      prices,
    );

    expect(result).toEqual({
      status: 'REVIEW_REQUIRED',
      reason: 'INVOICE_TOTAL_MISMATCH',
    });
  });
});