import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { TenantGuard } from '../../../common/infrastructure/tenant.guard.js';
import {
  MovimientoResponseDto,
  RegistrarMovimientoDto,
} from '../../application/dtos/registrar-movimiento.dto.js';
import { RegisterMovementCommand } from '../../application/commands/register-movement/register-movement.command.js';

@ApiTags('Movimientos')
@Controller('movimientos')
@UseGuards(TenantGuard)
@ApiHeader({
  name: 'X-Empresa-Id',
  required: true,
  description: 'Identificador único de la empresa tenant (ej: empresa-alpha, empresa-beta)',
})
export class MovimientosController {
  constructor(private readonly commandBus: CommandBus) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Registrar ingreso o venta de inventario',
    description:
      'Registra un movimiento de inventario con garantía de stock no negativo ante ventas simultáneas (SELECT FOR UPDATE) e idempotencia por clave.',
  })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: false,
    description: 'Clave única para garantizar idempotencia de la petición',
  })
  @ApiCreatedResponse({
    description: 'Movimiento registrado exitosamente',
    type: MovimientoResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Datos inválidos o falta de cabecera obligatoria X-Empresa-Id',
  })
  @ApiNotFoundResponse({
    description: 'El almacén o producto no existe para la empresa solicitante',
  })
  @ApiUnprocessableEntityResponse({
    description: 'Stock insuficiente para venta o conflicto de idempotencia',
  })
  @ApiConflictResponse({
    description: 'Operación con la misma clave de idempotencia actualmente en proceso',
  })
  async registrar(
    @Headers('x-empresa-id') empresaId: string,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Body() dto: RegistrarMovimientoDto,
  ): Promise<MovimientoResponseDto> {
    return this.commandBus.execute(
      new RegisterMovementCommand(
        empresaId,
        dto.almacenId,
        dto.productoId,
        dto.tipo,
        dto.cantidad,
        idempotencyKey || dto.idempotencyKey,
      ),
    );
  }
}
