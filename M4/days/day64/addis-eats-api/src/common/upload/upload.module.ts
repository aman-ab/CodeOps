import { Module } from '@nestjs/common';
import { LocalStorageService } from '../storage/local-storage.service';
import { STORAGE } from '../storage/storage.constants';
import { ImageUploadService } from './image-upload.service';

@Module({
  providers: [ImageUploadService, LocalStorageService, { provide: STORAGE, useExisting: LocalStorageService }],
  exports: [ImageUploadService, STORAGE],
})
export class UploadModule {}
