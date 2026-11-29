import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject, Injectable } from '@nestjs/common';
import { createHash } from 'crypto';
import { TipoMovimiento } from '@prisma/client';
import {
  IDEMPOTENCY_MANAGER,
  type IdempotencyManager,
} from '../../../../common/application/idempotency.manager.js';
import { IdempotencyOperation } from '../../../../common/domain/idempotency.domain.js';
import {
  INVENTORY_STOCK_REPOSITORY,
  type InventoryStockRepository,
} from '../../../domain/inventory-stock.repository.js';
import { RegisterMovementCommand } from './register-movement.command.js';
import { RegisterMovementResponse } from './register-movement.response.js';

@Injectable()
@CommandHandler(RegisterMovementCommand)
export class RegisterMovementHandler
  implements ICommandHandler<RegisterMovementCommand, RegisterMovementResponse>
{
  constructor(
    @Inject(INVENTORY_STOCK_REPOSITORY)
    private readonly stockRepository: InventoryStockRepository,
    @Inject(IDEMPOTENCY_MANAGER)
    private readonly idempotencyManager: IdempotencyManager,
  ) {}

  async execute(command: RegisterMovementCommand): Promise<RegisterMovementResponse> {
    const key = command.idempotencyKey?.trim();

    // Hash determinista del payload para detectar alteraciones
    const payloadHash = createHash('sha256')
      .update(
        JSON.stringify({
          almacenId: command.almacenId,
          productoId: command.productoId,
          tipo: command.tipo,
          cantidad: command.cantidad,
        }),
      )
      .digest('hex');

    const executeOperation = async (): Promise<RegisterMovementResponse> => {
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
    };

    if (key) {
      return this.idempotencyManager.execute(
        command.empresaId,
        IdempotencyOperation.INVENTORY_MOVEMENT,
        key,
        {
          lockTtlSeconds: 30,
          resultTtlSeconds: 86400,
          requestHash: payloadHash,
        },
        executeOperation,
      );
    }

    return executeOperation();
  }
}
