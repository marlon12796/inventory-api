import { Injectable } from '@nestjs/common';
import { createHash } from 'crypto';
import { IdempotencyStatus, TipoMovimiento } from '@prisma/client';
import { PrismaService } from '../../../common/infrastructure/prisma.service.js';
import {
  IdempotencyConflictError,
  IdempotencyOperationInProgressError,
} from '../../../common/domain/idempotency.errors.js';
import {
  ProductNotFoundError,
  WarehouseNotFoundError,
} from '../../domain/inventory.errors.js';
import { InventoryStock } from '../../domain/entities/inventory-stock.entity.js';
import {
  MovimientoResponseDto,
  RegistrarMovimientoDto,
} from '../dtos/registrar-movimiento.dto.js';

@Injectable()
export class RegistrarMovimientoUseCase {
  constructor(private readonly prisma: PrismaService) {}

  async execute(
    empresaId: string,
    dto: RegistrarMovimientoDto,
    headerIdempotencyKey?: string,
  ): Promise<MovimientoResponseDto> {
    const key = (headerIdempotencyKey || dto.idempotencyKey)?.trim();

    // 1. Calcular hash determinista del payload para detectar alteraciones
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

    // 2. Control de Idempotencia si se proveyó clave
    let idempotencyRecordId: string | null = null;
    if (key) {
      const existing = await this.prisma.idempotencyRecord.findUnique({
        where: {
          empresaId_key: {
            empresaId,
            key,
          },
        },
      });

      if (existing) {
        if (existing.status === IdempotencyStatus.COMPLETED) {
          if (existing.requestHash !== payloadHash) {
            throw new IdempotencyConflictError();
          }
          return existing.responseBody as unknown as MovimientoResponseDto;
        }

        if (existing.status === IdempotencyStatus.PROCESSING) {
          throw new IdempotencyOperationInProgressError();
        }
      }

      // Reservar la clave en estado PROCESSING
      try {
        const created = await this.prisma.idempotencyRecord.create({
          data: {
            empresaId,
            key,
            operation: 'POST_MOVIMIENTO',
            requestHash: payloadHash,
            status: IdempotencyStatus.PROCESSING,
          },
        });
        idempotencyRecordId = created.id;
      } catch (err: any) {
        if (err.code === 'P2002') {
          throw new IdempotencyOperationInProgressError();
        }
        throw err;
      }
    }

    try {
      // 3. Transacción transaccional con Bloqueo Pesimista (SELECT FOR UPDATE)
      const resultado = await this.prisma.$transaction(async (tx) => {
        // Validar primero si el almacén pertenece a la empresa
        const warehouse = await tx.warehouse.findUnique({
          where: {
            empresaId_id: {
              empresaId,
              id: dto.almacenId,
            },
          },
        });

        if (!warehouse) {
          throw new WarehouseNotFoundError(dto.almacenId);
        }

        // Validar si el producto pertenece a la empresa
        const product = await tx.product.findUnique({
          where: {
            empresaId_id: {
              empresaId,
              id: dto.productoId,
            },
          },
        });

        if (!product) {
          throw new ProductNotFoundError(dto.productoId);
        }

        // Bloquear pesimistamente la fila de stock del producto en el almacén
        const lockedStocks = await tx.$queryRaw<
          Array<{
            id: string;
            stockActual: number;
            stockTransito: number;
            plazoEntregaDias: number;
            stockSeguridad: number;
            loteCompra: number;
            diasCobertura: number;
          }>
        >`
          SELECT id, "stockActual", "stockTransito", "plazoEntregaDias", "stockSeguridad", "loteCompra", "diasCobertura"
          FROM product_warehouse_stocks
          WHERE "empresaId" = ${empresaId}
            AND "almacenId" = ${dto.almacenId}
            AND "productoId" = ${dto.productoId}
          FOR UPDATE;
        `;

        if (!lockedStocks || lockedStocks.length === 0) {
          throw new ProductNotFoundError(dto.productoId);
        }

        const row = lockedStocks[0];

        // Reconstituir el Aggregate Root de Dominio (Rich Domain Model)
        const stockEntity = InventoryStock.reconstitute({
          id: row.id,
          empresaId,
          almacenId: dto.almacenId,
          productoId: dto.productoId,
          stockActual: row.stockActual,
          stockTransito: row.stockTransito,
          plazoEntregaDias: row.plazoEntregaDias,
          stockSeguridad: row.stockSeguridad,
          loteCompra: row.loteCompra,
          diasCobertura: row.diasCobertura,
        });

        // Aplicar la lógica y validar los invariantes dentro del agregado
        if (dto.tipo === TipoMovimiento.VENTA) {
          stockEntity.registrarVenta(dto.cantidad);
        } else {
          stockEntity.registrarIngreso(dto.cantidad);
        }

        // Persistir el nuevo estado protegido
        await tx.productWarehouseStock.update({
          where: { id: stockEntity.id },
          data: { stockActual: stockEntity.stockActual },
        });

        // Registrar el movimiento inmutable
        const movement = await tx.movement.create({
          data: {
            empresaId,
            almacenId: dto.almacenId,
            productoId: dto.productoId,
            tipo: dto.tipo,
            cantidad: dto.cantidad,
            stockResultante: stockEntity.stockActual,
          },
        });

        const responseDto: MovimientoResponseDto = {
          id: movement.id,
          almacenId: movement.almacenId,
          productoId: movement.productoId,
          tipo: movement.tipo,
          cantidad: movement.cantidad,
          stockResultante: movement.stockResultante,
          createdAt: movement.createdAt.toISOString(),
        };

        return responseDto;
      });

      // 4. Si se usó clave de idempotencia, marcar como COMPLETED con la respuesta
      if (idempotencyRecordId) {
        await this.prisma.idempotencyRecord.update({
          where: { id: idempotencyRecordId },
          data: {
            status: IdempotencyStatus.COMPLETED,
            statusCode: 201,
            responseBody: resultado as any,
          },
        });
      }

      return resultado;
    } catch (error) {
      if (idempotencyRecordId) {
        await this.prisma.idempotencyRecord
          .delete({
            where: { id: idempotencyRecordId },
          })
          .catch(() => {});
      }
      throw error;
    }
  }
}
