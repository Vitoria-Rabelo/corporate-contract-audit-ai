import { Injectable } from '@nestjs/common';
import { setTimeout } from 'node:timers/promises';
import type { AiRequest, AiOutput } from '../ai.types';

@Injectable()
export class MockProvider {
  async generate(input: AiRequest): Promise<AiOutput> {
    const latency = Number(process.env.AI_MOCK_LATENCY_MS ?? '5500');

    if (!Number.isInteger(latency) || latency < 0 || latency > 10000) {
      throw new Error('Invalid mock latency');
    }

    await setTimeout(latency);

    const facts = input.facts
      .map((fact) => `${fact.label}: ${fact.value}`)
      .join('\n');

    const document = input.documents.find(
      (item) => item.text.trim().length > 0,
    );

    const hasEvidence = input.facts.length > 0 || Boolean(document);

    return {
      answer: hasEvidence
        ? `Modo demonstrativo. Evidências disponíveis para o contrato ${input.contractCode}:\n${facts}`
        : 'Não existem evidências suficientes para responder.',
      notificationDraft:
        input.purpose === 'NOTIFICATION' && hasEvidence
          ? `MINUTA PARA REVISÃO\n\nContrato: ${input.contractCode}\n\n${facts}\n\nSolicitamos a conferência das evidências e dos valores apresentados antes de qualquer providência.`
          : null,
      citations: document
        ? [
            {
              documentId: document.id,
              quote: document.text.slice(0, 350),
            },
          ]
        : [],
      insufficientEvidence: !hasEvidence,
    };
  }
}
