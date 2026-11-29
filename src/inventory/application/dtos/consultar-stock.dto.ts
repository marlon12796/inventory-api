import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class ConsultarStockQueryDto {
  @ApiPropertyOptional({
    description: 'Filtrar por identificador de almacén',
    example: 'alm-central',
  })
  @IsString()
  @IsOptional()
  almacenId?: string;

  @ApiPropertyOptional({
    description: 'Filtrar por identificador de producto',
    example: 'prod-001',
  })
  @IsString()
  @IsOptional()
  productoId?: string;
}

export class StockItemResponseDto {
  @ApiProperty({ example: 'alm-central' })
  almacenId!: string;

  @ApiProperty({ example: 'prod-001' })
  productoId!: string;

  @ApiProperty({ example: 50 })
  stockActual!: number;

  @ApiProperty({ example: 20 })
  stockTransito!: number;

  @ApiProperty({ example: 70, description: 'stockActual + stockTransito' })
  posicion!: number;
}
