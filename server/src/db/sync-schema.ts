/**
 * Idempotent schema sync — creates or updates all database objects
 * without touching existing data. Safe to run on an existing database.
 *
 * Usage: npm run db:sync
 */
import dotenv from 'dotenv';
import knex from 'knex';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '..', '..', '.env') });

const dbName = process.env.DB_NAME;

// 1. Ensure the database exists
const pg = knex({
  client: 'pg',
  connection: {
    host: process.env.DB_HOST,
    port: parseInt(process.env.DB_PORT || '5432', 10),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: 'postgres',
  },
});

try {
  const result = await pg.raw('SELECT 1 FROM pg_database WHERE datname = ?', [dbName]);
  if (result.rows.length === 0) {
    await pg.raw('CREATE DATABASE ??', [dbName]);
    console.log(`Database "${dbName}" created.`);
  } else {
    console.log(`Database "${dbName}" already exists.`);
  }
} finally {
  await pg.destroy();
}

// 2. Run the idempotent migration directly (no knex migration tracking)
const db = knex({
  client: 'pg',
  connection: {
    host: process.env.DB_HOST,
    port: parseInt(process.env.DB_PORT || '5432', 10),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: dbName,
  },
});

try {
  const migration = await import('./migrations/001_schema.js');
  await migration.up(db);
  console.log('Schema synchronized successfully.');
} catch (err) {
  console.error('Schema sync failed:', err.message);
  process.exit(1);
} finally {
  await db.destroy();
}
