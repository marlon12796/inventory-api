export class GetReplenishmentSuggestionsQuery {
  constructor(
    public readonly empresaId: string,
    public readonly almacenId: string,
    public readonly fechaCorte?: Date,
  ) {}
}
