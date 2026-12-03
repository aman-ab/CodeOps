export interface SendMailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
  idempotencyKey?: string;
}

// The mailer knows how to send a message, not what an order or password reset is.
export interface MailerService {
  send(input: SendMailInput): Promise<void>;
}
