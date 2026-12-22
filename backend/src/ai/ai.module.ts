import { Module } from '@nestjs/common';
import { AiService } from './ai.service';
import { MockProvider } from './providers/mock.provider';
import { GeminiProvider } from './providers/gemini.provider';

@Module({
  providers: [AiService, MockProvider, GeminiProvider],
  exports: [AiService],
})
export class AiModule {}
