import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mkdir, writeFile, unlink, readdir } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import type { StorageService } from './storage.service';

@Injectable()
export class LocalStorageService implements StorageService {
  private readonly root: string;

  constructor(config: ConfigService) {
    this.root = resolve(config.get<string>('UPLOAD_DIR') ?? './uploads');
  }

  private resolveKey(key: string): string {
    const full = resolve(this.root, key);
    if (full !== this.root && !full.startsWith(this.root + sep)) {
      throw new Error('Storage path escape refused');
    }
    return full;
  }

  async put(key: string, body: Buffer, _contentType: string): Promise<void> {
    const full = this.resolveKey(key);
    await mkdir(dirname(full), { recursive: true });
    await writeFile(full, body, { flag: 'wx' });
  }

  async listKeys(): Promise<string[]> {
    const walk = async (directory: string): Promise<string[]> => {
      let entries;
      try { entries = await readdir(directory, { withFileTypes: true }); }
      catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []; throw error; }
      const files = await Promise.all(entries.map(async (entry) => {
        const full = resolve(directory, entry.name);
        return entry.isDirectory() ? walk(full) : [full.slice(this.root.length + 1).split(sep).join('/')];
      }));
      return files.flat();
    };
    return walk(this.root);
  }

  async delete(key: string): Promise<void> {
    try { await unlink(this.resolveKey(key)); }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }

  urlFor(key: string): string {
    return `/static/${key.split('/').map(encodeURIComponent).join('/')}`;
  }
}
