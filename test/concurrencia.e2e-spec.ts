/**
 * Test de Concurrencia Real con PostgreSQL (SELECT FOR UPDATE)
 *
 * Verifica el invariante crítico del reto técnico:
 * "El stock nunca puede quedar negativo, aunque lleguen ventas simultáneas."
 *
 * Se disparan 10 ventas simultáneas con Promise.all que compiten por un stock finito.
 * Gracias al bloqueo pesimista (SELECT FOR UPDATE) en PostgreSQL:
 * - Se serializan las transacciones.
 * - Exactamente las que alcanzan el stock son aprobadas (201).
 * - Las restantes son rechazadas con error de stock insuficiente (422).
 * - El stock final en la base de datos queda exactamente en 0 (NUNCA negativo).
 */
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { AllExceptionsFilter } from '../src/common/infrastructure/all-exceptions.filter.js';
import { PrismaService } from '../src/common/infrastructure/prisma.service.js';
import { TipoMovimiento } from '../src/generated/prisma/client.js';

describe('Prueba de Concurrencia Real: Ventas Simultáneas (SELECT FOR UPDATE)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const EMPRESA_ID = 'empresa-alpha';
  const ALMACEN_ID = 'alm-central';
  const PRODUCTO_ID = 'prod-concurrencia-test';
  const STOCK_INICIAL = 50;
  const CANTIDAD_VENTA = 10;
  const NUM_PETICIONES = 10; // 10 ventas de 10 = 100 unidades requeridas (solo hay 50)

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();

    prisma = moduleFixture.get(PrismaService);

    // Crear producto dedicado exclusivamente para este test de concurrencia
    await prisma.product.upsert({
      where: { empresaId_id: { empresaId: EMPRESA_ID, id: PRODUCTO_ID } },
      update: {},
      create: {
        id: PRODUCTO_ID,
        empresaId: EMPRESA_ID,
        sku: 'CONC-TEST-001',
        name: 'Producto de Prueba Concurrencia',
      },
    });

    // Crear stock inicial de 50 unidades
    await prisma.productWarehouseStock.upsert({
      where: {
        empresaId_almacenId_productoId: {
          empresaId: EMPRESA_ID,
          almacenId: ALMACEN_ID,
          productoId: PRODUCTO_ID,
        },
      },
      update: { stockActual: STOCK_INICIAL, stockTransito: 0 },
      create: {
        empresaId: EMPRESA_ID,
        almacenId: ALMACEN_ID,
        productoId: PRODUCTO_ID,
        stockActual: STOCK_INICIAL,
        stockTransito: 0,
        plazoEntregaDias: 7,
        stockSeguridad: 10,
        loteCompra: 10,
        diasCobertura: 14,
      },
    });
  });

  afterAll(async () => {
    // Limpieza de datos del test
    await prisma.movement.deleteMany({
      where: { empresaId: EMPRESA_ID, productoId: PRODUCTO_ID },
    });
    await prisma.idempotencyRecord.deleteMany({
      where: { empresaId: EMPRESA_ID, key: { startsWith: 'conc-test-' } },
    });
    await prisma.productWarehouseStock.deleteMany({
      where: { empresaId: EMPRESA_ID, productoId: PRODUCTO_ID },
    });
    await prisma.product.deleteMany({
      where: { empresaId: EMPRESA_ID, id: PRODUCTO_ID },
    });
    await app.close();
  });

  beforeEach(async () => {
    // Reiniciar stock a 50 antes de cada prueba
    await prisma.productWarehouseStock.update({
      where: {
        empresaId_almacenId_productoId: {
          empresaId: EMPRESA_ID,
          almacenId: ALMACEN_ID,
          productoId: PRODUCTO_ID,
        },
      },
      data: { stockActual: STOCK_INICIAL },
    });

    await prisma.movement.deleteMany({
      where: { empresaId: EMPRESA_ID, productoId: PRODUCTO_ID },
    });
    await prisma.idempotencyRecord.deleteMany({
      where: { empresaId: EMPRESA_ID, key: { startsWith: 'conc-test-' } },
    });
  });

  it('10 ventas simultáneas de 10 unidades sobre un stock de 50: exactamente 5 aprobadas (201) y 5 rechazadas (422), stock final NUNCA negativo', async () => {
    // Disparar 10 peticiones concurrentes con Promise.all en el mismo milisegundo
    const startTime = Date.now();
    const results = await Promise.all(
      Array.from({ length: NUM_PETICIONES }, (_, i) =>
        request(app.getHttpServer())
          .post('/movimientos')
          .set('X-Empresa-Id', EMPRESA_ID)
          .set('Idempotency-Key', `conc-test-sale-${i}-${Date.now()}`)
          .send({
            almacenId: ALMACEN_ID,
            productoId: PRODUCTO_ID,
            tipo: 'VENTA',
            cantidad: CANTIDAD_VENTA,
          }),
      ),
    );
    const elapsedMs = Date.now() - startTime;

    // Analizar códigos de estado de las 10 respuestas
    const aprobadas = results.filter((r) => r.status === 201);
    const rechazadas = results.filter((r) => r.status === 422);

    // Verificación estricta:
    // Con 50 unidades y ventas de 10: exactamente 5 pueden venderse
    expect(aprobadas.length).toBe(5);
    expect(rechazadas.length).toBe(5);

    // Los mensajes de rechazo deben indicar stock insuficiente
    rechazadas.forEach((r) => {
      expect(r.body.error).toBe('InsufficientStockError');
      expect(r.body.message).toContain('Stock insuficiente');
    });

    // Consultar el stock real en la base de datos PostgreSQL
    const stockEnBd = await prisma.productWarehouseStock.findUnique({
      where: {
        empresaId_almacenId_productoId: {
          empresaId: EMPRESA_ID,
          almacenId: ALMACEN_ID,
          productoId: PRODUCTO_ID,
        },
      },
    });

    // El stock final debe ser exactamente 0 (50 - 5*10 = 0), NUNCA negativo
    expect(stockEnBd!.stockActual).toBe(0);
    expect(stockEnBd!.stockActual).toBeGreaterThanOrEqual(0);

    // La tabla movements debe tener exactamente 5 registros de venta
    const movimientosRegistrados = await prisma.movement.count({
      where: {
        empresaId: EMPRESA_ID,
        almacenId: ALMACEN_ID,
        productoId: PRODUCTO_ID,
        tipo: TipoMovimiento.VENTA,
      },
    });
    expect(movimientosRegistrados).toBe(5);

    console.log(
      `\n  ⚡ Concurrencia PostgreSQL: 10 ventas simultáneas procesadas en ${elapsedMs}ms`,
    );
    console.log(
      `     Aprobadas: ${aprobadas.length} | Rechazadas: ${rechazadas.length} | Stock final: ${stockEnBd!.stockActual}`,
    );
  }, 15000);
});
