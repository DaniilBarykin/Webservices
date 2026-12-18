import { Controller, Get, NotFoundException, Param, Res } from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { Public } from '../auth/decorators/public.decorator';
import { ImageService } from './image.service';

@ApiTags('Images')
@Controller('uploads')
export class ImageController {
  constructor(private readonly imageService: ImageService) {}

  @ApiOkResponse({ description: 'The product image (WebP)' })
  @ApiNotFoundResponse({ description: 'Image not found' })
  @ApiProduces('image/webp')
  @Public()
  @Get('products/:fileName')
  getProductImage(
    @Param('fileName') fileName: string,
    @Res() res: Response,
  ): void {
    const filePath = this.imageService.resolveProductImage(fileName);

    if (!filePath) {
      throw new NotFoundException('No image with this name exists');
    }

    res.sendFile(filePath, { maxAge: '7d' }, (err) => {
      if (err && !res.headersSent) {
        res.status(404).json({
          statusCode: 404,
          timestamp: new Date().toISOString(),
          message: 'No image with this name exists',
          details: null,
        });
      }
    });
  }
}
