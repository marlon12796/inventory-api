import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { MovimientosController } from './infrastructure/controllers/movimientos.controller.js';
import { StockController } from './infrastructure/controllers/stock.controller.js';
import { SugerenciasController } from './infrastructure/controllers/sugerencias.controller.js';
import { RegisterMovementHandler } from './application/commands/register-movement/register-movement.handler.js';
import { GetStockHandler } from './application/queries/get-stock/get-stock.handler.js';
import { GetReplenishmentSuggestionsHandler } from './application/queries/get-replenishment-suggestions/get-replenishment-suggestions.handler.js';
import { INVENTORY_STOCK_REPOSITORY } from './domain/inventory-stock.repository.js';
import { PrismaInventoryStockRepository } from './infrastructure/persistence/prisma-inventory-stock.repository.js';

const CommandHandlers = [RegisterMovementHandler];
const QueryHandlers = [GetStockHandler, GetReplenishmentSuggestionsHandler];

@Module({
  imports: [CqrsModule],
  controllers: [
    MovimientosController,
    StockController,
    SugerenciasController,
  ],
  providers: [
    ...CommandHandlers,
    ...QueryHandlers,
    {
      provide: INVENTORY_STOCK_REPOSITORY,
      useClass: PrismaInventoryStockRepository,
    },
  ],
  exports: [INVENTORY_STOCK_REPOSITORY],
})
export class InventoryModule {}
