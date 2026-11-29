export interface ReplenishmentInput {
  unitsSoldIn30Days: number;
  leadTimeDays: number;
  safetyStock: number;
  currentStock: number;
  inTransitStock: number;
  purchaseLot: number;
  coverageDays?: number;
}

export interface ReplenishmentResult {
  dailyDemand: number;
  position: number;
  reorderPoint: number;
  shouldReplenish: boolean;
  grossQuantity: number;
  suggestedQuantity: number;
  explanation: string;
}

/**
 * Servicio de Dominio Puro: ReplenishmentPolicy
 * Encapsula la regla de negocio logística de reposición en una clase de dominio.
 * Totalmente agnóstico del framework, ORM y base de datos.
 */
export class ReplenishmentPolicy {
  /**
   * Ejecuta el cálculo a nivel de instancia
   */
  calculate(input: ReplenishmentInput): ReplenishmentResult {
    return ReplenishmentPolicy.calculate(input);
  }

  /**
   * Ejecuta el cálculo puro de reposición
   */
  static calculate(input: ReplenishmentInput): ReplenishmentResult {
    const {
      unitsSoldIn30Days,
      leadTimeDays,
      safetyStock,
      currentStock,
      inTransitStock,
      purchaseLot,
      coverageDays = 14,
    } = input;

    if (purchaseLot <= 0 || !Number.isInteger(purchaseLot)) {
      throw new Error('El lote de compra debe ser un número entero mayor a 0');
    }

    // 1. Demanda diaria: Unidades vendidas en los 30 días previos / 30
    const dailyDemand = unitsSoldIn30Days / 30;

    // 2. Posición: Stock actual + stock en tránsito
    const position = currentStock + inTransitStock;

    // 3. Punto de reorden (ROP): Demanda diaria * plazo de entrega + stock de seguridad
    const reorderPoint = dailyDemand * leadTimeDays + safetyStock;

    // 4. Condición: Se evalúa reponer si posición <= punto de reorden
    const shouldReplenish = position <= reorderPoint;

    // 5. Cantidad bruta: Demanda diaria * (plazo de entrega + cobertura) + stock de seguridad - posición
    const grossQuantity = dailyDemand * (leadTimeDays + coverageDays) + safetyStock - position;

    // 6. Cantidad sugerida: Cantidad bruta redondeada hacia arriba a un múltiplo del lote (solo si es > 0 y shouldReplenish)
    let suggestedQuantity = 0;
    if (shouldReplenish && grossQuantity > 0) {
      suggestedQuantity = Math.ceil(grossQuantity / purchaseLot) * purchaseLot;
    }

    // Justificación legible
    let explanation: string;
    if (!shouldReplenish) {
      explanation = `Posición de stock (${position}) supera el punto de reorden (${reorderPoint}). No requiere reposición en este momento.`;
    } else if (grossQuantity <= 0) {
      explanation = `Posición de stock (${position}) está en punto de reorden (${reorderPoint}), pero la cantidad bruta calculada es ${grossQuantity} <= 0. No requiere unidades adicionales.`;
    } else {
      explanation = `Posición (${position}) <= Punto de reorden (${reorderPoint}). Se sugiere reponer ${suggestedQuantity} unidades (${suggestedQuantity / purchaseLot} lotes de ${purchaseLot}) para cubrir ${coverageDays} días de cobertura más ${leadTimeDays} días de entrega y stock de seguridad.`;
    }

    return {
      dailyDemand,
      position,
      reorderPoint,
      shouldReplenish,
      grossQuantity,
      suggestedQuantity,
      explanation,
    };
  }
}

/**
 * Helper de función exportada para conveniencia
 */
export const calculateReplenishment = (input: ReplenishmentInput) =>
  ReplenishmentPolicy.calculate(input);
