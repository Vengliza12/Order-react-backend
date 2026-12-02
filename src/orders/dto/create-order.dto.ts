import type { SugarLevel } from '../order-options.js';

export class CreateOrderDto {
  storeId: string;
  customer: string;
  items: number;
  total: number;
  sugarLevel?: SugarLevel | null;
}
