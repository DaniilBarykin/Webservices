import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import sharp from 'sharp';
import { mkdir, unlink } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { ServerConfig, UploadsConfig } from '../config/configuration';

export const UPLOADS_URL_PREFIX = '/api/uploads';
const PRODUCT_IMAGE_PATTERN = /^product-\d+-[0-9a-f-]{36}\.webp$/;

@Injectable()
export class ImageService {
  private readonly logger = new Logger(ImageService.name);
  private readonly uploadsDir: string;

  constructor(configService: ConfigService<ServerConfig>) {
    const { dir } = configService.get<UploadsConfig>('uploads')!;
    this.uploadsDir = path.resolve(dir);
  }

  resolveProductImage(fileName: string): string | null {
    if (!PRODUCT_IMAGE_PATTERN.test(fileName)) return null;
    return path.join(this.uploadsDir, 'products', fileName);
  }

  async saveProductImage(productId: number, buffer: Buffer): Promise<string> {
    const folder = path.join(this.uploadsDir, 'products');
    await mkdir(folder, { recursive: true });

    const fileName = `product-${productId}-${randomUUID()}.webp`;

    await sharp(buffer)
      .rotate()
      .resize(1200, 1200, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 80 })
      .toFile(path.join(folder, fileName));

    this.logger.log(`Saved image ${fileName} for product ${productId}`);

    return `${UPLOADS_URL_PREFIX}/products/${fileName}`;
  }

  async deleteImage(url: string | null): Promise<void> {
    if (!url?.startsWith(`${UPLOADS_URL_PREFIX}/`)) return;

    const relativePath = url.slice(UPLOADS_URL_PREFIX.length + 1);
    const filePath = path.resolve(this.uploadsDir, relativePath);

    if (!filePath.startsWith(this.uploadsDir + path.sep)) return;

    try {
      await unlink(filePath);
    } catch (error) {
      this.logger.warn(`Could not delete image ${filePath}: ${String(error)}`);
    }
  }

  async isValidImage(buffer: Buffer): Promise<boolean> {
    try {
      const { format } = await sharp(buffer).metadata();
      return ['jpeg', 'png', 'webp'].includes(format ?? '');
    } catch {
      return false;
    }
  }
}
