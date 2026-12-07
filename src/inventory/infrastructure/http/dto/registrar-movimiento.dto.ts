import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsNotEmpty, IsOptional, IsPositive, IsString } from 'class-validator';
import { TipoMovimiento } from '#generated/prisma/client.js';

export class RegistrarMovimientoDto {
  @ApiProperty({
    description: 'Identificador del almacén de la empresa',
    example: 'alm-central',
  })
  @IsString()
  @IsNotEmpty({ message: 'El campo almacenId es obligatorio' })
  almacenId!: string;

  @ApiProperty({
    description: 'Identificador del producto a mover',
    example: 'prod-001',
  })
  @IsString()
  @IsNotEmpty({ message: 'El campo productoId es obligatorio' })
  productoId!: string;

  @ApiProperty({
    description: 'Tipo de movimiento físico en almacén',
    enum: TipoMovimiento,
    example: TipoMovimiento.VENTA,
  })
  @IsEnum(TipoMovimiento, {
    message: 'El tipo de movimiento debe ser INGRESO o VENTA',
  })
  tipo!: TipoMovimiento;

  @ApiProperty({
    description: 'Cantidad de unidades enteras a mover (mayor a 0)',
    example: 10,
  })
  @IsInt({ message: 'La cantidad debe ser un número entero' })
  @IsPositive({ message: 'La cantidad debe ser un número positivo mayor a 0' })
  cantidad!: number;

  @ApiPropertyOptional({
    description: 'Clave de idempotencia única (opcional si se envía en la cabecera Idempotency-Key)',
    example: 'req-mov-uuid-12345',
  })
  @IsString()
  @IsOptional()
  idempotencyKey?: string;
}

export class MovimientoResponseDto {
  @ApiProperty({ example: 'mov-uuid-883' })
  id!: string;

  @ApiProperty({ example: 'alm-central' })
  almacenId!: string;

  @ApiProperty({ example: 'prod-001' })
  productoId!: string;

  @ApiProperty({ enum: TipoMovimiento, example: TipoMovimiento.VENTA })
  tipo!: TipoMovimiento;

  @ApiProperty({ example: 10 })
  cantidad!: number;

  @ApiProperty({ example: 40 })
  stockResultante!: number;

  @ApiProperty({ example: '2026-11-28T22:00:00.000Z' })
  createdAt!: string;
}
