import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { AI_SERVICE, TRIAGE_PROMPT } from './ai.constants';
import { FakeAiService } from './fake-ai.service';
import { OpenAiService } from './openai-ai.service';

@Module({
  providers: [
    FakeAiService,
    OpenAiService,
    {
      provide: AI_SERVICE,
      inject: [ConfigService, FakeAiService, OpenAiService],
      useFactory: (config: ConfigService, fake: FakeAiService, openai: OpenAiService) =>
        config.get<string>('AI_PROVIDER', 'fake').toLowerCase() === 'openai' ? openai : fake,
    },
    {
      provide: TRIAGE_PROMPT,
      useFactory: () => readFileSync(resolve(process.cwd(), 'prompts/triage.system.md'), 'utf8'),
    },
  ],
  exports: [AI_SERVICE, TRIAGE_PROMPT],
})
export class AiModule {}
