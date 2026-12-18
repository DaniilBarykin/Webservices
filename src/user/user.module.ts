import { Module } from '@nestjs/common';
import { UserController } from './user.controller';
import { UserService } from './user.service';
import { DrizzleModule } from '../drizzle/drizzle.module';
import { AuthModule } from '../auth/auth.module';
import { OrderModule } from '../order/order.module';

@Module({
  imports: [AuthModule, DrizzleModule, OrderModule],
  controllers: [UserController],
  providers: [UserService],
})
export class UserModule {}
