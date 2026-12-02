import { Injectable } from '@nestjs/common';
import type { ArgumentMetadata, PipeTransform } from '@nestjs/common';
import {
  readBody,
  readInteger,
  readMoney,
  readText,
  storeIdPipe,
} from '../../common/record-validation.js';
import { UpdateProductDto } from './update-product.dto.js';

const fields = {
  name: (value: unknown) => readText('name', 100, value),
  category: (value: unknown) => readText('category', 100, value),
  price: (value: unknown) => readMoney('price', value),
  stock: (value: unknown) => readInteger('stock', 0, value),
};

@Injectable()
export class ProductValidationPipe implements PipeTransform {
  async transform(value: unknown, metadata: ArgumentMetadata) {
    if (metadata.metatype === UpdateProductDto) return readBody(value, fields);

    const body = readBody(value, { ...fields, storeId: (id) => id }, [
      ...Object.keys(fields),
      'storeId',
    ]);
    body.storeId = await storeIdPipe.transform(body.storeId, metadata);
    return body;
  }
}
