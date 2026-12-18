import {
  Body, Controller, Get, Param, ParseIntPipe, Post, Query, Res, UseGuards, UseInterceptors, UploadedFile, ParseFilePipe, MaxFileSizeValidator, FileTypeValidator, HttpStatus, HttpCode,
} from '@nestjs/common';
import { ApiBody, ApiConsumes, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { Inject } from '@nestjs/common';
import { ImageUploadService } from '../common/upload/image-upload.service';
import { RestaurantUploadPolicyGuard } from '../common/upload/upload-policy.guard';
import { STORAGE } from '../common/storage/storage.constants';
import type { StorageService } from '../common/storage/storage.service';
import type { Response } from 'express';
import { API_BASE } from '../common/api.constants';
import { ApiAreaQuery, ApiAuthRequired, ApiError } from '../common/decorators/api-docs.decorator';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { setLocation } from '../common/location';
import type{ Page } from '../common/page';
import { ParseAreaPipe } from '../common/pipes/parse-area.pipe';
import type { Dish } from '../dishes/dish.types';
import { DishDto, PagedDishDto } from '../dishes/dto/dish.dto';
import { DishesService } from '../dishes/dishes.service';
import { FindDishesQuery } from '../dishes/dto/find-dishes.query';
import { CreateRestaurantDto } from './dto/create-restaurant.dto';
import { FindRestaurantsQuery } from './dto/find-restaurants.query';
import { PagedRestaurantDto, RestaurantDto } from './dto/restaurant.dto';
import type { Area, Restaurant } from './restaurant.types';
import { RestaurantsService } from './restaurants.service';

@ApiTags('restaurants')
@Controller('restaurants')
export class RestaurantsController {
  constructor(
    private readonly restaurants: RestaurantsService,
    private readonly dishes: DishesService,
    private readonly imageUploads: ImageUploadService,
    @Inject(STORAGE) private readonly storage: StorageService,
  ) {}

  @Public()
  @Get()
  @ApiOperation({
    summary: 'List restaurants, filtered, sorted and paged',
    description:
      'Closed restaurants still appear: check `isOpen`, or ask for open ones only with `?isOpen=true`. ' +
      'Sorted by name unless `sort` says otherwise.',
  })
  @ApiAreaQuery()
  @ApiOkResponse({ type: PagedRestaurantDto })
  @ApiError(400, 'A query value is invalid: unknown area, limit over 50, unknown sort field, isOpen that is not true or false')
  findAll(
    @Query() q: FindRestaurantsQuery,
    @Query('area', ParseAreaPipe) areas?: Area[],
  ): Page<Restaurant> {
    const page = this.restaurants.findAll(q, areas);
    return { ...page, items: page.items.map(item => this.withImageUrls(item)) };
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'One restaurant by id' })
  @ApiOkResponse({ type: RestaurantDto })
  @ApiError(400, 'The id is not a whole number')
  @ApiError(404, 'No restaurant with that id')
  findOne(@Param('id', ParseIntPipe) id: number): Restaurant {
    return this.withImageUrls(this.restaurants.findOne(id));
  }

  @Public()
  @Get(':id/dishes')
  @ApiOperation({ summary: "List a restaurant's menu, sorted and paged" })
  @ApiOkResponse({ type: PagedDishDto })
  @ApiError(400, 'The id or a query value is invalid')
  @ApiError(404, 'No restaurant with that id')
  findDishes(
    @Param('id', ParseIntPipe) id: number,
    @Query() q: FindDishesQuery,
  ): Page<Dish> {
    this.restaurants.findOne(id);
    const page = this.dishes.findAll(q, id);
    return { ...page, items: page.items.map(item => this.withImageUrls(item)) };
  }

  @Public()
  @Get(':id/dishes/:dishId')
  @ApiOperation({ summary: "One dish from a restaurant's menu" })
  @ApiOkResponse({ type: DishDto })
  @ApiError(400, 'An id is not a whole number')
  @ApiError(404, 'The restaurant does not exist, the dish does not exist, or the dish is on another restaurant\'s menu')
  findDish(
    @Param('id', ParseIntPipe) id: number,
    @Param('dishId', ParseIntPipe) dishId: number,
  ): Dish {
    this.restaurants.findOne(id);
    return this.withImageUrls(this.dishes.findOneOfRestaurant(id, dishId));
  }


  @Post(':id/image')
  @HttpCode(HttpStatus.OK)
  @Roles('restaurant', 'staff')
  @UseGuards(RestaurantUploadPolicyGuard)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 2 * 1024 * 1024, files: 1 } }))
  @ApiAuthRequired()
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } }, required: ['file'] } })
  @ApiOperation({ summary: 'Upload or replace a restaurant image (maximum 2 MB)' })
  @ApiOkResponse({ type: RestaurantDto, description: 'Image processed into a full WebP and thumbnail.' })
  @ApiError(400, 'The restaurant id is not a whole number.')
  @ApiError(403, 'The caller is not allowed to manage this restaurant.')
  @ApiError(404, 'The restaurant does not exist.')
  @ApiError(413, 'The uploaded file exceeds 2 MB.')
  @ApiError(422, 'The file bytes are not a supported JPEG, PNG or WebP image.')
  async uploadImage(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile(new ParseFilePipe({
      validators: [new MaxFileSizeValidator({ maxSize: 2 * 1024 * 1024 }), new FileTypeValidator({ fileType: /^image\/(jpeg|png|webp)$/ })],
      errorHttpStatusCode: HttpStatus.UNPROCESSABLE_ENTITY,
    })) file: Express.Multer.File,
  ) {
    const previous = this.restaurants.findOne(id);
    const stored = await this.imageUploads.store(file, 'restaurants');
    try {
      const updated = this.restaurants.setImage(id, stored);
      await this.imageUploads.remove([previous.imageKey, previous.thumbnailKey]).catch(() => undefined);
      return { ...updated, imageUrl: this.storage.urlFor(stored.imageKey), thumbnailUrl: this.storage.urlFor(stored.thumbnailKey) };
    } catch (error) {
      await this.imageUploads.remove([stored.imageKey, stored.thumbnailKey]).catch(() => undefined);
      throw error;
    }
  }

  // GET /restaurants/:id/orders lives in OrdersModule (RestaurantOrdersController).

  // Day 62 answers Day 61's open question: only STAFF onboard restaurants.
  @Post()
  @Roles('staff')
  @ApiAuthRequired()
  @ApiOperation({
    summary: 'Add a restaurant',
    description: 'The server assigns the id. Open by default. Staff only.',
  })
  @ApiCreatedResponse({
    type: RestaurantDto,
    description: 'Created. The Location header holds the new restaurant\'s address, /api/v1/restaurants/{id}.',
  })
  @ApiError(400, 'Validation failed: `message` lists every problem at once, and a field the API does not know is rejected too')
  @ApiError(403, 'Your token has no staff role')
  @ApiError(409, 'A restaurant with that name already exists')
  create(
    @Body() dto: CreateRestaurantDto,
    @Res({ passthrough: true }) res: Response,
  ): Restaurant {
    const created = this.restaurants.create(dto);
    setLocation(res, `${API_BASE}/restaurants/${created.id}`);
    return created;
  }

  private withImageUrls<T extends { imageKey?: string; thumbnailKey?: string }>(item: T) {
    return { ...item, imageUrl: item.imageKey ? this.storage.urlFor(item.imageKey) : null, thumbnailUrl: item.thumbnailKey ? this.storage.urlFor(item.thumbnailKey) : null };
  }

}
