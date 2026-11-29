import { Module } from '@nestjs/common';
import { MovimientosController } from './infrastructure/controllers/movimientos.controller.js';
import { RegistrarMovimientoUseCase } from './application/use-cases/registrar-movimiento.use-case.js';

@Module({
  controllers: [MovimientosController],
  providers: [RegistrarMovimientoUseCase],
  exports: [RegistrarMovimientoUseCase],
})
export class InventoryModule {}
