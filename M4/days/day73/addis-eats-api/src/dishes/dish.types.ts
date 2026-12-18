export interface Dish {
  readonly id: number;
  restaurantId: number;
  name: string;
  priceSantim: number;
  available: boolean;
  imageKey?: string;
  thumbnailKey?: string;
  imageOriginalName?: string;
  imageMimeType?: string;
  imageSize?: number;
}
