import { Inject, Injectable, UnprocessableEntityException } from '@nestjs/common';
import { fileTypeFromBuffer } from 'file-type';
import sharp from 'sharp';
import { randomUUID } from 'node:crypto';
import { STORAGE } from '../storage/storage.constants';
import type { StorageService } from '../storage/storage.service';

const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/webp']);

export interface StoredImageVariants {
  imageKey: string;
  thumbnailKey: string;
  originalName: string;
  mimeType: string;
  size: number;
}

@Injectable()
export class ImageUploadService {
  constructor(@Inject(STORAGE) private readonly storage: StorageService) {}

  async store(file: Express.Multer.File, folder: 'restaurants' | 'dishes'): Promise<StoredImageVariants> {
    const detected = await fileTypeFromBuffer(file.buffer);
    if (!detected || !ALLOWED.has(detected.mime)) {
      throw new UnprocessableEntityException('File content is not an accepted JPEG, PNG, or WebP image');
    }

    let full: Buffer;
    let thumbnail: Buffer;
    try {
      full = await sharp(file.buffer, { failOn: 'error' })
        .rotate()
        .resize(1200, 800, { fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 82 })
        .toBuffer();
      thumbnail = await sharp(file.buffer, { failOn: 'error' })
        .rotate()
        .resize(320, 240, { fit: 'cover' })
        .webp({ quality: 70 })
        .toBuffer();
    } catch {
      throw new UnprocessableEntityException('Image is corrupt or cannot be decoded');
    }

    const id = randomUUID();
    const imageKey = `${folder}/${id}.webp`;
    const thumbnailKey = `${folder}/${id}-thumb.webp`;
    await this.storage.put(imageKey, full, 'image/webp');
    try {
      await this.storage.put(thumbnailKey, thumbnail, 'image/webp');
    } catch (error) {
      await this.storage.delete(imageKey).catch(() => undefined);
      throw error;
    }

    return {
      imageKey,
      thumbnailKey,
      originalName: file.originalname,
      mimeType: detected.mime,
      size: file.size,
    };
  }

  async remove(keys: Array<string | undefined>): Promise<void> {
    await Promise.all(keys.filter((key): key is string => Boolean(key)).map(key => this.storage.delete(key)));
  }
}
