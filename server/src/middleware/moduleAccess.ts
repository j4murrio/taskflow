import type { NextFunction, Request, Response } from 'express';
import db from '../db/index';

// Cache modules config for 30 seconds to avoid hitting DB on every request
let cachedModules: Record<string, boolean> | null = null;
let cacheTimestamp = 0;
const CACHE_TTL = 30_000;

export async function getModulesConfig(): Promise<Record<string, boolean>> {
  const now = Date.now();
  if (cachedModules && now - cacheTimestamp < CACHE_TTL) {
    return cachedModules;
  }

  const row = await db('app_settings').where({ key: 'modules' }).first();
  const defaults: Record<string, boolean> = {
    dashboard: true,
    boards: true,
    my_tasks: true,
    companies: true,
    machines: true,
    applications: true,
    documents: true,
    audits: true,
    notifications: true,
    time_tracking: false,
  };

  cachedModules = row ? { ...defaults, ...row.value } : defaults;
  cacheTimestamp = now;
  return cachedModules;
}

export function invalidateModulesCache() {
  cachedModules = null;
  cacheTimestamp = 0;
}

/**
 * Middleware factory: blocks access when a module is disabled.
 * Admin users always have access regardless of module state.
 */
export function requireModule(moduleName: string) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = (req as any).user;
      if (user?.role === 'ADMIN') return next();

      const modules = await getModulesConfig();
      if (modules[moduleName] === false) {
        return res.status(403).json({ error: 'Module is disabled' });
      }
      next();
    } catch (error) {
      next(error);
    }
  };
}
