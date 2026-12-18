import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MulterModule } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { ServerConfig, UploadsConfig } from '../config/configuration';
import { DrizzleModule } from '../drizzle/drizzle.module';
import { ImageModule } from '../image/image.module';
import { ProductController } from './product.controller';
import { ProductService } from './product.service';

@Module({
  imports: [
    DrizzleModule,
    ImageModule,
    MulterModule.registerAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService<ServerConfig>) => ({
        storage: memoryStorage(),
        limits: {
          fileSize: configService.get<UploadsConfig>('uploads')!.maxFileSize,
          files: 1,
        },
      }),
    }),
  ],
  controllers: [ProductController],
  providers: [ProductService],
  exports: [ProductService],
})
export class ProductModule {}
