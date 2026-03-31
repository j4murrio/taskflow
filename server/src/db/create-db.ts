import dotenv from 'dotenv';
import knex from 'knex';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '..', '..', '.env') });

const dbName = process.env.DB_NAME;

// Connect to default 'postgres' database to create the target DB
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
  const result = await pg.raw(`SELECT 1 FROM pg_database WHERE datname = ?`, [dbName]);

  if (result.rows.length === 0) {
    await pg.raw(`CREATE DATABASE ??`, [dbName]);
    console.log(`Database "${dbName}" created.`);
  } else {
    console.log(`Database "${dbName}" already exists.`);
  }
} catch (err) {
  console.error('Error creating database:', err.message);
  process.exit(1);
} finally {
  await pg.destroy();
}
