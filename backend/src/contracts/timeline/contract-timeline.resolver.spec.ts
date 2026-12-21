import {
  resolveContractTimeline,
  type TimelineEvent,
  type TimelineInput,
} from './contract-timeline.resolver';

describe('resolveContractTimeline', () => {
  const date = (value: string) => new Date(value);

  const contract: TimelineInput = {
    originalStartDate: date('2026-01-01'),
    originalEndDate: date('2026-12-31'),
    events: [],
  };

  function event(
    type: TimelineEvent['type'],
    effectiveDate: string,
    overrides: Partial<TimelineEvent> = {},
  ): TimelineEvent {
    return {
      id: `${type}-${effectiveDate}`,
      type,
      effectiveDate: date(effectiveDate),
      recordedAt: date(effectiveDate),
      newEndDate: null,
      suspensionEndDate: null,
      ...overrides,
    };
  }

  it('should recognize an active contract', () => {
    const result = resolveContractTimeline(
      contract,
      date('2026-03-15'),
    );

    expect(result.status).toBe('ACTIVE');
    expect(result.serviceAllowed).toBe(true);
  });

  it('should reject services before the contract starts', () => {
    const result = resolveContractTimeline(
      contract,
      date('2025-12-31'),
    );

    expect(result.status).toBe('BEFORE_START');
    expect(result.serviceAllowed).toBe(false);
  });

  it('should recognize an expired contract', () => {
    const result = resolveContractTimeline(
      contract,
      date('2027-01-01'),
    );

    expect(result.status).toBe('EXPIRED');
  });

  it('should apply an effective extension', () => {
    const result = resolveContractTimeline(
      {
        ...contract,
        events: [
          event('EXTENSION', '2026-12-01', {
            newEndDate: date('2027-06-30'),
          }),
        ],
      },
      date('2027-03-01'),
    );

    expect(result.status).toBe('ACTIVE');
    expect(result.effectiveEndDate).toBe('2027-06-30');
  });

  it('should ignore future contractual events', () => {
    const result = resolveContractTimeline(
      {
        ...contract,
        events: [
          event('EXTENSION', '2026-12-01', {
            newEndDate: date('2027-06-30'),
          }),
        ],
      },
      date('2026-06-01'),
    );

    expect(result.effectiveEndDate).toBe('2026-12-31');
    expect(result.applicableEventIds).toHaveLength(0);
  });

  it('should recognize a suspended contract', () => {
    const result = resolveContractTimeline(
      {
        ...contract,
        events: [
          event('SUSPENSION', '2026-05-01', {
            suspensionEndDate: date('2026-06-30'),
          }),
        ],
      },
      date('2026-05-15'),
    );

    expect(result.status).toBe('SUSPENDED');
    expect(result.serviceAllowed).toBe(false);
  });

  it('should recognize the end of a temporary suspension', () => {
    const result = resolveContractTimeline(
      {
        ...contract,
        events: [
          event('SUSPENSION', '2026-05-01', {
            suspensionEndDate: date('2026-06-30'),
          }),
        ],
      },
      date('2026-07-01'),
    );

    expect(result.status).toBe('ACTIVE');
  });

  it('should apply resumption in chronological order', () => {
    const result = resolveContractTimeline(
      {
        ...contract,
        events: [
          event('RESUMPTION', '2026-07-01'),
          event('SUSPENSION', '2026-05-01'),
        ],
      },
      date('2026-08-01'),
    );

    expect(result.status).toBe('ACTIVE');
    expect(result.serviceAllowed).toBe(true);
  });

  it('should reject services from the termination date', () => {
    const result = resolveContractTimeline(
      {
        ...contract,
        events: [
          event('EARLY_TERMINATION', '2026-10-01'),
        ],
      },
      date('2026-10-01'),
    );

    expect(result.status).toBe('TERMINATED');
    expect(result.serviceAllowed).toBe(false);
  });

  it('should preserve validity before early termination', () => {
    const result = resolveContractTimeline(
      {
        ...contract,
        events: [
          event('EARLY_TERMINATION', '2026-10-01'),
        ],
      },
      date('2026-09-30'),
    );

    expect(result.status).toBe('ACTIVE');
    expect(result.serviceAllowed).toBe(true);
  });
});