import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsPositive, Max, Min } from 'class-validator';

export class OrderLineDto {
  /**
   * Id of a dish on the menu of the restaurant being ordered from.
   * @example 1
   */
  @ApiProperty({ example: 1, description: 'A dish on the selected restaurant menu.' })
  @IsInt() @IsPositive()
  dishId!: number;

  /**
   * How many of that dish, 1 to 20.
   * @example 2
   */
  @ApiProperty({ example: 2, minimum: 1, maximum: 20 })
  @IsInt() @Min(1) @Max(20)
  quantity!: number;
}
