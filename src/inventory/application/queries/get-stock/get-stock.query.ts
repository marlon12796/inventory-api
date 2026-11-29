export class GetStockQuery {
  constructor(
    public readonly empresaId: string,
    public readonly almacenId?: string,
    public readonly productoId?: string,
  ) {}
}
