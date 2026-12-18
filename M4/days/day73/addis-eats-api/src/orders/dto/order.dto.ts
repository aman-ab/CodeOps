import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AREAS, type Area } from '../../restaurants/restaurant.types';
import { ORDER_STATUSES, type OrderStatus } from '../order.types';
import { OrderLineDto } from './order-line.dto';


export class OrderLineResponseDto extends OrderLineDto {
  @ApiProperty({
    description: 'Unit price in whole santim captured when the order was placed.',
    example: 32000,
  })
  unitPriceSantim!: number;
}

export class OrderDto {
  @ApiProperty({ description: 'Assigned by the server.', example: 15 })
  id!: number;

  @ApiProperty({ description: 'The name to deliver to.', example: 'Almaz Bekele' })
  customer!: string;

  @ApiProperty({ description: 'The user who placed the order: its owner.', example: 2 })
  customerId!: number;

  @ApiPropertyOptional({ description: 'The courier the order is assigned to, once assigned.', example: 4 })
  courierId?: number;

  @ApiProperty({ enum: AREAS, example: 'Bole' })
  area!: Area;

  @ApiProperty({ enum: ORDER_STATUSES, description: 'Every new order starts as PENDING.', example: 'PENDING' })
  status!: OrderStatus;

  @ApiProperty({ example: 1 })
  restaurantId!: number;

  @ApiProperty({ type: [OrderLineResponseDto] })
  lines!: OrderLineResponseDto[];

  @ApiPropertyOptional({ description: 'Whole santim.', example: 5000 })
  tipSantim?: number;

  @ApiPropertyOptional({ description: 'TeleBirr number.', example: '0912345678' })
  phone?: string;

  @ApiProperty({
    description: 'Whole santim. 69000 is 690.00 ETB. Computed by the server: captured unit price x quantity for every line, plus the tip. A request that tries to send it is rejected (400).',
    example: 69000,
  })
  totalSantim!: number;
}

export class PagedOrderDto {
  @ApiProperty({ type: [OrderDto], description: 'With ?fields= each item holds only those fields.' })
  items!: OrderDto[];

  @ApiProperty({ description: 'Matches BEFORE paging.', example: 14 })
  total!: number;

  @ApiProperty({ example: 20 })
  limit!: number;

  @ApiProperty({ example: 0 })
  offset!: number;
}
