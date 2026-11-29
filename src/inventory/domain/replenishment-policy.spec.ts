import { describe, it, expect } from 'vitest';
import {
  calculateReplenishment,
  ReplenishmentInput,
} from './replenishment-policy.js';

describe('ReplenishmentPolicy (Pure Domain)', () => {
  it('should accurately calculate the official benchmark test case yielding 168 units', () => {
    // Official test case from challenge:
    // 300 units sold in 30 days => Daily Demand = 10
    // leadTime = 7, safetyStock = 20, currentStock = 50, inTransit = 20, lot = 24, coverage = 14
    // ROP = 10 * 7 + 20 = 90
    // Position = 50 + 20 = 70 (<= 90 => triggers)
    // Gross = 10 * (7 + 14) + 20 - 70 = 210 + 20 - 70 = 160
    // Suggested = ceil(160 / 24) * 24 = 7 * 24 = 168 units!
    const input: ReplenishmentInput = {
      unitsSoldIn30Days: 300,
      leadTimeDays: 7,
      safetyStock: 20,
      currentStock: 50,
      inTransitStock: 20,
      purchaseLot: 24,
      coverageDays: 14,
    };

    const result = calculateReplenishment(input);

    expect(result.dailyDemand).toBe(10);
    expect(result.position).toBe(70);
    expect(result.reorderPoint).toBe(90);
    expect(result.shouldReplenish).toBe(true);
    expect(result.grossQuantity).toBe(160);
    expect(result.suggestedQuantity).toBe(168);
    expect(result.explanation).toContain('168');
  });

  it('should default coverage days to 14 if omitted', () => {
    const input: ReplenishmentInput = {
      unitsSoldIn30Days: 300,
      leadTimeDays: 7,
      safetyStock: 20,
      currentStock: 50,
      inTransitStock: 20,
      purchaseLot: 24,
    };

    const result = calculateReplenishment(input);
    expect(result.suggestedQuantity).toBe(168);
  });

  it('should not suggest replenishment when position is greater than reorder point', () => {
    // Demand = 10, leadTime = 7, safety = 20 => ROP = 90
    // Stock = 80, Transit = 20 => Position = 100 (> 90)
    const input: ReplenishmentInput = {
      unitsSoldIn30Days: 300,
      leadTimeDays: 7,
      safetyStock: 20,
      currentStock: 80,
      inTransitStock: 20,
      purchaseLot: 24,
    };

    const result = calculateReplenishment(input);
    expect(result.position).toBe(100);
    expect(result.reorderPoint).toBe(90);
    expect(result.shouldReplenish).toBe(false);
    expect(result.suggestedQuantity).toBe(0);
    expect(result.explanation.toLowerCase()).toContain('no requiere reposición');
  });

  it('should handle zero sales in 30 days and suggest replenishment if stock is below safety stock', () => {
    // Zero sales => Demand = 0, ROP = safetyStock = 20.
    // Stock = 5, Transit = 0 => Position = 5 (<= 20)
    // Gross = 0 * (7 + 14) + 20 - 5 = 15
    // Lot = 10 => ceil(15 / 10) * 10 = 20
    const input: ReplenishmentInput = {
      unitsSoldIn30Days: 0,
      leadTimeDays: 7,
      safetyStock: 20,
      currentStock: 5,
      inTransitStock: 0,
      purchaseLot: 10,
    };

    const result = calculateReplenishment(input);
    expect(result.dailyDemand).toBe(0);
    expect(result.reorderPoint).toBe(20);
    expect(result.position).toBe(5);
    expect(result.shouldReplenish).toBe(true);
    expect(result.grossQuantity).toBe(15);
    expect(result.suggestedQuantity).toBe(20);
  });

  it('should throw an error if purchase lot is less than or equal to zero', () => {
    const input: ReplenishmentInput = {
      unitsSoldIn30Days: 300,
      leadTimeDays: 7,
      safetyStock: 20,
      currentStock: 50,
      inTransitStock: 20,
      purchaseLot: 0,
    };

    expect(() => calculateReplenishment(input)).toThrow(
      'El lote de compra debe ser un número entero mayor a 0',
    );
  });
});
