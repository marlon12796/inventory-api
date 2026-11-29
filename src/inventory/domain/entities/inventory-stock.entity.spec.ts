import { describe, it, expect } from 'vitest';
import { InventoryStock } from './inventory-stock.entity.js';
import { InsufficientStockError } from '../inventory.errors.js';

describe('InventoryStock (Aggregate Root)', () => {
  const defaultProps = {
    id: 'stock-uuid-1',
    empresaId: 'empresa-alpha',
    almacenId: 'alm-central',
    productoId: 'prod-001',
    stockActual: 50,
    stockTransito: 20,
    plazoEntregaDias: 7,
    stockSeguridad: 20,
    loteCompra: 24,
    diasCobertura: 14,
  };

  it('debe registrar un ingreso incrementando el stock actual', () => {
    const stock = InventoryStock.reconstitute({ ...defaultProps, stockActual: 50 });
    stock.registrarIngreso(25);
    expect(stock.stockActual).toBe(75);
    expect(stock.posicion).toBe(95); // 75 + 20
  });

  it('debe registrar una venta decrementando el stock actual cuando hay suficiente disponibilidad', () => {
    const stock = InventoryStock.reconstitute({ ...defaultProps, stockActual: 50 });
    stock.registrarVenta(30);
    expect(stock.stockActual).toBe(20);
    expect(stock.posicion).toBe(40); // 20 + 20
  });

  it('debe lanzar InsufficientStockError si la venta supera el stock actual disponible', () => {
    const stock = InventoryStock.reconstitute({ ...defaultProps, stockActual: 10 });
    expect(() => stock.registrarVenta(11)).toThrow(InsufficientStockError);
  });

  it('debe lanzar error si se intenta registrar una cantidad menor o igual a cero', () => {
    const stock = InventoryStock.reconstitute({ ...defaultProps });
    expect(() => stock.registrarIngreso(0)).toThrow('mayor a 0');
    expect(() => stock.registrarVenta(-5)).toThrow('mayor a 0');
  });

  it('debe evaluar la reposición calculando el benchmark oficial de 168 unidades', () => {
    // 300 unidades vendidas en 30 días, stock 50, tránsito 20, plazo 7, seguridad 20, lote 24
    const stock = InventoryStock.reconstitute({ ...defaultProps, stockActual: 50, stockTransito: 20 });
    const evaluacion = stock.evaluarReposicion(300);

    expect(evaluacion.dailyDemand).toBe(10);
    expect(evaluacion.position).toBe(70);
    expect(evaluacion.reorderPoint).toBe(90);
    expect(evaluacion.shouldReplenish).toBe(true);
    expect(evaluacion.grossQuantity).toBe(160);
    expect(evaluacion.suggestedQuantity).toBe(168);
  });
});
