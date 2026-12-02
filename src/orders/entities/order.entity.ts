import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { moneyColumn } from '../../common/record-persistence.js';
import { Store } from '../../stores/entities/store.entity.js';
import { OrderStatus, SugarLevel } from '../order-options.js';

@Entity('orders')
export class Order {
  @PrimaryGeneratedColumn()
  id: number;

  @Index()
  @Column({ type: 'uuid' })
  storeId: string;

  @ManyToOne(() => Store, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'storeId', foreignKeyConstraintName: 'FK_orders_store' })
  store: Store;

  @Column({ type: 'varchar', length: 100 })
  customer: string;

  @Column({ type: 'integer' })
  items: number;

  @Column(moneyColumn)
  total: number;

  @Column({ type: 'enum', enum: SugarLevel, nullable: true })
  sugarLevel: SugarLevel | null;

  @Column({ type: 'enum', enum: OrderStatus, default: OrderStatus.Pending })
  status: OrderStatus;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
