import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject, Injectable } from '@nestjs/common';
import { IdempotencyService } from '../../../../common/application/idempotency.service.js';
import { IdempotencyOperation } from '../../../../common/domain/idempotency.domain.js';
import {
  INVENTORY_STOCK_REPOSITORY,
  type InventoryStockRepository,
} from '../../../domain/inventory-stock.repository.js';
import { RegisterMovementCommand } from './register-movement.command.js';
import { RegisterMovementResponse } from './register-movement.response.js';
import { TipoMovimiento } from '../../../../generated/prisma/enums.js';

@Injectable()
@CommandHandler(RegisterMovementCommand)
export class RegisterMovementHandler implements ICommandHandler<
  RegisterMovementCommand,
  RegisterMovementResponse
> {
  constructor(
    @Inject(INVENTORY_STOCK_REPOSITORY)
    private readonly stockRepository: InventoryStockRepository,
    private readonly idempotencyService: IdempotencyService,
  ) {}

  async execute(
    command: RegisterMovementCommand,
  ): Promise<RegisterMovementResponse> {
    const payload = {
      almacenId: command.almacenId,
      productoId: command.productoId,
      tipo: command.tipo,
      cantidad: command.cantidad,
    };

    return this.idempotencyService.execute<RegisterMovementResponse>(
      command.empresaId,
      IdempotencyOperation.INVENTORY_MOVEMENT,
      command.idempotencyKey,
      payload,
      async () => {
        const result = await this.stockRepository.executeMovementInTransaction({
          empresaId: command.empresaId,
          almacenId: command.almacenId,
          productoId: command.productoId,
          operation: (stock) => {
            if (command.tipo === TipoMovimiento.VENTA) {
              stock.registrarVenta(command.cantidad);
            } else {
              stock.registrarIngreso(command.cantidad);
            }
            return { tipo: command.tipo, cantidad: command.cantidad };
          },
        });

        return {
          id: result.movementId,
          almacenId: result.stock.almacenId,
          productoId: result.stock.productoId,
          tipo: result.tipo,
          cantidad: result.cantidad,
          stockResultante: result.stockResultante,
          createdAt: result.createdAt.toISOString(),
        };
      },
    );
  }
}
