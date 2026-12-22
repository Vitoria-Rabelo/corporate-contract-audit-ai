import { cookies } from 'next/headers';
import { BACKEND_URL, SESSION_COOKIE } from './session';

export interface Paginated<T> {
  data: T[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface Contract {
  id: string;
  code: string;
  categoryCode: string;
  originalStartDate: string;
  originalEndDate: string;
  initialCeiling: string;
}

export interface AuditException {
  id: string;
  contractId: string;
  type: string;
  status: 'PENDING' | 'CONFIRMED' | 'REJECTED';
  severity: string;
  title: string;
  description: string;
  competenceDate: string | null;
  expectedAmount: string | null;
  chargedAmount: string | null;
  differenceAmount: string | null;
  clauseReference: string | null;
  clauseText: string | null;
  calculationDetails: Record<string, unknown> | null;
  contract: {
    id: string;
    code: string;
  };
}

export interface ContractTimeline {
  events: {
    id: string;
    type: string;
    effectiveDate: string;
    description: string | null;
  }[];
  snapshot: {
    competenceDate: string;
    status: string;
    effectiveEventId: string | null;
    applicableEventIds: string[];
    effectiveEndDate: string;
  };
}

export interface FinancialSnapshot {
  asOfDate: string;
  effectiveCeiling: string;
  grossInvoiced: string;
  reversals: string;
  netInvoiced: string;
  remainingBalance: string;
}

export async function getAuditJson<T>(
  path: string,
): Promise<T | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;

  if (!token) {
    return null;
  }

  try {
    const response = await fetch(`${BACKEND_URL}${path}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: 'no-store',
    });

    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

export function formatMoney(value?: string | null) {
  if (value == null) {
    return '—';
  }

  const [integer, fraction = ''] = value.split('.');
  const formatted = integer.replace(/\B(?=(\d{3})+(?!\d))/g, '.');

  return `R$ ${formatted},${fraction.padEnd(2, '0').slice(0, 2)}`;
}

export function formatDate(value?: string | null) {
  if (!value) {
    return '—';
  }

  return value.slice(0, 10).split('-').reverse().join('/');
}

export const statusLabels: Record<string, string> = {
  PENDING: 'Pendente',
  CONFIRMED: 'Confirmada',
  REJECTED: 'Rejeitada',
  ACTIVE: 'Vigente',
  BEFORE_START: 'Não iniciado',
  SUSPENDED: 'Suspenso',
  EXPIRED: 'Expirado',
  TERMINATED: 'Encerrado',
};

export const exceptionLabels: Record<string, string> = {
  UNIT_PRICE_DIVERGENCE: 'Divergência de preço unitário',
  QUANTITY_DIVERGENCE: 'Divergência de quantidade',
  SLA_DIVERGENCE: 'Divergência de SLA',
  OUTSIDE_VALIDITY: 'Fora da vigência',
  SUSPENDED_SERVICE: 'Serviço suspenso',
  AFTER_TERMINATION: 'Após encerramento',
  INSUFFICIENT_BALANCE: 'Saldo insuficiente',
  MISSING_MEASUREMENT: 'Medição ausente',
};

export const roleLabels: Record<string, string> = {
  AUDITOR: 'Auditor',
  ADMIN: 'Administrador',
  READ_ONLY: 'Somente leitura',
};
