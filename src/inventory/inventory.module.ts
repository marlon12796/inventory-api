import { Module } from '@nestjs/common';
import { MovimientosController } from './infrastructure/controllers/movimientos.controller.js';
import { RegistrarMovimientoUseCase } from './application/use-cases/registrar-movimiento.use-case.js';
import { INVENTORY_STOCK_REPOSITORY } from './domain/inventory-stock.repository.js';
import { PrismaInventoryStockRepository } from './infrastructure/persistence/prisma-inventory-stock.repository.js';

@Module({
  controllers: [MovimientosController],
  providers: [
    RegistrarMovimientoUseCase,
    {
      provide: INVENTORY_STOCK_REPOSITORY,
      useClass: PrismaInventoryStockRepository,
    },
  ],
  exports: [RegistrarMovimientoUseCase, INVENTORY_STOCK_REPOSITORY],
})
export class InventoryModule {}
