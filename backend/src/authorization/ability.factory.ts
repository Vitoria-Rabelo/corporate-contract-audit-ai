import { Injectable } from '@nestjs/common';
import {
  AbilityBuilder,
  createMongoAbility,
  type MongoAbility,
  type ForcedSubject,
} from '@casl/ability';
import { Role } from '../generated/prisma/enums';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';

export enum Action {
  READ = 'read',
  DECIDE = 'decide',
  MANAGE_USERS = 'manage_users',
}

export type Resource = 'Contract' | 'AuditException' | 'User';

type RegionalSubject = ForcedSubject<Resource> & {
  regionalId: string;
};

export type AppAbility = MongoAbility<
  [Action, Resource | RegionalSubject]
>;

@Injectable()
export class AbilityFactory {
  createForUser(
    user: Pick<AuthenticatedUser, 'role' | 'regionalId'>,
  ): AppAbility {
    const { can, build } = new AbilityBuilder<AppAbility>(
      createMongoAbility,
    );

    const regionalCondition = {
      regionalId: user.regionalId,
    };

    switch (user.role) {
      case Role.ADMIN:
        can(Action.READ, 'Contract', regionalCondition);
        can(Action.READ, 'AuditException', regionalCondition);
        can(Action.MANAGE_USERS, 'User', regionalCondition);
        break;

      case Role.AUDITOR:
        can(Action.READ, 'Contract', regionalCondition);
        can(Action.READ, 'AuditException', regionalCondition);
        can(Action.DECIDE, 'AuditException', regionalCondition);
        break;

      case Role.READ_ONLY:
        can(Action.READ, 'Contract', regionalCondition);
        can(Action.READ, 'AuditException', regionalCondition);
        break;
    }

    return build();
  }
}