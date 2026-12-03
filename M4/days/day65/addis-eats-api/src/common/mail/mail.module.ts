import { Module } from '@nestjs/common';
import { MAILER } from './mail.constants';
import { ConsoleMailerService } from './console-mailer.service';
import { BrokenMailerService } from './broken-mailer.service';

@Module({
  providers: [
    ConsoleMailerService,
    BrokenMailerService,
    // Swap useExisting to BrokenMailerService temporarily to prove order creation survives an outage.
    { provide: MAILER, useExisting: ConsoleMailerService },
  ],
  exports: [MAILER],
})
export class MailModule {}
