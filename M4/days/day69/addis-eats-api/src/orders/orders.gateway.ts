import { UsePipes, ValidationPipe } from '@nestjs/common';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  ConnectedSocket,
  MessageBody,
  WsException,
} from '@nestjs/websockets';
import { OnEvent } from '@nestjs/event-emitter';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import type { Namespace, Socket } from 'socket.io';
import type { AuthUser } from '../common/auth/roles';
import { OrderPolicy } from '../common/policies/order.policy';
import { WsAuthService } from '../auth/ws-auth.service';
import { OrdersService } from './orders.service';
import type { Order } from './order.types';
import { ORDER_APP_EVENTS, toOrderCreatedEvent, toOrderStatusEvent } from './order-events';
import { WatchOrderDto } from './dto/watch-order.dto';

const isAllowedOrigin = (origin: string | undefined, callback: (error: Error | null, allow?: boolean) => void): void => {
  const configuredOrigin = process.env.WEB_ORIGIN; // read at handshake time, after ConfigModule loads .env
  if (!origin || (configuredOrigin && origin === configuredOrigin)) return callback(null, true);
  return callback(new Error('Origin not allowed'), false);
};

@WebSocketGateway({
  namespace: '/orders',
  cors: { origin: isAllowedOrigin, credentials: true },
})
@UsePipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }))
export class OrdersGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() private readonly server!: Namespace;

  constructor(
    private readonly auth: WsAuthService,
    private readonly orders: OrdersService,
    private readonly policy: OrderPolicy,
    @InjectPinoLogger(OrdersGateway.name) private readonly logger: PinoLogger,
  ) {}

  async handleConnection(client: Socket): Promise<void> {
    const user = await this.auth.fromHandshake(client);
    if (!user) {
      this.logger.warn({ socketId: client.id }, 'socket rejected: invalid credentials');
      client.disconnect(true);
      return;
    }

    client.data.user = user;
    await client.join(`user:${user.id}`);
    if (user.roles.includes('restaurant') && user.restaurantId !== undefined) {
      await client.join(`restaurant:${user.restaurantId}`);
    }
    this.logger.info({ userId: user.id, socketId: client.id }, 'socket connected');
  }

  handleDisconnect(client: Socket): void {
    const user = client.data.user as AuthUser | undefined;
    this.logger.info({ userId: user?.id, socketId: client.id }, 'socket disconnected');
  }

  @SubscribeMessage('watchOrder')
  async watchOrder(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: WatchOrderDto,
  ): Promise<{ event: string; data: { orderId: number } }> {
    const user = client.data.user as AuthUser | undefined;
    if (!user) throw new WsException('Not found');

    let order: Order;
    try {
      order = this.orders.findOne(body.orderId);
    } catch {
      throw new WsException('Not found');
    }
    // The same Day 62 policy used by HTTP. Never reveal whether a stranger's order exists.
    if (!this.policy.can(user, 'read', order)) throw new WsException('Not found');

    await client.join(`order:${order.id}`);
    return { event: 'watching', data: { orderId: order.id } };
  }

  @SubscribeMessage('unwatchOrder')
  async unwatchOrder(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: WatchOrderDto,
  ): Promise<{ event: string; data: { orderId: number } }> {
    await client.leave(`order:${body.orderId}`);
    return { event: 'unwatched', data: { orderId: body.orderId } };
  }

  @OnEvent(ORDER_APP_EVENTS.STATUS_CHANGED)
  handleOrderStatusChanged(order: Order): void {
    this.server.to(`order:${order.id}`).emit('order.status', toOrderStatusEvent(order));
  }

  @OnEvent(ORDER_APP_EVENTS.CREATED)
  handleOrderCreated(order: Order): void {
    this.server.to(`restaurant:${order.restaurantId}`).emit('order.created', toOrderCreatedEvent(order));
  }
}
