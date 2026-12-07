import { Injectable } from '@nestjs/common';
import { TipoMovimiento } from '#generated/prisma/client.js';
import { PrismaService } from '../../../common/infrastructure/prisma.service.js';
import { InventoryStock } from '../../domain/entities/inventory-stock.entity.js';
import {
  ExecuteMovementParams,
  InventoryStockRepository,
  MovementTransactionResult,
} from '../../domain/inventory-stock.repository.js';
import {
  ProductNotFoundError,
  WarehouseNotFoundError,
} from '../../domain/inventory.errors.js';

@Injectable()
export class PrismaInventoryStockRepository implements InventoryStockRepository {
  constructor(private readonly prisma: PrismaService) {}

  async existsWarehouse(empresaId: string, almacenId: string): Promise<boolean> {
    const count = await this.prisma.warehouse.count({
      where: {
        empresaId,
        id: almacenId,
      },
    });
    return count > 0;
  }

  async findStocks(
    empresaId: string,
    almacenId?: string,
    productoId?: string,
  ): Promise<InventoryStock[]> {
    const where: any = { empresaId };
    if (almacenId) where.almacenId = almacenId;
    if (productoId) where.productoId = productoId;

    const rows = await this.prisma.productWarehouseStock.findMany({
      where,
      orderBy: [{ almacenId: 'asc' }, { productoId: 'asc' }],
    });

    return rows.map((row) =>
      InventoryStock.reconstitute({
        id: row.id,
        empresaId: row.empresaId,
        almacenId: row.almacenId,
        productoId: row.productoId,
        stockActual: row.stockActual,
        stockTransito: row.stockTransito,
        plazoEntregaDias: row.plazoEntregaDias,
        stockSeguridad: row.stockSeguridad,
        loteCompra: row.loteCompra,
        diasCobertura: row.diasCobertura,
      }),
    );
  }

  async getUnitsSoldIn30Days(
    empresaId: string,
    almacenId: string,
    productoId: string,
    cutoffDate: Date,
  ): Promise<number> {
    const thirtyDaysAgo = new Date(
      cutoffDate.getTime() - 30 * 24 * 60 * 60 * 1000,
    );

    const aggregate = await this.prisma.movement.aggregate({
      where: {
        empresaId,
        almacenId,
        productoId,
        tipo: TipoMovimiento.VENTA,
        createdAt: {
          gte: thirtyDaysAgo,
          lte: cutoffDate,
        },
      },
      _sum: {
        cantidad: true,
      },
    });

    return aggregate._sum.cantidad ?? 0;
  }

  async executeMovementInTransaction(
    params: ExecuteMovementParams,
  ): Promise<MovementTransactionResult> {
    return this.prisma.$transaction(async (tx) => {
      // 1. Validar existencia y aislamiento de almacén
      const warehouse = await tx.warehouse.findUnique({
        where: {
          empresaId_id: {
            empresaId: params.empresaId,
            id: params.almacenId,
          },
        },
      });

      if (!warehouse) {
        throw new WarehouseNotFoundError(params.almacenId);
      }

      // 2. Validar existencia y aislamiento de producto
      const product = await tx.product.findUnique({
        where: {
          empresaId_id: {
            empresaId: params.empresaId,
            id: params.productoId,
          },
        },
      });

      if (!product) throw new ProductNotFoundError(params.productoId);

      // 3. Bloqueo pesimista con SELECT FOR UPDATE
      const lockedStocks = await tx.$queryRaw<
        Array<{
          id: string;
          empresaId: string;
          almacenId: string;
          productoId: string;
          stockActual: number;
          stockTransito: number;
          plazoEntregaDias: number;
          stockSeguridad: number;
          loteCompra: number;
          diasCobertura: number;
        }>
      >`
        SELECT id, "empresaId", "almacenId", "productoId", "stockActual", "stockTransito",
               "plazoEntregaDias", "stockSeguridad", "loteCompra", "diasCobertura"
        FROM product_warehouse_stocks
        WHERE "empresaId" = ${params.empresaId}
          AND "almacenId" = ${params.almacenId}
          AND "productoId" = ${params.productoId}
        FOR UPDATE;
      `;

      if (!lockedStocks || lockedStocks.length === 0)
        throw new ProductNotFoundError(params.productoId);

      const row = lockedStocks[0];

      // 4. Reconstituir el Aggregate Root de Dominio
      const stock = InventoryStock.reconstitute({
        id: row.id,
        empresaId: row.empresaId,
        almacenId: row.almacenId,
        productoId: row.productoId,
        stockActual: row.stockActual,
        stockTransito: row.stockTransito,
        plazoEntregaDias: row.plazoEntregaDias,
        stockSeguridad: row.stockSeguridad,
        loteCompra: row.loteCompra,
        diasCobertura: row.diasCobertura,
      });

      // 5. Ejecutar la operación de negocio en el Aggregate Root
      const opResult = params.operation(stock);

      // 6. Persistir el nuevo estado del Aggregate
      await tx.productWarehouseStock.update({
        where: { id: stock.id },
        data: { stockActual: stock.stockActual },
      });

      // 7. Persistir el movimiento inmutable
      const movement = await tx.movement.create({
        data: {
          empresaId: params.empresaId,
          almacenId: params.almacenId,
          productoId: params.productoId,
          tipo: opResult.tipo,
          cantidad: opResult.cantidad,
          stockResultante: stock.stockActual,
        },
      });

      return {
        movementId: movement.id,
        stock,
        tipo: opResult.tipo,
        cantidad: opResult.cantidad,
        stockResultante: stock.stockActual,
        createdAt: movement.createdAt,
      };
    });
  }
}
