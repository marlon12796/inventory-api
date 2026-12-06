import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

export async function runSeed(): Promise<{ seeded: boolean }> {
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
  const prisma = new PrismaClient({ adapter });

  try {
    await prisma.company.upsert({
      where: { id: 'empresa-alpha' },
      update: {},
      create: {
        id: 'empresa-alpha',
        name: 'Distribuidora Automotriz Alpha S.A.',
      },
    });

    await prisma.company.upsert({
      where: { id: 'empresa-beta' },
      update: {},
      create: {
        id: 'empresa-beta',
        name: 'Distribuidora Repuestos Beta Ltda.',
      },
    });

    await prisma.warehouse.upsert({
      where: { id: 'alm-central' },
      update: {},
      create: {
        id: 'alm-central',
        empresaId: 'empresa-alpha',
        name: 'Almacén Central Alpha (Lima)',
      },
    });

    await prisma.warehouse.upsert({
      where: { id: 'alm-norte' },
      update: {},
      create: {
        id: 'alm-norte',
        empresaId: 'empresa-alpha',
        name: 'Almacén Norte Alpha (Trujillo)',
      },
    });

    await prisma.warehouse.upsert({
      where: { id: 'alm-sur' },
      update: {},
      create: {
        id: 'alm-sur',
        empresaId: 'empresa-beta',
        name: 'Almacén Sur Beta (Arequipa)',
      },
    });

    await prisma.product.upsert({
      where: { id: 'prod-001' },
      update: {},
      create: {
        id: 'prod-001',
        empresaId: 'empresa-alpha',
        sku: 'SKU-001',
        name: 'Filtro de Aceite Alpha',
      },
    });

    await prisma.productWarehouseStock.upsert({
      where: {
        empresaId_almacenId_productoId: {
          empresaId: 'empresa-alpha',
          almacenId: 'alm-central',
          productoId: 'prod-001',
        },
      },
      update: {},
      create: {
        empresaId: 'empresa-alpha',
        almacenId: 'alm-central',
        productoId: 'prod-001',
        stockActual: 0,
      },
    });

    return { seeded: true };
  } finally {
    await prisma.$disconnect();
  }
}
