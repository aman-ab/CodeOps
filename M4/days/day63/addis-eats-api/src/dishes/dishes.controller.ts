import {
  Body, Controller, Get, Param, ParseIntPipe, Patch, Query, UseGuards,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiAuthRequired, ApiError } from '../common/decorators/api-docs.decorator';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { DishPolicyGuard } from '../common/guards/dish-policy.guard';
import type { Page } from '../common/page';
import { CheckDishPolicy } from '../common/policies/check-policy.decorator';
import type { Dish } from './dish.types';
import { DishDto, PagedDishDto } from './dto/dish.dto';
import { FindDishesQuery } from './dto/find-dishes.query';
import { UpdateDishDto } from './dto/update-dish.dto';
import { DishesService } from './dishes.service';

@ApiTags('dishes')
@UseGuards(DishPolicyGuard) // acts only where @CheckDishPolicy() is present
@Controller('dishes')
export class DishesController {
  constructor(private readonly dishes: DishesService) {}

  @Public() // the menu is public: it is marketing (the PATCH below is NOT: no class-level @Public)
  @Get()
  @ApiOperation({
    summary: 'List dishes across all restaurants, sorted and paged',
    description: 'Prices are whole santim. Use `?restaurantId=` for one restaurant, or `GET /restaurants/{id}/dishes`.',
  })
  @ApiOkResponse({ type: PagedDishDto })
  @ApiError(400, 'A query value is invalid')
  findAll(@Query() q: FindDishesQuery): Page<Dish> {
    return this.dishes.findAll(q);
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'One dish by id' })
  @ApiOkResponse({ type: DishDto })
  @ApiError(400, 'The id is not a whole number')
  @ApiError(404, 'No dish with that id')
  findOne(@Param('id', ParseIntPipe) id: number): Dish {
    return this.dishes.findOne(id);
  }

  @Patch(':id')
  @Roles('restaurant', 'staff')
  @CheckDishPolicy('edit')
  @ApiAuthRequired()
  @ApiOperation({
    summary: 'Edit a dish: its name and/or price',
    description:
      'A restaurant may edit only the dishes on ITS OWN menu; staff may edit any. A dish\'s existence is public, so editing someone else\'s answers 403, not 404.',
  })
  @ApiOkResponse({ type: DishDto })
  @ApiError(400, 'The id is not a whole number, or a field is invalid (price must be a whole number of santim, 0 or more)')
  @ApiError(403, 'Your role may not edit dishes, or the dish is on another restaurant\'s menu')
  @ApiError(404, 'No dish with that id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateDishDto,
  ): Dish {
    return this.dishes.update(id, dto);
  }
}
