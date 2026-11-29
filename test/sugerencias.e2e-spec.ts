import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { AllExceptionsFilter } from '../src/common/infrastructure/all-exceptions.filter.js';

describe('GET /sugerencias-reposicion (E2E)', () => {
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

  it('debe rechazar con 400 si falta el encabezado X-Empresa-Id', async () => {
    const res = await request(app.getHttpServer())
      .get('/sugerencias-reposicion?almacenId=alm-central')
      .expect(400);

    expect(res.body.message).toContain('X-Empresa-Id');
  });

  it('debe responder 404 si el almacén no pertenece a la empresa solicitante', async () => {
    // alm-sur pertenece a empresa-beta, no a empresa-alpha
    const res = await request(app.getHttpServer())
      .get('/sugerencias-reposicion?almacenId=alm-sur')
      .set('X-Empresa-Id', 'empresa-alpha')
      .expect(404);

    expect(res.body.error).toBe('WarehouseNotFoundError');
  });

  it('debe calcular con absoluta precisión el caso oficial del benchmark de 168 unidades', async () => {
    const res = await request(app.getHttpServer())
      .get('/sugerencias-reposicion?almacenId=alm-central')
      .set('X-Empresa-Id', 'empresa-alpha')
      .expect(200);

    expect(res.body.almacenId).toBe('alm-central');
    expect(res.body.diasCobertura).toBe(14);
    expect(Array.isArray(res.body.sugerencias)).toBe(true);

    // Buscar prod-001 (el producto oficial del benchmark)
    const sug = res.body.sugerencias.find((s: any) => s.productoId === 'prod-001');
    expect(sug).toBeDefined();

    // Verificación exacta de los valores del reto
    expect(sug.unidadesVendidas30Dias).toBe(300);
    expect(sug.demandaDiaria).toBe(10);
    expect(sug.plazoEntregaDias).toBe(7);
    expect(sug.stockSeguridad).toBe(20);
    expect(sug.stockActual).toBe(50);
    expect(sug.stockTransito).toBe(20);
    expect(sug.posicion).toBe(70);
    expect(sug.puntoReorden).toBe(90);
    expect(sug.evaluaReponer).toBe(true);
    expect(sug.cantidadBruta).toBe(160);
    expect(sug.loteCompra).toBe(24);
    expect(sug.cantidadSugerida).toBe(168);
    expect(sug.justificacion).toContain('168');
  });

  it('no debe sugerir reposición para productos con posición superior al punto de reorden', async () => {
    const res = await request(app.getHttpServer())
      .get('/sugerencias-reposicion?almacenId=alm-central')
      .set('X-Empresa-Id', 'empresa-alpha')
      .expect(200);

    const bateria = res.body.sugerencias.find((s: any) => s.productoId === 'prod-002');
    expect(bateria).toBeDefined();
    expect(bateria.evaluaReponer).toBe(false);
    expect(bateria.cantidadSugerida).toBe(0);
    expect(bateria.justificacion.toLowerCase()).toContain('no requiere reposición');
  });

  afterAll(async () => {
    await app.close();
  });
});
