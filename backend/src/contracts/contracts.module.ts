import { AiModule } from '../ai/ai.module';
import { ContractAssistantService } from './contract-assistant.service';
import { Module } from '@nestjs/common';
import { ContractsController } from './contracts.controller';
import { ContractsService } from './contracts.service';
import { AuthorizationModule } from '../authorization/authorization.module';

@Module({
  imports: [AuthorizationModule, AiModule],
  controllers: [ContractsController],
  providers: [ContractsService, ContractAssistantService],
  exports: [ContractsService],
})
export class ContractsModule {}
