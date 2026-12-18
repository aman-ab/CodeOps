import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsOptional, IsString, Length, Min } from 'class-validator';

export class UpdateDishDto {
  /**
   * New name. Omit to leave it unchanged.
   * @example "Doro Wat Special"
   */
  @ApiPropertyOptional({ example: 'Doro Wat Special', minLength: 2, maxLength: 80 })
  @IsOptional() @IsString() @Length(2, 80)
  name?: string;

  /**
   * New price in whole santim: 33000 is 330.00 ETB. 0 is allowed (a free item). Omit to leave it unchanged.
   * @example 33000
   */
  @ApiPropertyOptional({ example: 33000, minimum: 0, description: 'Whole santim.' })
  @IsOptional() @IsInt() @Min(0)
  priceSantim?: number;

  /** Whether customers can currently order this dish. */
  @ApiPropertyOptional({ example: true, description: 'Whether customers can currently order this dish.' })
  @IsOptional() @IsBoolean()
  available?: boolean;
}
