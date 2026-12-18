import { IsBoolean, IsInt, IsOptional, IsString, Length, Min } from 'class-validator';

export class UpdateDishDto {
  /**
   * New name. Omit to leave it unchanged.
   * @example "Doro Wat Special"
   */
  @IsOptional() @IsString() @Length(2, 80)
  name?: string;

  /**
   * New price in whole santim: 33000 is 330.00 ETB. 0 is allowed (a free item). Omit to leave it unchanged.
   * @example 33000
   */
  @IsOptional() @IsInt() @Min(0)
  priceSantim?: number;

  /** Whether customers can currently order this dish. */
  @IsOptional() @IsBoolean()
  available?: boolean;
}
