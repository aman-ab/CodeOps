import { Injectable } from '@nestjs/common';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import type { MailerService, SendMailInput } from './mailer.types';
import { maskEmail } from './email-mask';

@Injectable()
export class ConsoleMailerService implements MailerService {
  constructor(@InjectPinoLogger(ConsoleMailerService.name) private readonly logger: PinoLogger) {}

  async send(input: SendMailInput): Promise<void> {
    const directory = join(process.cwd(), 'tmp', 'mail');
    await mkdir(directory, { recursive: true });
    const safeName = `${Date.now()}-${randomUUID()}.html`;
    await writeFile(join(directory, safeName), input.html, 'utf8');
    await writeFile(join(directory, safeName.replace(/\.html$/, '.txt')), input.text, 'utf8');
    this.logger.info({ to: maskEmail(input.to), subject: input.subject, file: `./tmp/mail/${safeName}` }, 'mail rendered');
  }
}
