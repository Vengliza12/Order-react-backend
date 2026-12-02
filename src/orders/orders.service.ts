import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { isStoreForeignKeyViolation } from '../common/record-persistence.js';
import type { CreateOrderDto } from './dto/create-order.dto.js';
import type { UpdateOrderDto } from './dto/update-order.dto.js';
import { Order } from './entities/order.entity.js';
import { OrderStatus } from './order-options.js';

@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(Order) private readonly orders: Repository<Order>,
  ) {}

  async create(dto: CreateOrderDto) {
    try {
      const order = this.orders.create(dto);
      order.sugarLevel ??= null;
      return await this.orders.save(order);
    } catch (error) {
      if (isStoreForeignKeyViolation(error))
        throw new NotFoundException(`Store ${dto.storeId} not found`);
      throw error;
    }
  }

  findAll(storeId?: string) {
    return this.orders.find({
      where: storeId ? { storeId } : {},
      order: { id: 'DESC' },
    });
  }

  async findOne(id: number) {
    const order = await this.orders.findOneBy({ id });
    if (!order) throw new NotFoundException(`Order ${id} not found`);
    return order;
  }

  update(id: number, dto: UpdateOrderDto) {
    return this.orders.manager.transaction(async (manager) => {
      const orders = manager.getRepository(Order);
      const result = await orders.update(id, dto);
      if (!result.affected)
        throw new NotFoundException(`Order ${id} not found`);
      return orders.findOneByOrFail({ id });
    });
  }

  async remove(id: number): Promise<void> {
    await this.orders.manager.transaction(async (manager) => {
      const orders = manager.getRepository(Order);
      const order = await orders.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!order) throw new NotFoundException(`Order ${id} not found`);
      if (order.status !== OrderStatus.Pending)
        throw new ConflictException('Only pending orders can be deleted');
      await orders.delete(id);
    });
  }
}
