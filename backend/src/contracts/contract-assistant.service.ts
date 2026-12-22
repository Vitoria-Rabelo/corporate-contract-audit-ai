import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AiService } from '../ai/ai.service';
import type { AiRequest, AiFact } from '../ai/ai.types';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { ContractsService } from './contracts.service';
import { AskContractDto } from './dto/ask-contract.dto';

@Injectable()
export class ContractAssistantService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly contractsService: ContractsService,
    private readonly aiService: AiService,
  ) {}

  async prepare(
    id: string,
    user: AuthenticatedUser,
    dto: AskContractDto,
  ): Promise<AiRequest> {
    if (dto.purpose === 'NOTIFICATION' && !dto.exceptionId) {
      throw new BadRequestException(
        'Exception ID is required for notifications',
      );
    }

    const contract = await this.prisma.contract.findFirst({
      where: {
        id,
        regionalId: user.regionalId,
      },
      select: {
        id: true,
        code: true,
        documents: {
          take: 5,
          orderBy: [{ uploadedAt: 'desc' }, { id: 'asc' }],
          select: {
            id: true,
            fileName: true,
            contentText: true,
          },
        },
      },
    });

    if (!contract) {
      throw new NotFoundException('Contract not found');
    }

    const exception = dto.exceptionId
      ? await this.prisma.auditException.findFirst({
          where: {
            id: dto.exceptionId,
            contractId: contract.id,
            contract: {
              regionalId: user.regionalId,
            },
          },
          include: {
            document: {
              select: {
                id: true,
                fileName: true,
                contentText: true,
              },
            },
          },
        })
      : null;

    if (dto.exceptionId && !exception) {
      throw new NotFoundException('Audit exception not found');
    }

    const today = new Date().toISOString().slice(0, 10);

    const competenceDate =
      dto.competenceDate ??
      exception?.competenceDate?.toISOString().slice(0, 10) ??
      today;

    const asOfDate = dto.asOfDate ?? today;

    const [timeline, financial] = await Promise.all([
      this.contractsService.findTimeline(id, user, competenceDate),
      this.contractsService.findFinancial(id, user, asOfDate),
    ]);

    const facts: AiFact[] = [
      {
        label: 'Competência',
        value: competenceDate,
      },
      {
        label: 'Situação contratual',
        value: timeline.snapshot.status,
      },
      {
        label: 'Fim da vigência',
        value: timeline.snapshot.effectiveEndDate,
      },
      {
        label: 'Data de referência financeira',
        value: asOfDate,
      },
      {
        label: 'Teto financeiro vigente',
        value: financial.effectiveCeiling,
      },
      {
        label: 'Faturamento bruto',
        value: financial.grossInvoiced,
      },
      {
        label: 'Estornos',
        value: financial.reversals,
      },
      {
        label: 'Faturamento líquido',
        value: financial.netInvoiced,
      },
      {
        label: 'Saldo disponível',
        value: financial.remainingBalance,
      },
    ];

    if (exception) {
      facts.push(
        {
          label: 'Exceção',
          value: exception.type,
        },
        {
          label: 'Status da exceção',
          value: exception.status,
        },
        {
          label: 'Valor esperado',
          value: exception.expectedAmount?.toFixed(2) ?? 'Indisponível',
        },
        {
          label: 'Valor faturado',
          value: exception.chargedAmount?.toFixed(2) ?? 'Indisponível',
        },
        {
          label: 'Divergência',
          value: exception.differenceAmount?.toFixed(2) ?? 'Indisponível',
        },
      );
    }

    const documents = [...contract.documents];

    if (exception?.document) {
      const selected = exception.document;

      const existingIndex = documents.findIndex(
        (document) => document.id === selected.id,
      );

      if (existingIndex >= 0) {
        documents.splice(existingIndex, 1);
      }

      documents.unshift(selected);
    }

    return {
      purpose: dto.purpose,
      contractCode: contract.code,
      question: dto.question.trim(),
      facts,
      documents: documents.slice(0, 5).map((document) => ({
        id: document.id,
        fileName: document.fileName,
        text: document.contentText.slice(0, 4000),
      })),
    };
  }

  generate(input: AiRequest) {
    return this.aiService.generate(input);
  }
}
