import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, TipoMovimiento } from '../src/generated/prisma/client.js';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('🌱 Iniciando Seed de datos para dos empresas...');

  // 1. Limpieza de datos previos
  await prisma.movement.deleteMany();
  await prisma.idempotencyRecord.deleteMany();
  await prisma.productWarehouseStock.deleteMany();
  await prisma.product.deleteMany();
  await prisma.warehouse.deleteMany();
  await prisma.company.deleteMany();

  // 2. Crear dos empresas para aislamiento multi-tenant
  const companyAlpha = await prisma.company.create({
    data: {
      id: 'empresa-alpha',
      name: 'Distribuidora Automotriz Alpha S.A.',
    },
  });

  const companyBeta = await prisma.company.create({
    data: {
      id: 'empresa-beta',
      name: 'Distribuidora Repuestos Beta Ltda.',
    },
  });

  // 3. Almacenes para Empresa Alpha
  const whAlphaCentral = await prisma.warehouse.create({
    data: {
      id: 'alm-central',
      empresaId: companyAlpha.id,
      name: 'Almacén Central Alpha (Lima)',
    },
  });

  await prisma.warehouse.create({
    data: {
      id: 'alm-norte',
      empresaId: companyAlpha.id,
      name: 'Almacén Norte Alpha (Trujillo)',
    },
  });

  // Almacén para Empresa Beta
  const whBetaSur = await prisma.warehouse.create({
    data: {
      id: 'alm-sur',
      empresaId: companyBeta.id,
      name: 'Almacén Sur Beta (Arequipa)',
    },
  });

  // 4. Productos para Empresa Alpha
  const prodFiltro = await prisma.product.create({
    data: {
      id: 'prod-001',
      empresaId: companyAlpha.id,
      sku: 'FILT-ACE-001',
      name: 'Filtro de Aceite Premium',
    },
  });

  const prodBateria = await prisma.product.create({
    data: {
      id: 'prod-002',
      empresaId: companyAlpha.id,
      sku: 'BAT-12V-75AH',
      name: 'Batería 12V 75Ah',
    },
  });

  // Producto para Empresa Beta
  const prodFiltroBeta = await prisma.product.create({
    data: {
      id: 'prod-beta-001',
      empresaId: companyBeta.id,
      sku: 'FILT-BETA-001',
      name: 'Filtro de Aceite Beta',
    },
  });

  // 5. Configurar Stock y Parámetros Logísticos
  // PRODUCTO OFICIAL DEL BENCHMARK:
  // Stock actual = 50, Tránsito = 20, Plazo = 7, Seguridad = 20, Lote = 24, Cobertura = 14
  await prisma.productWarehouseStock.create({
    data: {
      empresaId: companyAlpha.id,
      almacenId: whAlphaCentral.id,
      productoId: prodFiltro.id,
      stockActual: 50,
      stockTransito: 20,
      plazoEntregaDias: 7,
      stockSeguridad: 20,
      loteCompra: 24,
      diasCobertura: 14,
    },
  });

  // Producto con stock holgado (no requiere reposición)
  await prisma.productWarehouseStock.create({
    data: {
      empresaId: companyAlpha.id,
      almacenId: whAlphaCentral.id,
      productoId: prodBateria.id,
      stockActual: 100,
      stockTransito: 50,
      plazoEntregaDias: 5,
      stockSeguridad: 10,
      loteCompra: 12,
      diasCobertura: 14,
    },
  });

  // Stock para Empresa Beta (para pruebas de aislamiento)
  await prisma.productWarehouseStock.create({
    data: {
      empresaId: companyBeta.id,
      almacenId: whBetaSur.id,
      productoId: prodFiltroBeta.id,  // 'prod-beta-001'
      stockActual: 30,
      stockTransito: 10,
      plazoEntregaDias: 7,
      stockSeguridad: 15,
      loteCompra: 20,
      diasCobertura: 14,
    },
  });

  // 6. Generar exactamente 300 unidades vendidas en los últimos 30 días para prod-001 en alm-central
  // 30 días, 1 venta de 10 unidades por día = 300 unidades en 30 días!
  const now = new Date();
  const movementsData = [];

  for (let i = 0; i < 30; i++) {
    const saleDate = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    movementsData.push({
      empresaId: companyAlpha.id,
      almacenId: whAlphaCentral.id,
      productoId: prodFiltro.id,
      tipo: TipoMovimiento.VENTA,
      cantidad: 10,
      stockResultante: 50 + (30 - i) * 10,
      createdAt: saleDate,
    });
  }

  await prisma.movement.createMany({
    data: movementsData,
  });

  console.log('✅ Seed completado con éxito:');
  console.log(`   - 2 Empresas: ${companyAlpha.id}, ${companyBeta.id}`);
  console.log(
    `   - 3 Almacenes: ${whAlphaCentral.id}, alm-norte, ${whBetaSur.id}`,
  );
  console.log(
    `   - Benchmark configurado: prod-001 en alm-central con 300 unidades vendidas.`,
  );
  console.log(
    `     Demanda diaria = 10, ROP = 90, Posición = 70 => Sugerido = 168 unidades.`,
  );
}

main()
  .catch((e) => {
    console.error('❌ Error ejecutando seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
