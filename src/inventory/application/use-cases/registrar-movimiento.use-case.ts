import { Inject, Injectable } from '@nestjs/common';
import { createHash } from 'crypto';
import { TipoMovimiento } from '@prisma/client';
import {
  IDEMPOTENCY_MANAGER,
  type IdempotencyManager,
} from '../../../common/application/idempotency.manager.js';
import { IdempotencyOperation } from '../../../common/domain/idempotency.domain.js';
import {
  INVENTORY_STOCK_REPOSITORY,
  type InventoryStockRepository,
} from '../../domain/inventory-stock.repository.js';
import {
  MovimientoResponseDto,
  RegistrarMovimientoDto,
} from '../dtos/registrar-movimiento.dto.js';

@Injectable()
export class RegistrarMovimientoUseCase {
  constructor(
    @Inject(INVENTORY_STOCK_REPOSITORY)
    private readonly stockRepository: InventoryStockRepository,
    @Inject(IDEMPOTENCY_MANAGER)
    private readonly idempotencyManager: IdempotencyManager,
  ) {}

  async execute(
    empresaId: string,
    dto: RegistrarMovimientoDto,
    headerIdempotencyKey?: string,
  ): Promise<MovimientoResponseDto> {
    const key = (headerIdempotencyKey || dto.idempotencyKey)?.trim();

    // Calcular hash criptográfico determinista del payload
    const payloadHash = createHash('sha256')
      .update(
        JSON.stringify({
          almacenId: dto.almacenId,
          productoId: dto.productoId,
          tipo: dto.tipo,
          cantidad: dto.cantidad,
        }),
      )
      .digest('hex');

    // Orquestación limpia de la operación a través del repositorio y agregado
    const executeOperation = async (): Promise<MovimientoResponseDto> => {
      const result = await this.stockRepository.executeMovementInTransaction({
        empresaId,
        almacenId: dto.almacenId,
        productoId: dto.productoId,
        operation: (stock) => {
          if (dto.tipo === TipoMovimiento.VENTA) {
            stock.registrarVenta(dto.cantidad);
          } else {
            stock.registrarIngreso(dto.cantidad);
          }
          return { tipo: dto.tipo, cantidad: dto.cantidad };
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
        empresaId,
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
