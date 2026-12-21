import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { ContractsService } from './contracts.service';
import { ListContractsDto } from './dto/list-contracts.dto';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { Action } from '../authorization/ability.factory';
import { RequirePermission } from '../authorization/permission.decorator';
import { PermissionGuard } from '../authorization/permission.guard';
import { ContractTimelineDto } from './dto/contract-timeline.dto';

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
    return this.contractsService.findTimeline(
        id,
        user,
        query.competenceDate,
    );
}
}