import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  optionalStoreIdPipe,
  RecordIdPipe,
} from '../common/record-validation.js';
import { OrdersService } from './orders.service.js';
import { CreateOrderDto } from './dto/create-order.dto.js';
import { UpdateOrderDto } from './dto/update-order.dto.js';
import { OrderValidationPipe } from './dto/order-validation.pipe.js';

@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  create(@Body(OrderValidationPipe) createOrderDto: CreateOrderDto) {
    return this.ordersService.create(createOrderDto);
  }

  @Get()
  findAll(@Query('storeId', optionalStoreIdPipe) storeId?: string) {
    return this.ordersService.findAll(storeId);
  }

  @Get(':id')
  findOne(@Param('id', RecordIdPipe) id: number) {
    return this.ordersService.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id', RecordIdPipe) id: number,
    @Body(OrderValidationPipe) updateOrderDto: UpdateOrderDto,
  ) {
    return this.ordersService.update(id, updateOrderDto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', RecordIdPipe) id: number) {
    return this.ordersService.remove(id);
  }
}
