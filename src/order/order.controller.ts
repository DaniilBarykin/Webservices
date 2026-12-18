import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/currentUser.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role, type Session } from '../types/auth';
import {
  CreateOrderRequestDto,
  OrderDetailResponseDto,
  OrderListResponseDto,
  OrderQueryDto,
  UpdateOrderRequestDto,
  UpdateOrderStatusRequestDto,
} from './order.dto';
import { OrderService } from './order.service';

@ApiTags('Orders')
@ApiBearerAuth()
@ApiUnauthorizedResponse({
  description: 'Unauthorized - you need to be signed in',
})
@Controller('orders')
export class OrderController {
  constructor(private readonly orderService: OrderService) {}

  @ApiOkResponse({
    description:
      'Get orders (users get their own orders, admins get all orders)',
    type: OrderListResponseDto,
  })
  @Get()
  async getAllOrders(
    @CurrentUser() user: Session,
    @Query() query: OrderQueryDto,
  ): Promise<OrderListResponseDto> {
    return this.orderService.getAll(user, query);
  }

  @ApiOkResponse({
    description: 'Get an order with its order lines',
    type: OrderDetailResponseDto,
  })
  @ApiNotFoundResponse({ description: 'Order not found' })
  @Get(':id')
  async getOrderById(
    @CurrentUser() user: Session,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<OrderDetailResponseDto> {
    return this.orderService.getById(user, id);
  }

  @ApiCreatedResponse({
    description: 'Place an order; stock is reserved immediately',
    type: OrderDetailResponseDto,
  })
  @ApiBadRequestResponse({ description: 'Invalid input data' })
  @ApiNotFoundResponse({ description: 'Product or size not found' })
  @ApiConflictResponse({ description: 'Insufficient stock' })
  @Post()
  async createOrder(
    @CurrentUser() user: Session,
    @Body() dto: CreateOrderRequestDto,
  ): Promise<OrderDetailResponseDto> {
    return this.orderService.create(user, dto);
  }

  @ApiOkResponse({
    description: 'Change the shipping address of a pending order',
    type: OrderDetailResponseDto,
  })
  @ApiBadRequestResponse({ description: 'Invalid input data' })
  @ApiNotFoundResponse({ description: 'Order not found' })
  @ApiConflictResponse({ description: 'Order is no longer pending' })
  @Put(':id')
  async updateOrder(
    @CurrentUser() user: Session,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateOrderRequestDto,
  ): Promise<OrderDetailResponseDto> {
    return this.orderService.update(user, id, dto);
  }

  @ApiOkResponse({
    description:
      'Change the status of an order. Users can only cancel their own pending orders; admins can ship and deliver.',
    type: OrderDetailResponseDto,
  })
  @ApiBadRequestResponse({ description: 'Invalid status' })
  @ApiForbiddenResponse({ description: 'Users can only cancel orders' })
  @ApiNotFoundResponse({ description: 'Order not found' })
  @ApiConflictResponse({ description: 'Status change not allowed' })
  @Put(':id/status')
  async updateOrderStatus(
    @CurrentUser() user: Session,
    @Param('id', ParseIntPipe) id: number,
    @Body() { status }: UpdateOrderStatusRequestDto,
  ): Promise<OrderDetailResponseDto> {
    return this.orderService.updateStatus(user, id, status);
  }

  @ApiNoContentResponse({ description: 'Delete an order (admin only)' })
  @ApiNotFoundResponse({ description: 'Order not found' })
  @ApiForbiddenResponse({ description: 'Only admins can delete orders' })
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(Role.ADMIN)
  async deleteOrder(
    @CurrentUser() user: Session,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<void> {
    return this.orderService.delete(user, id);
  }
}
