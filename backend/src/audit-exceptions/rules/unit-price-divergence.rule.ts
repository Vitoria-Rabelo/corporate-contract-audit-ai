import { Prisma } from '../../generated/prisma/client';
import {
  resolveUnitPrice,
  type ContractPrice,
} from '../../contracts/financial/unit-price.resolver';

export interface AuditInvoice {
  id: string;
  documentNumber: string;
  bulletinRef: string | null;
  movementType: 'INVOICE' | 'REVERSAL';
  quantity: Prisma.Decimal;
  unitPrice: Prisma.Decimal;
  totalAmount: Prisma.Decimal;
}

export interface AuditMeasurement {
  id: string;
  bulletinId: string;
  itemCode: string;
  serviceDate: Date;
}

export function evaluateUnitPriceDivergence(
  invoice: AuditInvoice,
  measurements: AuditMeasurement[],
  prices: ContractPrice[],
) {
  if (invoice.movementType === 'REVERSAL') {
    return {
      status: 'SKIPPED' as const,
    };
  }

  if (!invoice.bulletinRef) {
    return {
      status: 'REVIEW_REQUIRED' as const,
      reason: 'MISSING_BULLETIN_REFERENCE',
    };
  }

  const candidates = measurements.filter(
    (measurement) =>
      measurement.bulletinId === invoice.bulletinRef,
  );

  if (candidates.length !== 1) {
    return {
      status: 'REVIEW_REQUIRED' as const,
      reason: candidates.length === 0
        ? 'MISSING_MEASUREMENT'
        : 'AMBIGUOUS_MEASUREMENT',
    };
  }

  const measurement = candidates[0];

  const resolution = resolveUnitPrice(
    prices,
    measurement.itemCode,
    measurement.serviceDate,
  );

  if (resolution.status !== 'RESOLVED') {
    return {
      status: 'REVIEW_REQUIRED' as const,
      reason: resolution.status === 'NOT_FOUND'
        ? 'PRICE_NOT_FOUND'
        : 'AMBIGUOUS_PRICE',
    };
  }

  const expectedUnitPrice = new Prisma.Decimal(
    resolution.unitPrice,
  );

  const expectedAmount = invoice.quantity
    .mul(expectedUnitPrice)
    .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

  const chargedAmount = invoice.quantity
    .mul(invoice.unitPrice)
    .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

  if (!chargedAmount.eq(invoice.totalAmount)) {
    return {
      status: 'REVIEW_REQUIRED' as const,
      reason: 'INVOICE_TOTAL_MISMATCH',
    };
  }

  const differenceAmount = chargedAmount.minus(
    expectedAmount,
  );

  return {
    status: expectedUnitPrice.eq(invoice.unitPrice)
      ? 'MATCH' as const
      : 'DIVERGENCE' as const,
    type: 'UNIT_PRICE_DIVERGENCE' as const,
    invoiceId: invoice.id,
    documentNumber: invoice.documentNumber,
    measurementId: measurement.id,
    bulletinId: measurement.bulletinId,
    itemCode: measurement.itemCode,
    priceId: resolution.priceId,
    competenceDate: measurement.serviceDate
      .toISOString()
      .slice(0, 10),
    quantity: invoice.quantity.toFixed(4),
    expectedUnitPrice: expectedUnitPrice.toFixed(4),
    chargedUnitPrice: invoice.unitPrice.toFixed(4),
    expectedAmount: expectedAmount.toFixed(2),
    chargedAmount: chargedAmount.toFixed(2),
    differenceAmount: differenceAmount.toFixed(2),
  };
}