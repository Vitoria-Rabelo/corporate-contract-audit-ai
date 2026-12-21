import { Prisma } from '../../generated/prisma/client';

import {
  resolveUnitPrice,
  type ContractPrice,
} from './unit-price.resolver';

describe('resolveUnitPrice', () => {
  function price(
    id: string,
    unitPrice: string,
    validFrom: string,
    validTo: string | null = null,
    itemCode = 'ITEM-001',
  ): ContractPrice {
    return {
      id,
      itemCode,
      unitPrice: new Prisma.Decimal(unitPrice),
      validFrom: new Date(validFrom),
      validTo: validTo ? new Date(validTo) : null,
    };
  }

  it('should resolve the original unit price', () => {
    const result = resolveUnitPrice(
      [price('original', '100.00', '2026-01-01')],
      'ITEM-001',
      new Date('2026-02-15'),
    );

    expect(result).toEqual({
      status: 'RESOLVED',
      priceId: 'original',
      unitPrice: '100.0000',
    });
  });

  it('should apply the latest effective price when periods overlap', () => {
    const result = resolveUnitPrice(
      [
        price('original', '100.00', '2026-01-01'),
        price('adjustment', '120.00', '2026-03-01'),
      ],
      'ITEM-001',
      new Date('2026-04-15'),
    );

    expect(result).toEqual({
      status: 'RESOLVED',
      priceId: 'adjustment',
      unitPrice: '120.0000',
    });
  });

  it('should ignore future price adjustments', () => {
    const result = resolveUnitPrice(
      [
        price('original', '100.00', '2026-01-01'),
        price('adjustment', '120.00', '2026-03-01'),
      ],
      'ITEM-001',
      new Date('2026-02-15'),
    );

    expect(result).toEqual({
      status: 'RESOLVED',
      priceId: 'original',
      unitPrice: '100.0000',
    });
  });

  it('should include the last valid date', () => {
    const result = resolveUnitPrice(
      [
        price(
          'original',
          '100.00',
          '2026-01-01',
          '2026-02-28',
        ),
      ],
      'ITEM-001',
      new Date('2026-02-28'),
    );

    expect(result.status).toBe('RESOLVED');
  });

  it('should reject expired prices', () => {
    const result = resolveUnitPrice(
      [
        price(
          'original',
          '100.00',
          '2026-01-01',
          '2026-02-28',
        ),
      ],
      'ITEM-001',
      new Date('2026-03-15'),
    );

    expect(result).toEqual({
      status: 'NOT_FOUND',
    });
  });

  it('should ignore prices belonging to another item', () => {
    const result = resolveUnitPrice(
      [
        price(
          'other',
          '200.00',
          '2026-01-01',
          null,
          'ITEM-002',
        ),
      ],
      'ITEM-001',
      new Date('2026-04-15'),
    );

    expect(result).toEqual({
      status: 'NOT_FOUND',
    });
  });

  it('should identify ambiguous effective prices', () => {
    const result = resolveUnitPrice(
      [
        price('price-a', '120.00', '2026-03-01'),
        price('price-b', '130.00', '2026-03-01'),
      ],
      'ITEM-001',
      new Date('2026-04-15'),
    );

    expect(result).toEqual({
      status: 'AMBIGUOUS',
      candidateIds: ['price-a', 'price-b'],
    });
  });
});