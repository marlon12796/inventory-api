export class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DomainError';
  }
}

export class InsufficientStockError extends DomainError {
  constructor(message = 'Stock insuficiente para realizar la venta') {
    super(message);
    this.name = 'InsufficientStockError';
  }
}

export class WarehouseNotFoundError extends DomainError {
  constructor(id: string) {
    super(`Almacén con identificador '${id}' no encontrado`);
    this.name = 'WarehouseNotFoundError';
  }
}

export class ProductNotFoundError extends DomainError {
  constructor(id: string) {
    super(`Producto con identificador '${id}' no encontrado en el almacén`);
    this.name = 'ProductNotFoundError';
  }
}
