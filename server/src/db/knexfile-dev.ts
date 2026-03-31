import type { Knex } from 'knex';
import path from 'path';
import { fileURLToPath } from 'url';
import baseConfig from './knexfile.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const config: Record<string, Knex.Config> = {
  development: {
    ...baseConfig.development,
    seeds: {
      directory: path.join(__dirname, 'seeds-dev'),
    },
  },
};

export default config;
