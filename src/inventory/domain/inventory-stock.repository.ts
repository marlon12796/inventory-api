import { TipoMovimiento } from '#generated/prisma/client.js';
import { InventoryStock } from './entities/inventory-stock.entity.js';

export const INVENTORY_STOCK_REPOSITORY = Symbol('INVENTORY_STOCK_REPOSITORY');

export interface ExecuteMovementParams {
  empresaId: string;
  almacenId: string;
  productoId: string;
  operation: (stock: InventoryStock) => {
    tipo: TipoMovimiento;
    cantidad: number;
  };
}

export interface MovementTransactionResult {
  movementId: string;
  stock: InventoryStock;
  tipo: TipoMovimiento;
  cantidad: number;
  stockResultante: number;
  createdAt: Date;
}

export interface InventoryStockRepository {
  existsWarehouse(empresaId: string, almacenId: string): Promise<boolean>;

  findStocks(
    empresaId: string,
    almacenId?: string,
    productoId?: string,
  ): Promise<InventoryStock[]>;

  getUnitsSoldIn30Days(
    empresaId: string,
    almacenId: string,
    productoId: string,
    cutoffDate: Date,
  ): Promise<number>;

  executeMovementInTransaction(
    params: ExecuteMovementParams,
  ): Promise<MovementTransactionResult>;
}
