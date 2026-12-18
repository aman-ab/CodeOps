import {
  Body, Controller, Get, Param, ParseIntPipe, Patch, Query, UseGuards, Post, UseInterceptors, UploadedFile, ParseFilePipe, MaxFileSizeValidator, FileTypeValidator, HttpStatus, HttpCode,
} from '@nestjs/common';
import { ApiBody, ApiConsumes, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { Inject } from '@nestjs/common';
import { ImageUploadService } from '../common/upload/image-upload.service';
import { DishUploadPolicyGuard } from '../common/upload/upload-policy.guard';
import { STORAGE } from '../common/storage/storage.constants';
import type { StorageService } from '../common/storage/storage.service';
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
  constructor(
    private readonly dishes: DishesService,
    private readonly imageUploads: ImageUploadService,
    @Inject(STORAGE) private readonly storage: StorageService,
  ) {}

  @Public() // the menu is public: it is marketing (the PATCH below is NOT: no class-level @Public)
  @Get()
  @ApiOperation({
    summary: 'List dishes across all restaurants, sorted and paged',
    description: 'Prices are whole santim. Use `?restaurantId=` for one restaurant, or `GET /restaurants/{id}/dishes`.',
  })
  @ApiOkResponse({ type: PagedDishDto })
  @ApiError(400, 'A query value is invalid')
  findAll(@Query() q: FindDishesQuery): Page<Dish> {
    const page = this.dishes.findAll(q);
    return { ...page, items: page.items.map(item => this.withImageUrls(item)) };
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'One dish by id' })
  @ApiOkResponse({ type: DishDto })
  @ApiError(400, 'The id is not a whole number')
  @ApiError(404, 'No dish with that id')
  findOne(@Param('id', ParseIntPipe) id: number): Dish {
    return this.withImageUrls(this.dishes.findOne(id));
  }


  @Post(':id/image')
  @HttpCode(HttpStatus.OK)
  @Roles('restaurant', 'staff')
  @UseGuards(DishUploadPolicyGuard)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 2 * 1024 * 1024, files: 1 } }))
  @ApiAuthRequired()
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } }, required: ['file'] } })
  @ApiOperation({ summary: 'Upload or replace a dish image (maximum 2 MB)' })
  @ApiOkResponse({ type: DishDto, description: 'Image processed into a full WebP and thumbnail.' })
  @ApiError(400, 'The dish id is not a whole number.')
  @ApiError(403, 'The caller is not allowed to manage this dish.')
  @ApiError(404, 'The dish does not exist.')
  @ApiError(413, 'The uploaded file exceeds 2 MB.')
  @ApiError(422, 'The file bytes are not a supported JPEG, PNG or WebP image.')
  async uploadImage(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile(new ParseFilePipe({
      validators: [new MaxFileSizeValidator({ maxSize: 2 * 1024 * 1024 }), new FileTypeValidator({ fileType: /^image\/(jpeg|png|webp)$/ })],
      errorHttpStatusCode: HttpStatus.UNPROCESSABLE_ENTITY,
    })) file: Express.Multer.File,
  ) {
    const previous = this.dishes.findOne(id);
    const stored = await this.imageUploads.store(file, 'dishes');
    try {
      const updated = this.dishes.setImage(id, stored);
      await this.imageUploads.remove([previous.imageKey, previous.thumbnailKey]).catch(() => undefined);
      return { ...updated, imageUrl: this.storage.urlFor(stored.imageKey), thumbnailUrl: this.storage.urlFor(stored.thumbnailKey) };
    } catch (error) {
      await this.imageUploads.remove([stored.imageKey, stored.thumbnailKey]).catch(() => undefined);
      throw error;
    }
  }

  @Patch(':id')
  @Roles('restaurant', 'staff')
  @CheckDishPolicy('edit')
  @ApiAuthRequired()
  @ApiOperation({
    summary: 'Edit a dish: its name, price, and/or availability',
    description:
      'A restaurant may edit only dishes on its own menu; staff may edit any. Cross-restaurant edits are concealed with 404.',
  })
  @ApiOkResponse({ type: DishDto })
  @ApiError(400, 'The id is not a whole number, or a field is invalid (price must be whole santim and available must be boolean)')
  @ApiError(404, 'No dish with that id, or it is not on your restaurant menu')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateDishDto,
  ): Dish {
    return this.withImageUrls(this.dishes.update(id, dto));
  }

  private withImageUrls<T extends { imageKey?: string; thumbnailKey?: string }>(item: T) {
    return { ...item, imageUrl: item.imageKey ? this.storage.urlFor(item.imageKey) : null, thumbnailUrl: item.thumbnailKey ? this.storage.urlFor(item.thumbnailKey) : null };
  }

}
