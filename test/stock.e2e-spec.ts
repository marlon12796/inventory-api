import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { AllExceptionsFilter } from '../src/common/infrastructure/all-exceptions.filter.js';

describe('GET /stock (E2E)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();
  });

  it('debe rechazar con 400 si falta X-Empresa-Id', async () => {
    const res = await request(app.getHttpServer())
      .get('/stock')
      .expect(400);
    expect(res.body.message).toContain('X-Empresa-Id');
  });

  it('debe retornar todos los stocks de empresa-alpha', async () => {
    const res = await request(app.getHttpServer())
      .get('/stock')
      .set('X-Empresa-Id', 'empresa-alpha')
      .expect(200);

    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThan(0);

    const item = res.body[0];
    expect(item).toHaveProperty('almacenId');
    expect(item).toHaveProperty('productoId');
    expect(item).toHaveProperty('stockActual');
    expect(item).toHaveProperty('stockTransito');
    expect(item).toHaveProperty('posicion');
    expect(item.posicion).toBe(item.stockActual + item.stockTransito);
  });

  it('debe filtrar correctamente por almacenId', async () => {
    const res = await request(app.getHttpServer())
      .get('/stock?almacenId=alm-central')
      .set('X-Empresa-Id', 'empresa-alpha')
      .expect(200);

    expect(Array.isArray(res.body)).toBe(true);
    res.body.forEach((item: any) => {
      expect(item.almacenId).toBe('alm-central');
    });
  });

  it('debe filtrar correctamente por almacenId y productoId', async () => {
    const res = await request(app.getHttpServer())
      .get('/stock?almacenId=alm-central&productoId=prod-001')
      .set('X-Empresa-Id', 'empresa-alpha')
      .expect(200);

    expect(res.body.length).toBe(1);
    expect(res.body[0].almacenId).toBe('alm-central');
    expect(res.body[0].productoId).toBe('prod-001');
    // Posicion = stockActual + stockTransito (con el seed inicial del benchmark: 70)
    expect(res.body[0].posicion).toBe(
      res.body[0].stockActual + res.body[0].stockTransito,
    );
  });

  it('debe retornar [] si se consulta el almacen de otra empresa', async () => {
    // alm-sur pertenece a empresa-beta, no a empresa-alpha
    const res = await request(app.getHttpServer())
      .get('/stock?almacenId=alm-sur')
      .set('X-Empresa-Id', 'empresa-alpha')
      .expect(200);

    expect(res.body).toEqual([]);
  });

  it('empresa-beta no puede ver stocks de empresa-alpha', async () => {
    const res = await request(app.getHttpServer())
      .get('/stock?almacenId=alm-central')
      .set('X-Empresa-Id', 'empresa-beta')
      .expect(200);

    expect(res.body).toEqual([]);
  });

  afterAll(async () => {
    await app.close();
  });
});
