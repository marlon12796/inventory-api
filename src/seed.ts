import { Client } from 'pg';

export async function runSeed(): Promise<{ seeded: boolean }> {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await client.query(`
      INSERT INTO "companies" ("id", "name") VALUES
        ('empresa-alpha', 'Distribuidora Automotriz Alpha S.A.'),
        ('empresa-beta', 'Distribuidora Repuestos Beta Ltda.')
      ON CONFLICT ("id") DO NOTHING;
    `);
    await client.query(`
      INSERT INTO "warehouses" ("id", "empresaId", "name") VALUES
        ('alm-central', 'empresa-alpha', 'Almacén Central Alpha (Lima)'),
        ('alm-norte', 'empresa-alpha', 'Almacén Norte Alpha (Trujillo)'),
        ('alm-sur', 'empresa-beta', 'Almacén Sur Beta (Arequipa)')
      ON CONFLICT ("id") DO NOTHING;
    `);
    await client.query(`
      INSERT INTO "products" ("id", "empresaId", "sku", "name") VALUES
        ('prod-001', 'empresa-alpha', 'SKU-001', 'Filtro de Aceite Alpha')
      ON CONFLICT ("id") DO NOTHING;
    `);
    await client.query(`
      INSERT INTO "product_warehouse_stocks" ("id", "empresaId", "productoId", "almacenId", "stockActual", "updatedAt") VALUES
        ('stock-alpha-001', 'empresa-alpha', 'prod-001', 'alm-central', 0, NOW())
      ON CONFLICT ("id") DO NOTHING;
    `);
    return { seeded: true };
  } finally {
    await client.end();
  }
}
