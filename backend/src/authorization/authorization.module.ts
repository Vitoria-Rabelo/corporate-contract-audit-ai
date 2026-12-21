import { Module } from '@nestjs/common';
import { AbilityFactory } from './ability.factory';
import { PermissionGuard } from './permission.guard';

@Module({
  providers: [AbilityFactory, PermissionGuard],
  exports: [AbilityFactory, PermissionGuard],
})
export class AuthorizationModule {}