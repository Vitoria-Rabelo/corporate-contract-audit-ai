import { SetMetadata } from '@nestjs/common';
import type { Action, Resource } from './ability.factory';

export const PERMISSION_KEY = 'authorization:permission';

export interface Permission {
  action: Action;
  resource: Resource;
}

export const RequirePermission = (
  action: Action,
  resource: Resource,
) => SetMetadata(PERMISSION_KEY, { action, resource });