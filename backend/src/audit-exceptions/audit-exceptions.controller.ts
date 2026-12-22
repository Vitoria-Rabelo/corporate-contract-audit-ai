import { CreateAuditDecisionDto } from './dto/create-audit-decision.dto';
import {
  Controller,
  Get,
  Post,
  Param,
  Query,
  HttpCode,
  ParseUUIDPipe,
  UseGuards,
  UsePipes,
  ValidationPipe,
  Body,
} from '@nestjs/common';
import { AuditExceptionsService } from './audit-exceptions.service';
import { ListAuditExceptionsDto } from './dto/list-audit-exceptions.dto';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { Action } from '../authorization/ability.factory';
import { RequirePermission } from '../authorization/permission.decorator';
import { PermissionGuard } from '../authorization/permission.guard';

@Controller('audit-exceptions')
@UseGuards(PermissionGuard)
@UsePipes(
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }),
)
export class AuditExceptionsController {
  constructor(
    private readonly auditExceptionsService: AuditExceptionsService,
  ) {}

  @Post('contracts/:id/generate')
  @HttpCode(200)
  @RequirePermission(Action.DECIDE, 'AuditException')
  generate(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.auditExceptionsService.generateForContract(id, user);
  }

  @Get()
  @RequirePermission(Action.READ, 'AuditException')
  findAll(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListAuditExceptionsDto,
  ) {
    return this.auditExceptionsService.findAll(user, query);
  }

  @Get('summary')
  @RequirePermission(Action.READ, 'AuditException')
  summary(@CurrentUser() user: AuthenticatedUser) {
    return this.auditExceptionsService.summary(user);
  }

  @Get(':id')
  @RequirePermission(Action.READ, 'AuditException')
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.auditExceptionsService.findOne(id, user);
  }

  @Post(':id/decisions')
  @RequirePermission(Action.DECIDE, 'AuditException')
  decide(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateAuditDecisionDto,
  ) {
    return this.auditExceptionsService.decide(id, user, dto);
  }
}
