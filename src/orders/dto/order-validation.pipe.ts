import { Injectable } from '@nestjs/common';
import type { ArgumentMetadata, PipeTransform } from '@nestjs/common';
import {
  readBody,
  readChoice,
  readInteger,
  readMoney,
  readText,
  storeIdPipe,
} from '../../common/record-validation.js';
import { OrderStatus, SugarLevel } from '../order-options.js';
import { UpdateOrderDto } from './update-order.dto.js';

const statuses = Object.values(OrderStatus);
const sugarLevels = Object.values(SugarLevel);
const fields = {
  customer: (value: unknown) => readText('customer', 100, value),
  items: (value: unknown) => readInteger('items', 1, value),
  total: (value: unknown) => readMoney('total', value),
  sugarLevel: (value: unknown) =>
    value === null ? null : readChoice('sugarLevel', sugarLevels, value),
};

@Injectable()
export class OrderValidationPipe implements PipeTransform {
  async transform(value: unknown, metadata: ArgumentMetadata) {
    if (metadata.metatype === UpdateOrderDto)
      return readBody(value, {
        ...fields,
        status: (status) => readChoice('status', statuses, status),
      });

    const body = readBody(value, { ...fields, storeId: (id) => id }, [
      'storeId',
      'customer',
      'items',
      'total',
    ]);
    body.storeId = await storeIdPipe.transform(body.storeId, metadata);
    return body;
  }
}
