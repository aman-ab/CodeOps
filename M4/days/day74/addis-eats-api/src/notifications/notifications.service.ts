import { Inject, Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { InjectQueue } from '@nestjs/bullmq';
import type { Queue } from 'bullmq';
import { NOTIFICATIONS_QUEUE, JOB_ORDER_CONFIRMED } from '../jobs/jobs.constants';
import { ORDER_APP_EVENTS } from '../orders/order-events';
import { ConfigService } from '@nestjs/config';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { MAILER } from '../common/mail/mail.constants';
import type { MailerService, SendMailInput } from '../common/mail/mailer.types';
import { UsersService } from '../users/users.service';
import { RestaurantsService } from '../restaurants/restaurants.service';
import { DishesService } from '../dishes/dishes.service';
import type { Order, OrderStatus } from '../orders/order.types';
import { requestContext } from '../common/request-context';

@Injectable()
export class NotificationsService {
  // Day 65 uses an in-memory sent set. Day 68's queue/database will make this durable across restarts.
  private readonly sent = new Set<string>();
  private readonly inFlight = new Map<string, Promise<void>>();

  constructor(
    @Inject(MAILER) private readonly mailer: MailerService,
    private readonly users: UsersService,
    private readonly restaurants: RestaurantsService,
    private readonly dishes: DishesService,
    private readonly config: ConfigService,
    @InjectPinoLogger(NotificationsService.name) private readonly logger: PinoLogger,
    @InjectQueue(NOTIFICATIONS_QUEUE) private readonly queue: Queue,
  ) {}

  @OnEvent(ORDER_APP_EVENTS.CREATED)
  async handleOrderCreated(order: Order): Promise<void> {
    await this.orderPlaced(order);
  }

  async orderPlaced(order: Order): Promise<void> {
    const idempotencyKey = `order-confirmed:${order.id}`;
    const reqId = requestContext.requestId();
    await this.queue.add(
      JOB_ORDER_CONFIRMED,
      { orderId: order.id, idempotencyKey, ...(reqId ? { reqId } : {}) },
      { jobId: `order-confirmed-${order.id}` },
    );
    this.logger.info({ reqId, orderId: order.id, job: JOB_ORDER_CONFIRMED, jobId: `order-confirmed-${order.id}` }, 'job queued');
  }

  async sendOrderStatusChanged(order: Order, status: OrderStatus): Promise<void> {
    const owner = await this.users.findById(order.customerId);
    if (!owner) {
      this.logger.warn(
        { orderId: order.id, customerId: order.customerId },
        'order status notification skipped: owner missing',
      );
      return;
    }

    const idempotencyKey = `order-status:${order.id}:${status}`;
    const restaurant = this.restaurants.findOne(order.restaurantId);
    const subject = `Order #${order.id} status: ${status.replaceAll('_', ' ')}`;
    const message: SendMailInput = {
      to: owner.email,
      subject,
      text: `Hello ${order.customer}, your order from ${restaurant.name} is now ${status.replaceAll('_', ' ')}.`,
      html: `<p>Hello ${escapeHtml(order.customer)},</p><p>Your order from ${escapeHtml(restaurant.name)} is now <strong>${escapeHtml(status.replaceAll('_', ' '))}</strong>.</p><p>Order #${order.id}</p>`,
      idempotencyKey,
    };

    await this.mailer.send(message);
    this.logger.info({ orderId: order.id, status }, 'order status notification sent');
  }

  async sendQueuedConfirmation(order: Order, idempotencyKey: string): Promise<void> {
    const redis = await this.queue.client;
    const sentKey = `mail-sent:${idempotencyKey}`;
    if (this.sent.has(idempotencyKey) || await redis.get(sentKey)) return;
    const running = this.inFlight.get(idempotencyKey);
    if (running) return running;
    const work = this.sendOrderConfirmation(order, idempotencyKey)
      .then(async () => { this.sent.add(idempotencyKey); await redis.set(sentKey, '1'); })
      .catch((error: unknown) => {
        this.logger.error({ orderId: order.id, error }, 'order confirmation email failed');
      })
      .finally(() => { this.inFlight.delete(idempotencyKey); });
    this.inFlight.set(idempotencyKey, work);
    return work;
  }

  private async sendOrderConfirmation(order: Order, idempotencyKey: string): Promise<void> {
    // The recipient is loaded from the order's owner, never accepted from the request body.
    const owner = await this.users.findById(order.customerId);
    if (!owner) {
      this.logger.error({ orderId: order.id, customerId: order.customerId }, 'order owner missing; confirmation not sent');
      throw new Error('Order owner was not found');
    }

    const restaurant = this.restaurants.findOne(order.restaurantId);
    const dishes = order.lines.length ? this.dishes.findByIds(order.lines.map((line) => line.dishId)) : [];
    const dishById = new Map(dishes.map((dish) => [dish.id, dish]));
    const lineRows = order.lines.map((line) => {
      const dish = dishById.get(line.dishId);
      const name = dish?.name ?? `Dish ${line.dishId}`;
      const lineTotal = (dish?.priceSantim ?? 0) * line.quantity;
      return { quantity: line.quantity, name, priceSantim: lineTotal };
    });
    const linesHtml = lineRows.map((line) => `<tr><td>${line.quantity} × ${escapeHtml(line.name)}</td><td align="right">${formatEtb(line.priceSantim)}</td></tr>`).join('\n');
    const linesText = lineRows.map((line) => `${line.quantity} x ${line.name}    ${formatEtb(line.priceSantim)}`).join('\n');
    const appUrl = (this.config.get<string>('APP_URL') ?? 'http://localhost:3000').replace(/\/$/, '');
    const orderUrl = `${appUrl}/orders/${order.id}`;
    const total = formatEtb(order.totalSantim);

    const templateDir = typeof __dirname === 'undefined'
      ? join(process.cwd(), 'src', 'notifications', 'templates')
      : join(__dirname, 'templates');
    const [header, bodyTemplate, footer, textTemplate] = await Promise.all([
      readFile(join(templateDir, 'header.html'), 'utf8'),
      readFile(join(templateDir, 'order-confirmed.html'), 'utf8'),
      readFile(join(templateDir, 'footer.html'), 'utf8'),
      readFile(join(templateDir, 'order-confirmed.txt'), 'utf8'),
    ]);
    const values: Record<string, string> = {
      customer: escapeHtml(order.customer),
      restaurantName: escapeHtml(restaurant.name),
      lines: linesHtml,
      total,
      area: escapeHtml(order.area),
      id: String(order.id),
      orderUrl: escapeHtml(orderUrl),
    };
    const htmlBody = renderTemplate(bodyTemplate, values);
    const html = `${header}${htmlBody}${footer}`;
    const text = renderTemplate(textTemplate, {
      customer: order.customer, restaurantName: restaurant.name, lines: linesText, total,
      area: order.area, id: String(order.id), orderUrl,
    });
    const subject = `${restaurant.name} order confirmed — ${total}`;

    const message: SendMailInput = { to: owner.email, subject, html, text, idempotencyKey };
    await this.mailer.send(message);
  }
}

export function formatEtb(amountSantim: number): string {
  return `${(amountSantim / 100).toFixed(2)} ETB`;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character] ?? character);
}

function renderTemplate(template: string, values: Record<string, string>): string {
  return template.replace(/\{\{([a-zA-Z]+)\}\}/g, (_match, key: string) => values[key] ?? '');
}
