import { InsufficientStockError } from '../inventory.errors.js';
import {
  ReplenishmentPolicy,
  ReplenishmentResult,
} from '../replenishment-policy.js';

export interface InventoryStockProps {
  id: string;
  empresaId: string;
  almacenId: string;
  productoId: string;
  stockActual: number;
  stockTransito: number;
  plazoEntregaDias: number;
  stockSeguridad: number;
  loteCompra: number;
  diasCobertura?: number;
}

/**
 * Aggregate Root: InventoryStock
 * Límite de consistencia transaccional del inventario por producto y almacén.
 * Protege el invariante de stock nunca negativo y encapsula la evaluación logística.
 */
export class InventoryStock {
  private constructor(private readonly props: InventoryStockProps) {
    this.validarInvariantes();
  }

  /**
   * Reconstituye la entidad desde la base de datos
   */
  static reconstitute(props: InventoryStockProps): InventoryStock {
    return new InventoryStock(props);
  }

  /**
   * Fábrica para crear una nueva entidad
   */
  static create(props: InventoryStockProps): InventoryStock {
    return new InventoryStock(props);
  }

  private validarInvariantes(): void {
    if (this.props.stockActual < 0) {
      throw new InsufficientStockError('El stock actual no puede ser menor a 0');
    }
    if (this.props.stockTransito < 0) {
      throw new Error('El stock en tránsito no puede ser negativo');
    }
    if (this.props.loteCompra <= 0 || !Number.isInteger(this.props.loteCompra)) {
      throw new Error('El lote de compra debe ser un número entero mayor a 0');
    }
  }

  /**
   * Registra una entrada física de inventario
   */
  registrarIngreso(cantidad: number): void {
    if (cantidad <= 0 || !Number.isInteger(cantidad)) {
      throw new Error('La cantidad a ingresar debe ser un número entero mayor a 0');
    }
    this.props.stockActual += cantidad;
  }

  /**
   * Registra una salida por venta, protegiendo el invariante de stock no negativo
   */
  registrarVenta(cantidad: number): void {
    if (cantidad <= 0 || !Number.isInteger(cantidad)) {
      throw new Error('La cantidad a vender debe ser un número entero mayor a 0');
    }

    if (this.props.stockActual - cantidad < 0) {
      throw new InsufficientStockError(
        `Stock insuficiente para realizar la venta. Stock actual: ${this.props.stockActual}, Cantidad solicitada: ${cantidad}`,
      );
    }

    this.props.stockActual -= cantidad;
  }

  /**
   * Evalúa la reposición delegando en la política pura de cálculo logístico
   */
  evaluarReposicion(unidadesVendidas30Dias: number): ReplenishmentResult {
    return ReplenishmentPolicy.calculate({
      unitsSoldIn30Days: unidadesVendidas30Dias,
      leadTimeDays: this.props.plazoEntregaDias,
      safetyStock: this.props.stockSeguridad,
      currentStock: this.props.stockActual,
      inTransitStock: this.props.stockTransito,
      purchaseLot: this.props.loteCompra,
      coverageDays: this.props.diasCobertura ?? 14,
    });
  }

  // Getters para acceso inmutable a propiedades
  get id(): string {
    return this.props.id;
  }

  get empresaId(): string {
    return this.props.empresaId;
  }

  get almacenId(): string {
    return this.props.almacenId;
  }

  get productoId(): string {
    return this.props.productoId;
  }

  get stockActual(): number {
    return this.props.stockActual;
  }

  get stockTransito(): number {
    return this.props.stockTransito;
  }

  get posicion(): number {
    return this.props.stockActual + this.props.stockTransito;
  }

  get plazoEntregaDias(): number {
    return this.props.plazoEntregaDias;
  }

  get stockSeguridad(): number {
    return this.props.stockSeguridad;
  }

  get loteCompra(): number {
    return this.props.loteCompra;
  }

  get diasCobertura(): number {
    return this.props.diasCobertura ?? 14;
  }
}
