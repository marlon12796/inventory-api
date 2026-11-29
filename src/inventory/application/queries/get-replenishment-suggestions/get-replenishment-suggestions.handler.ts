import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject, Injectable } from '@nestjs/common';
import {
  INVENTORY_STOCK_REPOSITORY,
  type InventoryStockRepository,
} from '../../../domain/inventory-stock.repository.js';
import { WarehouseNotFoundError } from '../../../domain/inventory.errors.js';
import { GetReplenishmentSuggestionsQuery } from './get-replenishment-suggestions.query.js';
import {
  GetReplenishmentSuggestionsResponse,
  ReplenishmentSuggestionItem,
} from './get-replenishment-suggestions.response.js';

@Injectable()
@QueryHandler(GetReplenishmentSuggestionsQuery)
export class GetReplenishmentSuggestionsHandler implements IQueryHandler<
  GetReplenishmentSuggestionsQuery,
  GetReplenishmentSuggestionsResponse
> {
  constructor(
    @Inject(INVENTORY_STOCK_REPOSITORY)
    private readonly stockRepository: InventoryStockRepository,
  ) {}

  async execute(
    query: GetReplenishmentSuggestionsQuery,
  ): Promise<GetReplenishmentSuggestionsResponse> {
    const warehouseExists = await this.stockRepository.existsWarehouse(
      query.empresaId,
      query.almacenId,
    );

    if (!warehouseExists) throw new WarehouseNotFoundError(query.almacenId);

    const cutoff = query.fechaCorte ?? new Date();
    const stocks = await this.stockRepository.findStocks(
      query.empresaId,
      query.almacenId,
    );

    const sugerencias: ReplenishmentSuggestionItem[] = await Promise.all(
      stocks.map(async (stock) => {
        const unitsSold30Days = await this.stockRepository.getUnitsSoldIn30Days(
          query.empresaId,
          query.almacenId,
          stock.productoId,
          cutoff,
        );

        // El Aggregate Root ejecuta la regla de negocio pura
        const calculo = stock.evaluarReposicion(unitsSold30Days);

        return {
          productoId: stock.productoId,
          demandaDiaria: calculo.dailyDemand,
          unidadesVendidas30Dias: unitsSold30Days,
          plazoEntregaDias: stock.plazoEntregaDias,
          stockSeguridad: stock.stockSeguridad,
          stockActual: stock.stockActual,
          stockTransito: stock.stockTransito,
          posicion: calculo.position,
          puntoReorden: calculo.reorderPoint,
          evaluaReponer: calculo.shouldReplenish,
          cantidadBruta: calculo.grossQuantity,
          loteCompra: stock.loteCompra,
          cantidadSugerida: calculo.suggestedQuantity,
          justificacion: calculo.explanation,
        };
      }),
    );

    return {
      almacenId: query.almacenId,
      fechaCorte: cutoff.toISOString(),
      diasCobertura: stocks[0]?.diasCobertura ?? 14,
      sugerencias,
    };
  }
}
