import type { OrderStatus, SugarLevel } from '../order-options.js';

export class UpdateOrderDto {
  customer?: string;
  items?: number;
  total?: number;
  sugarLevel?: SugarLevel | null;
  status?: OrderStatus;
}
