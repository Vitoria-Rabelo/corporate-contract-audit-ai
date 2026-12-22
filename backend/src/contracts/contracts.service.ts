import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { ListContractsDto } from './dto/list-contracts.dto';
import { resolveContractTimeline } from './timeline/contract-timeline.resolver';
import { resolveFinancialSnapshot } from './financial/financial.resolver';
import { resolveUnitPrice } from './financial/unit-price.resolver';

@Injectable()
export class ContractsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(
    user: AuthenticatedUser,
    query: ListContractsDto,
  ) {
    const where: Prisma.ContractWhereInput = {
      regionalId: user.regionalId,
    };

    if (query.categoryCode) {
      where.categoryCode = query.categoryCode;
    }

    if (query.search) {
      where.code = {
        contains: query.search,
        mode: 'insensitive',
      };
    }

    const [data, total] = await this.prisma.$transaction([
      this.prisma.contract.findMany({
        where,
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        orderBy: [{ code: 'asc' }, { id: 'asc' }],
      }),
      this.prisma.contract.count({ where }),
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
    const contract = await this.prisma.contract.findFirst({
      where: {
        id,
        regionalId: user.regionalId,
      },
    });

    if (!contract) {
      throw new NotFoundException('Contract not found');
    }

    return contract;
  }

  async findTimeline(
    id: string,
    user: AuthenticatedUser,
    competenceDate?: string,
  ) {
    const contract = await this.prisma.contract.findFirst({
      where: {
        id,
        regionalId: user.regionalId,
      },
      select: {
        id: true,
        code: true,
        originalStartDate: true,
        originalEndDate: true,
        events: {
          orderBy: [
            { effectiveDate: 'asc' },
            { recordedAt: 'asc' },
            { id: 'asc' },
          ],
        },
      },
    });

    if (!contract) {
      throw new NotFoundException('Contract not found');
    }

    const referenceDate = competenceDate
      ? new Date(`${competenceDate}T00:00:00.000Z`)
      : new Date();

    return {
      ...contract,
      snapshot: resolveContractTimeline(
        contract,
        referenceDate,
      ),
    };
  }

  async findFinancial(
    id: string,
    user: AuthenticatedUser,
    asOfDate: string,
  ) {
    const referenceDate = new Date(
      `${asOfDate}T00:00:00.000Z`,
    );

    const contract = await this.prisma.contract.findFirst({
      where: {
        id,
        regionalId: user.regionalId,
      },
      select: {
        id: true,
        code: true,
        initialCeiling: true,
        events: {
          where: {
            type: 'FINANCIAL_AMENDMENT',
            effectiveDate: { lte: referenceDate },
          },
          select: {
            type: true,
            effectiveDate: true,
            ceilingDelta: true,
          },
        },
        invoiceMovements: {
          where: {
            issueDate: { lte: referenceDate },
          },
          select: {
            movementType: true,
            issueDate: true,
            totalAmount: true,
          },
        },
      },
    });

    if (!contract) {
      throw new NotFoundException('Contract not found');
    }

    return {
      contractId: contract.id,
      code: contract.code,
      ...resolveFinancialSnapshot(
        {
          initialCeiling: contract.initialCeiling,
          events: contract.events,
          movements: contract.invoiceMovements,
        },
        referenceDate,
      ),
    };
  }

  async findUnitPrice(
    id: string,
    user: AuthenticatedUser,
    itemCode: string,
    serviceDate: string,
  ) {
    const referenceDate = new Date(
      `${serviceDate}T00:00:00.000Z`,
    );

    const contract = await this.prisma.contract.findFirst({
      where: {
        id,
        regionalId: user.regionalId,
      },
      select: {
        id: true,
        code: true,
        itemPrices: {
          where: {
            itemCode,
            validFrom: { lte: referenceDate },
          },
        },
      },
    });

    if (!contract) {
      throw new NotFoundException('Contract not found');
    }

    return {
      contractId: contract.id,
      code: contract.code,
      itemCode,
      serviceDate,
      ...resolveUnitPrice(
        contract.itemPrices,
        itemCode,
        referenceDate,
      ),
    };
  }
}