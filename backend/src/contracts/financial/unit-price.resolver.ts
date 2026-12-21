import type { Prisma } from '../../generated/prisma/client';

export interface ContractPrice {
  id: string;
  itemCode: string;
  unitPrice: Prisma.Decimal;
  validFrom: Date;
  validTo: Date | null;
}

export type UnitPriceResolution =
  | {
      status: 'RESOLVED';
      priceId: string;
      unitPrice: string;
    }
  | {
      status: 'NOT_FOUND';
    }
  | {
      status: 'AMBIGUOUS';
      candidateIds: string[];
    };

function toDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function resolveUnitPrice(
  prices: ContractPrice[],
  itemCode: string,
  serviceDate: Date,
): UnitPriceResolution {
  const competence = toDay(serviceDate);

  const applicablePrices = prices
    .filter(
      (price) =>
        price.itemCode === itemCode &&
        toDay(price.validFrom) <= competence &&
        (!price.validTo || toDay(price.validTo) >= competence),
    )
    .sort(
      (a, b) =>
        b.validFrom.getTime() - a.validFrom.getTime() ||
        a.id.localeCompare(b.id),
    );

  if (!applicablePrices.length) {
    return { status: 'NOT_FOUND' };
  }

  const latestPrice = applicablePrices[0];

  const candidates = applicablePrices.filter(
    (price) =>
      toDay(price.validFrom) === toDay(latestPrice.validFrom),
  );

  if (candidates.length > 1) {
    return {
      status: 'AMBIGUOUS',
      candidateIds: candidates.map((price) => price.id),
    };
  }

  return {
    status: 'RESOLVED',
    priceId: latestPrice.id,
    unitPrice: latestPrice.unitPrice.toFixed(4),
  };
}