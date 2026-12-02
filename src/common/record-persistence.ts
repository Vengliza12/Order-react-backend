import type { ColumnOptions } from 'typeorm';

export const moneyColumn: ColumnOptions = {
  type: 'numeric',
  precision: 10,
  scale: 2,
  transformer: { to: (value: number) => value, from: Number },
};

export function isStoreForeignKeyViolation(error: unknown) {
  const driver = (
    error as {
      driverError?: { code?: string; constraint?: string };
    } | null
  )?.driverError;
  return (
    driver?.code === '23503' &&
    (driver.constraint === 'FK_products_store' ||
      driver.constraint === 'FK_orders_store')
  );
}
