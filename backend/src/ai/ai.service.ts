import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { requiredEnv } from '../config/env.config';
import { MockProvider } from './providers/mock.provider';
import { GeminiProvider } from './providers/gemini.provider';
import type { AiRequest, AiResponse } from './ai.types';

@Injectable()
export class AiService {
  constructor(
    private readonly mockProvider: MockProvider,
    private readonly geminiProvider: GeminiProvider,
  ) {}

  async generate(input: AiRequest): Promise<AiResponse> {
    const provider = requiredEnv('AI_PROVIDER');

    if (provider !== 'mock' && provider !== 'vertex') {
      throw new ServiceUnavailableException('Invalid AI provider');
    }

    try {
      const output = await (provider === 'mock'
        ? this.mockProvider.generate(input)
        : this.geminiProvider.generate(input));

      const validCitations = output.citations.every(
        (citation) =>
          citation.quote.trim().length > 0 &&
          input.documents.some(
            (document) =>
              document.id === citation.documentId &&
              document.text.includes(citation.quote),
          ),
      );

      if (!validCitations) {
        throw new Error('Invalid document citations');
      }

      return {
        ...output,
        provider,
        requiresHumanReview: true,
      };
    } catch {
      throw new ServiceUnavailableException(
        'AI provider could not complete the request',
      );
    }
  }
}
