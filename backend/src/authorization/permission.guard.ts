import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AbilityFactory } from './ability.factory';
import {
  PERMISSION_KEY,
  type Permission,
} from './permission.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';

@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly abilityFactory: AbilityFactory,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const permission =
      this.reflector.getAllAndOverride<Permission>(
        PERMISSION_KEY,
        [context.getHandler(), context.getClass()],
      );

    const request = context.switchToHttp().getRequest<{
      user?: AuthenticatedUser;
    }>();

    if (!request.user) {
      throw new UnauthorizedException();
    }

    if (!permission) {
      throw new ForbiddenException('Permission not declared');
    }

    const ability = this.abilityFactory.createForUser(request.user);

    if (!ability.can(permission.action, permission.resource)) {
      throw new ForbiddenException('Insufficient permissions');
    }

    return true;
  }
}