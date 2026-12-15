import { Injectable } from '@nestjs/common';
import type { MailerService, SendMailInput } from './mailer.types';

// Used only to prove that an email provider outage cannot fail an order.
@Injectable()
export class BrokenMailerService implements MailerService {
  async send(_input: SendMailInput): Promise<void> {
    throw new Error('Deliberate Day 65 mail-provider failure');
  }
}
