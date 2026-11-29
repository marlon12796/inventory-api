import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { AllExceptionsFilter } from '../src/common/infrastructure/all-exceptions.filter.js';
import { PrismaService } from '../src/common/infrastructure/prisma.service.js';

describe('POST /movimientos (E2E)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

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
  });

  it('debe rechazar con 400 si falta el encabezado X-Empresa-Id', async () => {
    const response = await request(app.getHttpServer())
      .post('/movimientos')
      .send({
        almacenId: 'alm-central',
        productoId: 'prod-001',
        tipo: 'INGRESO',
        cantidad: 10,
      })
      .expect(400);

    expect(response.body.message).toContain('X-Empresa-Id');
  });

  it('debe registrar un INGRESO exitosamente incrementando el stock', async () => {
    // Consultar stock inicial de prod-002 en alm-central
    const stockInicial = await prisma.productWarehouseStock.findUnique({
      where: {
        empresaId_almacenId_productoId: {
          empresaId: 'empresa-alpha',
          almacenId: 'alm-central',
          productoId: 'prod-002',
        },
      },
    });
    const cantidadInicial = stockInicial!.stockActual;

    const response = await request(app.getHttpServer())
      .post('/movimientos')
      .set('X-Empresa-Id', 'empresa-alpha')
      .send({
        almacenId: 'alm-central',
        productoId: 'prod-002',
        tipo: 'INGRESO',
        cantidad: 15,
      })
      .expect(201);

    expect(response.body.tipo).toBe('INGRESO');
    expect(response.body.cantidad).toBe(15);
    expect(response.body.stockResultante).toBe(cantidadInicial + 15);

    // Verificar en BD
    const stockActualizado = await prisma.productWarehouseStock.findUnique({
      where: {
        empresaId_almacenId_productoId: {
          empresaId: 'empresa-alpha',
          almacenId: 'alm-central',
          productoId: 'prod-002',
        },
      },
    });
    expect(stockActualizado!.stockActual).toBe(cantidadInicial + 15);
  });

  it('debe registrar una VENTA exitosamente decrementando el stock', async () => {
    const stockInicial = await prisma.productWarehouseStock.findUnique({
      where: {
        empresaId_almacenId_productoId: {
          empresaId: 'empresa-alpha',
          almacenId: 'alm-central',
          productoId: 'prod-002',
        },
      },
    });
    const cantidadInicial = stockInicial!.stockActual;

    const response = await request(app.getHttpServer())
      .post('/movimientos')
      .set('X-Empresa-Id', 'empresa-alpha')
      .send({
        almacenId: 'alm-central',
        productoId: 'prod-002',
        tipo: 'VENTA',
        cantidad: 5,
      })
      .expect(201);

    expect(response.body.tipo).toBe('VENTA');
    expect(response.body.cantidad).toBe(5);
    expect(response.body.stockResultante).toBe(cantidadInicial - 5);
  });

  it('debe rechazar con 422 si una VENTA supera el stock actual disponible', async () => {
    const stockInicial = await prisma.productWarehouseStock.findUnique({
      where: {
        empresaId_almacenId_productoId: {
          empresaId: 'empresa-alpha',
          almacenId: 'alm-central',
          productoId: 'prod-002',
        },
      },
    });
    const cantidadExcesiva = stockInicial!.stockActual + 999;

    const response = await request(app.getHttpServer())
      .post('/movimientos')
      .set('X-Empresa-Id', 'empresa-alpha')
      .send({
        almacenId: 'alm-central',
        productoId: 'prod-002',
        tipo: 'VENTA',
        cantidad: cantidadExcesiva,
      })
      .expect(422);

    expect(response.body.error).toBe('InsufficientStockError');
    expect(response.body.message).toContain('Stock insuficiente');
  });

  it('debe respetar la idempotencia y no duplicar el movimiento con la misma clave', async () => {
    const key = `idemp-test-${Date.now()}`;

    // Primera petición
    const res1 = await request(app.getHttpServer())
      .post('/movimientos')
      .set('X-Empresa-Id', 'empresa-alpha')
      .set('Idempotency-Key', key)
      .send({
        almacenId: 'alm-central',
        productoId: 'prod-002',
        tipo: 'INGRESO',
        cantidad: 10,
      })
      .expect(201);

    const stockTrasPrimera = res1.body.stockResultante;

    // Segunda petición con la misma clave e idéntico payload
    const res2 = await request(app.getHttpServer())
      .post('/movimientos')
      .set('X-Empresa-Id', 'empresa-alpha')
      .set('Idempotency-Key', key)
      .send({
        almacenId: 'alm-central',
        productoId: 'prod-002',
        tipo: 'INGRESO',
        cantidad: 10,
      })
      .expect(201);

    // Debe ser idéntico y no haber sumado otros 10
    expect(res2.body.id).toBe(res1.body.id);
    expect(res2.body.stockResultante).toBe(stockTrasPrimera);

    // Verificar en BD que el stock no aumentó nuevamente
    const stockActual = await prisma.productWarehouseStock.findUnique({
      where: {
        empresaId_almacenId_productoId: {
          empresaId: 'empresa-alpha',
          almacenId: 'alm-central',
          productoId: 'prod-002',
        },
      },
    });
    expect(stockActual!.stockActual).toBe(stockTrasPrimera);
  });

  it('debe responder 404 si una empresa intenta operar en el almacén de otra empresa', async () => {
    // Almacén alm-sur pertenece a empresa-beta, no a empresa-alpha
    const response = await request(app.getHttpServer())
      .post('/movimientos')
      .set('X-Empresa-Id', 'empresa-alpha')
      .send({
        almacenId: 'alm-sur',
        productoId: 'prod-001',
        tipo: 'INGRESO',
        cantidad: 10,
      })
      .expect(404);

    expect(response.body.error).toBe('WarehouseNotFoundError');
  });

  afterAll(async () => {
    await app.close();
  });
});
