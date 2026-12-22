import {
  Body,
  Controller,
  Get,
  Post,
  Param,
  ParseUUIDPipe,
  Query,
  Res,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import type { Response } from 'express';
import { setTimeout as delay } from 'node:timers/promises';
import { ContractsService } from './contracts.service';
import { ContractAssistantService } from './contract-assistant.service';
import { ListContractsDto } from './dto/list-contracts.dto';
import { ContractTimelineDto } from './dto/contract-timeline.dto';
import {
  FinancialSnapshotDto,
  UnitPriceQueryDto,
} from './dto/financial-query.dto';
import { AskContractDto } from './dto/ask-contract.dto';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { Action } from '../authorization/ability.factory';
import { RequirePermission } from '../authorization/permission.decorator';
import { PermissionGuard } from '../authorization/permission.guard';

@Controller('contracts')
@UseGuards(PermissionGuard)
@RequirePermission(Action.READ, 'Contract')
@UsePipes(
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }),
)
export class ContractsController {
  constructor(
    private readonly contractsService: ContractsService,
    private readonly contractAssistantService: ContractAssistantService,
  ) {}

  @Get()
  findAll(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListContractsDto,
  ) {
    return this.contractsService.findAll(user, query);
  }

  @Get(':id')
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.contractsService.findOne(id, user);
  }

  @Get(':id/timeline')
  findTimeline(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ContractTimelineDto,
  ) {
    return this.contractsService.findTimeline(id, user, query.competenceDate);
  }

  @Get(':id/financial')
  findFinancial(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: FinancialSnapshotDto,
  ) {
    return this.contractsService.findFinancial(id, user, query.asOfDate);
  }

  @Get(':id/unit-price')
  findUnitPrice(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: UnitPriceQueryDto,
  ) {
    return this.contractsService.findUnitPrice(
      id,
      user,
      query.itemCode,
      query.serviceDate,
    );
  }

  @Post(':id/ask')
  async ask(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: AskContractDto,
    @Res() response: Response,
  ) {
    const input = await this.contractAssistantService.prepare(id, user, dto);

    response.status(200);
    response.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    response.setHeader('Cache-Control', 'no-cache, no-transform');
    response.setHeader('Connection', 'keep-alive');
    response.setHeader('X-Accel-Buffering', 'no');
    response.flushHeaders();

    let closed = false;

    response.on('close', () => {
      closed = true;
    });

    const send = (event: string, data: unknown) => {
      if (!closed && !response.writableEnded) {
        response.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      }
    };

    send('status', { stage: 'generating' });

    try {
      const result = await this.contractAssistantService.generate(input);

      const text =
        input.purpose === 'NOTIFICATION'
          ? (result.notificationDraft ?? result.answer)
          : result.answer;

      const characters = Array.from(text);
      const chunkSize = Math.max(1, Math.ceil(characters.length / 8));

      for (let index = 0; index < characters.length; index += chunkSize) {
        if (closed) {
          break;
        }

        send('chunk', {
          text: characters.slice(index, index + chunkSize).join(''),
        });

        await delay(35);
      }

      send('result', result);
    } catch {
      send('error', {
        message: 'Não foi possível concluir a resposta da IA.',
      });
    } finally {
      if (!closed && !response.writableEnded) {
        response.end();
      }
    }
  }
}
