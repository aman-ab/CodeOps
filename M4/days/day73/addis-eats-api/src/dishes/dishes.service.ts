import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { DishNotFoundError } from '../common/domain-errors';
import { Page, paginate } from '../common/page';
import { parseSort, sortRows } from '../common/sort';
import { DISH_SORT_FIELDS, FindDishesQuery } from './dto/find-dishes.query';
import { UpdateDishDto } from './dto/update-dish.dto';
import { Dish } from './dish.types';
import { DISH_REPOSITORY, type DishRepository } from './dishes.repository';

export const DISH_UPDATED_EVENT = 'dish.updated';

export interface DishUpdatedEvent {
  dishId: number;
  restaurantId: number;
  priceSantim: number;
  available: boolean;
}

@Injectable()
export class DishesService {
  constructor(
    @Inject(DISH_REPOSITORY) private readonly repo: DishRepository,
    private readonly events: EventEmitter2,
  ) {}

  // restaurantId from the PATH wins over ?restaurantId from the query
  findAll(q: FindDishesQuery, restaurantId?: number): Page<Dish> {
    const owner = restaurantId ?? q.restaurantId;
    let rows = this.repo.all();
    if (owner !== undefined) rows = rows.filter((d) => d.restaurantId === owner);

    rows = sortRows(rows, parseSort<(typeof DISH_SORT_FIELDS)[number]>(q.sort));
    return paginate(rows, q.limit, q.offset);
  }

  allForMaintenance(): Dish[] {
    return this.repo.all();
  }

  tryFindOneSync(id: number): Dish | undefined {
    return this.repo.byId(id);
  }

  setImage(
    id: number,
    image: { imageKey: string; thumbnailKey: string; originalName: string; mimeType: string; size: number },
  ): Dish {
    const dish = this.findOne(id);
    return this.repo.save({
      ...dish,
      imageKey: image.imageKey,
      thumbnailKey: image.thumbnailKey,
      imageOriginalName: image.originalName,
      imageMimeType: image.mimeType,
      imageSize: image.size,
    });
  }

  // For the policy guard: it decides which error to give, so "does it exist" must not throw.
  async tryFindOne(id: number): Promise<Dish | undefined> {
    return this.repo.byId(id);
  }

  update(id: number, dto: UpdateDishDto): Dish {
    const dish = this.findOne(id);
    const updated = this.repo.save({
      ...dish,
      ...(dto.name !== undefined ? { name: dto.name } : {}),
      ...(dto.priceSantim !== undefined ? { priceSantim: dto.priceSantim } : {}),
      ...(dto.available !== undefined ? { available: dto.available } : {}),
    });

    const event: DishUpdatedEvent = {
      dishId: updated.id,
      restaurantId: updated.restaurantId,
      priceSantim: updated.priceSantim,
      available: updated.available,
    };
    this.events.emit(DISH_UPDATED_EVENT, event);

    return updated;
  }

  findOne(id: number): Dish {
    const hit = this.repo.byId(id);
    if (!hit) throw new DishNotFoundError(id);
    return hit;
  }

  // Every id must exist (404 otherwise). Duplicates are collapsed.
  findByIds(ids: readonly number[]): Dish[] {
    return [...new Set(ids)].map((id) => this.findOne(id));
  }

  findOneOfRestaurant(restaurantId: number, dishId: number): Dish {
    const hit = this.repo.byId(dishId);
    if (!hit || hit.restaurantId !== restaurantId) {
      throw new DishNotFoundError(dishId, restaurantId);
    }
    return hit;
  }
}
