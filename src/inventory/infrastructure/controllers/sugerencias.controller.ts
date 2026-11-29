import { Controller, Get, Headers, Query, UseGuards } from '@nestjs/common';
import { QueryBus } from '@nestjs/cqrs';
import {
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { TenantGuard } from '../../../common/infrastructure/tenant.guard.js';
import {
  SugerirReposicionQueryDto,
  SugerenciasResponseDto,
} from '../../application/dtos/sugerencias-reposicion.dto.js';
import { GetReplenishmentSuggestionsQuery } from '../../application/queries/get-replenishment-suggestions/get-replenishment-suggestions.query.js';

@ApiTags('Sugerencias')
@Controller('sugerencias-reposicion')
@UseGuards(TenantGuard)
@ApiHeader({
  name: 'X-Empresa-Id',
  required: true,
  description: 'Identificador único de la empresa tenant',
})
export class SugerenciasController {
  constructor(private readonly queryBus: QueryBus) {}

  @Get()
  @ApiOperation({
    summary: 'Sugerir reposición de inventario por almacén',
    description:
      'Calcula la demanda diaria a 30 días, posición, ROP y cantidad sugerida de compra en lotes con su justificación.',
  })
  @ApiOkResponse({
    description: 'Sugerencias calculadas exitosamente',
    type: SugerenciasResponseDto,
  })
  @ApiNotFoundResponse({
    description: 'El almacén no existe para la empresa solicitante',
  })
  async sugerir(
    @Headers('x-empresa-id') empresaId: string,
    @Query() query: SugerirReposicionQueryDto,
  ): Promise<SugerenciasResponseDto> {
    const cutoffDate = query.fechaCorte ? new Date(query.fechaCorte) : undefined;
    return this.queryBus.execute(
      new GetReplenishmentSuggestionsQuery(empresaId, query.almacenId, cutoffDate),
    );
  }
}
