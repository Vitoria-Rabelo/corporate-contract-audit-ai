import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { ContractsModule } from './contracts/contracts.module';

@Module({
  imports: [PrismaModule, AuthModule, ContractsModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}