import { Controller, Get, Headers, Query, UseGuards } from '@nestjs/common';
import { QueryBus } from '@nestjs/cqrs';
import {
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { TenantGuard } from '../../../common/infrastructure/tenant.guard.js';
import {
  ConsultarStockQueryDto,
  StockItemResponseDto,
} from '../../application/dtos/consultar-stock.dto.js';
import { GetStockQuery } from '../../application/queries/get-stock/get-stock.query.js';

@ApiTags('Stock')
@Controller('stock')
@UseGuards(TenantGuard)
@ApiHeader({
  name: 'X-Empresa-Id',
  required: true,
  description: 'Identificador único de la empresa tenant',
})
export class StockController {
  constructor(private readonly queryBus: QueryBus) {}

  @Get()
  @ApiOperation({
    summary: 'Consultar stock actual y en tránsito',
    description:
      'Retorna el stock actual y en tránsito de todos los productos de la empresa, con filtros opcionales por almacén y/o producto.',
  })
  @ApiOkResponse({
    description: 'Lista de stocks con posición calculada',
    type: [StockItemResponseDto],
  })
  async consultar(
    @Headers('x-empresa-id') empresaId: string,
    @Query() query: ConsultarStockQueryDto,
  ): Promise<StockItemResponseDto[]> {
    return this.queryBus.execute(
      new GetStockQuery(empresaId, query.almacenId, query.productoId),
    );
  }
}
