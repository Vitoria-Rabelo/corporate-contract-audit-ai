import { subject } from '@casl/ability';
import { Role } from '../generated/prisma/enums';
import { AbilityFactory, Action } from './ability.factory';

describe('AbilityFactory', () => {
  const factory = new AbilityFactory();
  const regionalId = 'regional-ne';
  const otherRegionalId = 'regional-se';

  it.each([Role.ADMIN, Role.AUDITOR, Role.READ_ONLY])(
    'should allow %s to read contracts from their own regional',
    (role) => {
      const ability = factory.createForUser({ role, regionalId });

      expect(
        ability.can(Action.READ, subject('Contract', { regionalId })),
      ).toBe(true);
    },
  );

  it.each([Role.ADMIN, Role.AUDITOR, Role.READ_ONLY])(
    'should prevent %s from reading contracts from another regional',
    (role) => {
      const ability = factory.createForUser({ role, regionalId });

      expect(
        ability.can(
          Action.READ,
          subject('Contract', { regionalId: otherRegionalId }),
        ),
      ).toBe(false);
    },
  );

  it('should allow an auditor to decide on an exception', () => {
    const ability = factory.createForUser({
      role: Role.AUDITOR,
      regionalId,
    });

    expect(
      ability.can(
        Action.DECIDE,
        subject('AuditException', { regionalId }),
      ),
    ).toBe(true);
  });

  it('should prevent an auditor from deciding on another regional', () => {
    const ability = factory.createForUser({
      role: Role.AUDITOR,
      regionalId,
    });

    expect(
      ability.can(
        Action.DECIDE,
        subject('AuditException', { regionalId: otherRegionalId }),
      ),
    ).toBe(false);
  });

  it('should prevent read-only users from deciding on exceptions', () => {
    const ability = factory.createForUser({
      role: Role.READ_ONLY,
      regionalId,
    });

    expect(
      ability.can(
        Action.DECIDE,
        subject('AuditException', { regionalId }),
      ),
    ).toBe(false);
  });

  it('should allow administrators to manage users in their regional', () => {
    const ability = factory.createForUser({
      role: Role.ADMIN,
      regionalId,
    });

    expect(
      ability.can(
        Action.MANAGE_USERS,
        subject('User', { regionalId }),
      ),
    ).toBe(true);
  });

  it('should prevent administrators from managing users in another regional', () => {
    const ability = factory.createForUser({
      role: Role.ADMIN,
      regionalId,
    });

    expect(
      ability.can(
        Action.MANAGE_USERS,
        subject('User', { regionalId: otherRegionalId }),
      ),
    ).toBe(false);
  });
});