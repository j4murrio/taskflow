import knex, { type Knex } from 'knex';
import config from './knexfile';

const env = (process.env.NODE_ENV || 'development') as keyof typeof config;
const db: Knex = knex(config[env]);

export default db;
