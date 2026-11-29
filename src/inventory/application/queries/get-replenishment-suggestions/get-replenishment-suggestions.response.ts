export interface ReplenishmentSuggestionItem {
  productoId: string;
  demandaDiaria: number;
  unidadesVendidas30Dias: number;
  plazoEntregaDias: number;
  stockSeguridad: number;
  stockActual: number;
  stockTransito: number;
  posicion: number;
  puntoReorden: number;
  evaluaReponer: boolean;
  cantidadBruta: number;
  loteCompra: number;
  cantidadSugerida: number;
  justificacion: string;
}

export interface GetReplenishmentSuggestionsResponse {
  almacenId: string;
  fechaCorte: string;
  diasCobertura: number;
  sugerencias: ReplenishmentSuggestionItem[];
}
