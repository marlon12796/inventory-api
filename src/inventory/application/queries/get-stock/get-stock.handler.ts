import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject, Injectable } from '@nestjs/common';
import {
  INVENTORY_STOCK_REPOSITORY,
  type InventoryStockRepository,
} from '../../../domain/inventory-stock.repository.js';
import { GetStockQuery } from './get-stock.query.js';
import { GetStockResponseItem } from './get-stock.response.js';

@Injectable()
@QueryHandler(GetStockQuery)
export class GetStockHandler implements IQueryHandler<GetStockQuery, GetStockResponseItem[]> {
  constructor(
    @Inject(INVENTORY_STOCK_REPOSITORY)
    private readonly stockRepository: InventoryStockRepository,
  ) {}

  async execute(query: GetStockQuery): Promise<GetStockResponseItem[]> {
    const stocks = await this.stockRepository.findStocks(
      query.empresaId,
      query.almacenId,
      query.productoId,
    );

    return stocks.map((stock) => ({
      almacenId: stock.almacenId,
      productoId: stock.productoId,
      stockActual: stock.stockActual,
      stockTransito: stock.stockTransito,
      posicion: stock.posicion,
    }));
  }
}
