import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { Client } from 'pg';
import { runSeed } from './seed.js';

const port = Number(process.env.PORT ?? 3000);
const migrationsDir = path.resolve(process.cwd(), 'prisma/migrations');

async function runMigrations(): Promise<string[]> {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();

  try {
    await client.query("SELECT pg_advisory_lock(hashtext('inventory-api-migrations'))");
    await client.query(`
      CREATE TABLE IF NOT EXISTS "_custom_migrations" (
        "id" SERIAL PRIMARY KEY,
        "name" TEXT NOT NULL UNIQUE,
        "checksum" TEXT NOT NULL,
        "applied_at" TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    const appliedResult = await client.query<{ name: string }>(
      'SELECT name FROM "_custom_migrations"',
    );
    const applied = new Set(appliedResult.rows.map((row) => row.name));

    const entries = await fs.readdir(migrationsDir, { withFileTypes: true });
    const folders = entries
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();

    const executed: string[] = [];

    for (const folder of folders) {
      if (applied.has(folder)) continue;

      const sqlPath = path.join(migrationsDir, folder, 'migration.sql');
      const sql = await fs.readFile(sqlPath, 'utf8');
      const checksum = createHash('sha256').update(sql).digest('hex');

      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query(
          'INSERT INTO "_custom_migrations" ("name", "checksum") VALUES ($1, $2)',
          [folder, checksum],
        );
        await client.query('COMMIT');
        executed.push(folder);
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      }
    }

    return executed;
  } finally {
    await client
      .query("SELECT pg_advisory_unlock(hashtext('inventory-api-migrations'))")
      .catch(() => undefined);
    await client.end();
  }
}

const server = http.createServer(async (req, res) => {
  try {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    const raw = Buffer.concat(chunks).toString('utf8');
    const payload = raw ? (JSON.parse(raw) as { seed?: boolean }) : {};

    if (payload.seed && process.env.NODE_ENV !== 'production') {
      const result = await runSeed();
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: true, ...result }));
      return;
    }

    const executed = await runMigrations();
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: true, executed }));
  } catch (error) {
    res.writeHead(500, { 'content-type': 'application/json' });
    res.end(
      JSON.stringify({
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      }),
    );
  }
});

server.listen(port, () => {
  console.log(`Migration runner listening on port ${port}`);
});
