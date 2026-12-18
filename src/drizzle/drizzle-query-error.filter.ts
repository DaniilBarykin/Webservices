import type { ExceptionFilter } from '@nestjs/common';
import { Catch, ConflictException, NotFoundException } from '@nestjs/common';
import { DrizzleQueryError } from 'drizzle-orm';

@Catch(DrizzleQueryError)
export class DrizzleQueryErrorFilter implements ExceptionFilter {
  catch(error: DrizzleQueryError) {
    if (!error.cause || !('code' in error.cause)) {
      throw new Error(error.message || 'Unknown database error');
    }

    const {
      cause: { code, message },
    } = error;

    switch (code) {
      case 'ER_DUP_ENTRY':
        if (message.includes('idx_brand_name_unique')) {
          throw new ConflictException('A brand with this name already exists');
        } else if (message.includes('idx_category_name_unique')) {
          throw new ConflictException(
            'A category with this name already exists',
          );
        } else if (message.includes('idx_user_email_unique')) {
          throw new ConflictException(
            'There is already a user with this email address',
          );
        } else {
          throw new ConflictException('This item already exists');
        }
      case 'ER_NO_REFERENCED_ROW_2':
        if (message.includes('brand_id')) {
          throw new NotFoundException('No brand with this id exists');
        } else if (message.includes('category_id')) {
          throw new NotFoundException('No category with this id exists');
        } else if (message.includes('product_id')) {
          throw new NotFoundException('No product with this id exists');
        }
        break;
      case 'ER_ROW_IS_REFERENCED_2':
        throw new ConflictException(
          'This item is still referenced by other data',
        );
    }

    throw error;
  }
}
