import { Module } from '@nestjs/common';
import { AuthorizationModule } from '../authorization/authorization.module';
import { AuditExceptionsController } from './audit-exceptions.controller';
import { AuditExceptionsService } from './audit-exceptions.service';

@Module({
  imports: [AuthorizationModule],
  controllers: [AuditExceptionsController],
  providers: [AuditExceptionsService],
  exports: [AuditExceptionsService],
})
export class AuditExceptionsModule {}
