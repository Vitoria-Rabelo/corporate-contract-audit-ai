import type { ContractEventType } from '../../generated/prisma/client';

export type ContractValidityStatus =
  | 'BEFORE_START'
  | 'ACTIVE'
  | 'SUSPENDED'
  | 'EXPIRED'
  | 'TERMINATED';

export interface TimelineEvent {
  id: string;
  type: ContractEventType;
  effectiveDate: Date;
  recordedAt: Date;
  newEndDate: Date | null;
  suspensionEndDate: Date | null;
}

export interface TimelineInput {
  originalStartDate: Date;
  originalEndDate: Date;
  events: TimelineEvent[];
}

export interface TimelineSnapshot {
  competenceDate: string;
  status: ContractValidityStatus;
  effectiveStartDate: string;
  effectiveEndDate: string;
  terminationDate: string | null;
  effectiveEventId: string | null;
  applicableEventIds: string[];
  serviceAllowed: boolean;
}

function toDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function resolveContractTimeline(
  contract: TimelineInput,
  competenceDate: Date,
): TimelineSnapshot {
  const competence = toDay(competenceDate);
  const startDate = toDay(contract.originalStartDate);

  let endDate = toDay(contract.originalEndDate);
  let terminationDate: string | null = null;
  let suspensionStart: string | null = null;
  let suspensionEnd: string | null = null;

  const applicableEvents = [...contract.events]
    .filter((event) => toDay(event.effectiveDate) <= competence)
    .sort(
      (a, b) =>
        a.effectiveDate.getTime() - b.effectiveDate.getTime() ||
        a.recordedAt.getTime() - b.recordedAt.getTime() ||
        a.id.localeCompare(b.id),
    );

  for (const event of applicableEvents) {
    switch (event.type) {
      case 'EXTENSION':
        if (event.newEndDate) {
          endDate = toDay(event.newEndDate);
        }
        break;

      case 'SUSPENSION':
        suspensionStart = toDay(event.effectiveDate);
        suspensionEnd = event.suspensionEndDate
          ? toDay(event.suspensionEndDate)
          : null;
        break;

      case 'RESUMPTION':
        suspensionStart = null;
        suspensionEnd = null;
        break;

      case 'EARLY_TERMINATION':
        terminationDate ??= toDay(event.effectiveDate);
        break;
    }
  }

  let status: ContractValidityStatus = 'ACTIVE';

  if (competence < startDate) {
    status = 'BEFORE_START';
  } else if (terminationDate && competence >= terminationDate) {
    status = 'TERMINATED';
  } else if (competence > endDate) {
    status = 'EXPIRED';
  } else if (
    suspensionStart &&
    competence >= suspensionStart &&
    (!suspensionEnd || competence <= suspensionEnd)
  ) {
    status = 'SUSPENDED';
  }

  return {
    competenceDate: competence,
    status,
    effectiveStartDate: startDate,
    effectiveEndDate: endDate,
    terminationDate,
    effectiveEventId: applicableEvents.at(-1)?.id ?? null,
    applicableEventIds: applicableEvents.map((event) => event.id),
    serviceAllowed: status === 'ACTIVE',
  };
}