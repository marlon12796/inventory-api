import 'dotenv/config';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';
import { AllExceptionsFilter } from './common/infrastructure/all-exceptions.filter.js';

export async function createApp() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.useGlobalFilters(new AllExceptionsFilter());

  const config = new DocumentBuilder()
    .setTitle('API de Reposición de Inventario')
    .setDescription(
      'Plataforma Multi-Tenant de Reposición de Inventario y Almacenes (Bluepoint AI - Desarrollada bajo M-SDD).',
    )
    .setVersion('1.0')
    .addApiKey(
      {
        type: 'apiKey',
        name: 'X-Empresa-Id',
        in: 'header',
        description:
          'Identificador de la empresa / tenant (ej: empresa-alpha, empresa-beta)',
      },
      'X-Empresa-Id',
    )
    .addTag('Health', 'Verificación de estado y conectividad')
    .addTag(
      'Movimientos',
      'Registro de ingresos y ventas con control de concurrencia e idempotencia',
    )
    .addTag('Stock', 'Consulta de stock actual y en tránsito')
    .addTag(
      'Sugerencias',
      'Cálculo logístico de reposición por almacén y fecha de corte',
    )
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document);

  return app;
}
