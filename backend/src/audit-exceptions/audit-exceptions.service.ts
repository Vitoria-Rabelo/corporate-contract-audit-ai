import { CreateAuditDecisionDto } from './dto/create-audit-decision.dto';
import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { ListAuditExceptionsDto } from './dto/list-audit-exceptions.dto';
import { evaluateUnitPriceDivergence } from './rules/unit-price-divergence.rule';

@Injectable()
export class AuditExceptionsService {
  constructor(private readonly prisma: PrismaService) {}

  async generateForContract(id: string, user: AuthenticatedUser) {
    const contract = await this.prisma.contract.findFirst({
      where: {
        id,
        regionalId: user.regionalId,
      },
      select: {
        id: true,
        itemPrices: true,
        measurements: true,
        invoiceMovements: true,
      },
    });

    if (!contract) {
      throw new NotFoundException('Contract not found');
    }

    const exceptions: Prisma.AuditExceptionCreateManyInput[] = [];

    const reviewRequired: {
      invoiceId: string;
      reason: string;
    }[] = [];

    for (const invoice of contract.invoiceMovements) {
      const result = evaluateUnitPriceDivergence(
        invoice,
        contract.measurements,
        contract.itemPrices,
      );

      if (result.status === 'REVIEW_REQUIRED') {
        reviewRequired.push({
          invoiceId: invoice.id,
          reason: result.reason,
        });
        continue;
      }

      if (result.status !== 'DIVERGENCE') {
        continue;
      }

      exceptions.push({
        contractId: contract.id,
        sourceKey: `UNIT_PRICE_DIVERGENCE:${invoice.id}`,
        type: 'UNIT_PRICE_DIVERGENCE',
        status: 'PENDING',
        severity: 'HIGH',
        title: 'Unit price divergence',
        description: `Invoice ${result.documentNumber} diverges from the effective contractual unit price.`,
        competenceDate: new Date(`${result.competenceDate}T00:00:00.000Z`),
        expectedAmount: result.expectedAmount,
        chargedAmount: result.chargedAmount,
        differenceAmount: result.differenceAmount,
        calculationDetails: result,
      });
    }

    const created = exceptions.length
      ? await this.prisma.auditException.createMany({
          data: exceptions,
          skipDuplicates: true,
        })
      : { count: 0 };

    return {
      contractId: contract.id,
      detected: exceptions.length,
      created: created.count,
      alreadyExists: exceptions.length - created.count,
      reviewRequired,
    };
  }

  async findAll(user: AuthenticatedUser, query: ListAuditExceptionsDto) {
    const where: Prisma.AuditExceptionWhereInput = {
      contract: {
        regionalId: user.regionalId,
      },
    };

    if (query.contractId) {
      where.contractId = query.contractId;
    }

    if (query.status) {
      where.status = query.status;
    }

    if (query.severity) {
      where.severity = query.severity;
    }

    const [data, total] = await this.prisma.$transaction([
      this.prisma.auditException.findMany({
        where,
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        include: {
          contract: {
            select: {
              id: true,
              code: true,
            },
          },
        },
      }),
      this.prisma.auditException.count({ where }),
    ]);

    return {
      data,
      pagination: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async findOne(id: string, user: AuthenticatedUser) {
    const exception = await this.prisma.auditException.findFirst({
      where: {
        id,
        contract: {
          regionalId: user.regionalId,
        },
      },
      include: {
        contract: {
          select: {
            id: true,
            code: true,
          },
        },
        decisions: {
          orderBy: {
            createdAt: 'desc',
          },
        },
      },
    });

    if (!exception) {
      throw new NotFoundException('Audit exception not found');
    }

    return exception;
  }

  async decide(
    id: string,
    user: AuthenticatedUser,
    dto: CreateAuditDecisionDto,
  ) {
    const feedback = dto.feedback?.trim() || null;

    if (dto.decision === 'REJECT' && !dto.reason) {
      throw new BadRequestException('A rejection reason is required');
    }

    if (dto.decision === 'CONFIRM' && dto.reason) {
      throw new BadRequestException(
        'Rejection reason is not allowed for confirmation',
      );
    }

    if (dto.reason === 'OTHER' && !feedback) {
      throw new BadRequestException(
        'Feedback is required when reason is OTHER',
      );
    }

    const status = dto.decision === 'CONFIRM' ? 'CONFIRMED' : 'REJECTED';

    return this.prisma.$transaction(async (tx) => {
      const exception = await tx.auditException.findFirst({
        where: {
          id,
          contract: {
            regionalId: user.regionalId,
          },
        },
        select: {
          id: true,
        },
      });

      if (!exception) {
        throw new NotFoundException('Audit exception not found');
      }

      const updated = await tx.auditException.updateMany({
        where: {
          id: exception.id,
          status: 'PENDING',
          contract: {
            regionalId: user.regionalId,
          },
        },
        data: {
          status,
        },
      });

      if (updated.count !== 1) {
        throw new ConflictException('Audit exception has already been decided');
      }

      const decision = await tx.auditDecision.create({
        data: {
          auditExceptionId: exception.id,
          userId: user.id,
          decision: dto.decision,
          reason: dto.reason ?? null,
          feedback,
        },
      });

      return {
        auditExceptionId: exception.id,
        status,
        decision,
      };
    });
  }

  async summary(user: AuthenticatedUser) {
    const scope: Prisma.AuditExceptionWhereInput = {
      contract: {
        regionalId: user.regionalId,
      },
    };

    const pending = {
      ...scope,
      status: 'PENDING' as const,
    };

    const [
      contractCount,
      statuses,
      severities,
      overcharge,
      undercharge,
      priorities,
    ] = await this.prisma.$transaction(
      [
        this.prisma.contract.count({
          where: { regionalId: user.regionalId },
        }),

        this.prisma.auditException.groupBy({
          by: ['status'],
          where: scope,
          _count: { _all: true },
        }),

        this.prisma.auditException.groupBy({
          by: ['severity'],
          where: pending,
          _count: { _all: true },
        }),

        this.prisma.auditException.aggregate({
          where: {
            ...pending,
            differenceAmount: { gt: 0 },
          },
          _sum: { differenceAmount: true },
        }),

        this.prisma.auditException.aggregate({
          where: {
            ...pending,
            differenceAmount: { lt: 0 },
          },
          _sum: { differenceAmount: true },
        }),

        this.prisma.auditException.findMany({
          where: {
            ...pending,
            differenceAmount: { gt: 0 },
          },
          take: 5,
          orderBy: [
            { differenceAmount: 'desc' },
            { createdAt: 'asc' },
            { id: 'asc' },
          ],
          select: {
            id: true,
            type: true,
            title: true,
            severity: true,
            differenceAmount: true,
            contract: {
              select: { code: true },
            },
          },
        }),
      ],
      {
        isolationLevel: 'RepeatableRead',
      },
    );

    const total = statuses.reduce((sum, item) => sum + item._count._all, 0);

    const pendingCount =
      statuses.find((item) => item.status === 'PENDING')?._count._all ?? 0;

    return {
      contractCount,
      total,
      pendingCount,
      reviewRate: total
        ? Math.round(((total - pendingCount) / total) * 100)
        : 0,
      pendingOvercharge: overcharge._sum.differenceAmount?.toFixed(2) ?? '0.00',
      pendingUndercharge:
        undercharge._sum.differenceAmount?.abs().toFixed(2) ?? '0.00',
      byStatus: statuses.map((item) => ({
        status: item.status,
        count: item._count._all,
      })),
      bySeverity: severities.map((item) => ({
        severity: item.severity,
        count: item._count._all,
      })),
      priorities,
    };
  }
}
