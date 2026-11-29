import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
} from 'class-validator';

export class SugerirReposicionQueryDto {
  @ApiProperty({
    description: 'Identificador del almacén de la empresa a evaluar',
    example: 'alm-central',
  })
  @IsString()
  @IsNotEmpty({ message: 'El campo almacenId es obligatorio' })
  almacenId!: string;

  @ApiPropertyOptional({
    description:
      'Fecha de corte ISO-8601 para calcular la demanda de los últimos 30 días (por defecto: fecha actual)',
    example: '2026-11-28T23:59:59.000Z',
  })
  @IsDateString(
    {},
    { message: 'fechaCorte debe ser una cadena ISO-8601 válida' },
  )
  @IsOptional()
  fechaCorte?: string;
}

export class SugerenciaProductoDto {
  @ApiProperty({ example: 'prod-001' })
  productoId!: string;

  @ApiProperty({ example: 10 })
  demandaDiaria!: number;

  @ApiProperty({ example: 300 })
  unidadesVendidas30Dias!: number;

  @ApiProperty({ example: 7 })
  plazoEntregaDias!: number;

  @ApiProperty({ example: 20 })
  stockSeguridad!: number;

  @ApiProperty({ example: 50 })
  stockActual!: number;

  @ApiProperty({ example: 20 })
  stockTransito!: number;

  @ApiProperty({ example: 70 })
  posicion!: number;

  @ApiProperty({ example: 90 })
  puntoReorden!: number;

  @ApiProperty({ example: true })
  evaluaReponer!: boolean;

  @ApiProperty({ example: 160 })
  cantidadBruta!: number;

  @ApiProperty({ example: 24 })
  loteCompra!: number;

  @ApiProperty({ example: 168 })
  cantidadSugerida!: number;

  @ApiProperty({
    example:
      'Posición (70) <= Punto de reorden (90). Se sugiere reponer 168 unidades (7 lotes de 24) para cubrir 14 días de cobertura más 7 días de entrega y stock de seguridad.',
  })
  justificacion!: string;
}

export class SugerenciasResponseDto {
  @ApiProperty({ example: 'alm-central' })
  almacenId!: string;

  @ApiProperty({ example: '2026-11-28T22:30:00.000Z' })
  fechaCorte!: string;

  @ApiProperty({ example: 14 })
  diasCobertura!: number;

  @ApiProperty({ type: [SugerenciaProductoDto] })
  sugerencias!: SugerenciaProductoDto[];
}
