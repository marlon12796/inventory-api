import { describe, it, expect } from 'vitest';
import { ReplenishmentPolicy, ReplenishmentInput } from './replenishment-policy.js';

describe('ReplenishmentPolicy (Pure Domain Class)', () => {
  const policy = new ReplenishmentPolicy();

  it('debe calcular con precisión el caso oficial benchmark dando 168 unidades', () => {
    // Caso oficial de la prueba:
    // 300 unidades vendidas en 30 días => Demanda = 10
    // plazo = 7, seguridad = 20, stock = 50, tránsito = 20, lote = 24, cobertura = 14
    // ROP = 10 * 7 + 20 = 90
    // Posición = 50 + 20 = 70 (<= 90 => Requiere reposición)
    // Cantidad Bruta = 10 * (7 + 14) + 20 - 70 = 210 + 20 - 70 = 160
    // Cantidad Sugerida = ceil(160 / 24) * 24 = 7 * 24 = 168 unidades!
    const input: ReplenishmentInput = {
      unitsSoldIn30Days: 300,
      leadTimeDays: 7,
      safetyStock: 20,
      currentStock: 50,
      inTransitStock: 20,
      purchaseLot: 24,
      coverageDays: 14,
    };

    const result = policy.calculate(input);

    expect(result.dailyDemand).toBe(10);
    expect(result.position).toBe(70);
    expect(result.reorderPoint).toBe(90);
    expect(result.shouldReplenish).toBe(true);
    expect(result.grossQuantity).toBe(160);
    expect(result.suggestedQuantity).toBe(168);
    expect(result.explanation).toContain('168');
  });

  it('debe usar 14 días de cobertura por defecto si no se especifica', () => {
    const input: ReplenishmentInput = {
      unitsSoldIn30Days: 300,
      leadTimeDays: 7,
      safetyStock: 20,
      currentStock: 50,
      inTransitStock: 20,
      purchaseLot: 24,
    };

    const result = ReplenishmentPolicy.calculate(input);
    expect(result.suggestedQuantity).toBe(168);
  });

  it('no debe sugerir reposición cuando la posición es mayor al punto de reorden', () => {
    const input: ReplenishmentInput = {
      unitsSoldIn30Days: 300,
      leadTimeDays: 7,
      safetyStock: 20,
      currentStock: 80,
      inTransitStock: 20,
      purchaseLot: 24,
    };

    const result = policy.calculate(input);
    expect(result.position).toBe(100);
    expect(result.reorderPoint).toBe(90);
    expect(result.shouldReplenish).toBe(false);
    expect(result.suggestedQuantity).toBe(0);
    expect(result.explanation.toLowerCase()).toContain('no requiere reposición');
  });

  it('debe manejar cero ventas y sugerir reposición si el stock está por debajo del stock de seguridad', () => {
    const input: ReplenishmentInput = {
      unitsSoldIn30Days: 0,
      leadTimeDays: 7,
      safetyStock: 20,
      currentStock: 5,
      inTransitStock: 0,
      purchaseLot: 10,
    };

    const result = policy.calculate(input);
    expect(result.dailyDemand).toBe(0);
    expect(result.reorderPoint).toBe(20);
    expect(result.position).toBe(5);
    expect(result.shouldReplenish).toBe(true);
    expect(result.grossQuantity).toBe(15);
    expect(result.suggestedQuantity).toBe(20);
  });

  it('debe lanzar error de validación si el lote de compra es menor o igual a cero', () => {
    const input: ReplenishmentInput = {
      unitsSoldIn30Days: 300,
      leadTimeDays: 7,
      safetyStock: 20,
      currentStock: 50,
      inTransitStock: 20,
      purchaseLot: 0,
    };

    expect(() => policy.calculate(input)).toThrow('El lote de compra debe ser un número entero mayor a 0');
  });
});
