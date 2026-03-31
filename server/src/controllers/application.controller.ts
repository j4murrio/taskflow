import type { NextFunction, Request, Response } from 'express';
import { AuditAction, AuditEntity, Roles } from '../constants';
import * as applicationService from '../services/application.service';
import * as auditService from '../services/audit.service';

export async function getByBoard(req: Request, res: Response, next: NextFunction) {
  try {
    const applications = await applicationService.getByBoard(req.params.boardId);
    res.json(applications);
  } catch (error) {
    next(error);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction) {
  try {
    const app = await applicationService.getById(req.params.id);
    res.json(app);
  } catch (error) {
    next(error);
  }
}

export async function getAll(req: Request, res: Response, next: NextFunction) {
  try {
    let applications;
    if (req.user.role === Roles.ADMIN) {
      applications = await applicationService.getAll({
        page: parseInt(req.query.page, 10) || 1,
        limit: parseInt(req.query.limit, 10) || 20,
        search: req.query.search as string || null,
        folder_id: req.query.folder_id as string || null,
      });
    } else {
      const data = await applicationService.getByResponsible(req.user.id);
      applications = { data, total: data.length, page: 1, limit: data.length || 20 };
    }
    res.json(applications);
  } catch (error) {
    next(error);
  }
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const app = await applicationService.create({ ...req.body, board_id: req.params.boardId });
    await auditService.log(
      req.user.id,
      AuditAction.APPLICATION_CREATED,
      AuditEntity.APPLICATION,
      app.id,
      { name: app.name },
      req.ip,
    );
    res.status(201).json(app);
  } catch (error) {
    next(error);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const app = await applicationService.update(req.params.id, req.body);
    await auditService.log(
      req.user.id,
      AuditAction.APPLICATION_UPDATED,
      AuditEntity.APPLICATION,
      req.params.id,
      req.body,
      req.ip,
    );
    res.json(app);
  } catch (error) {
    next(error);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    await applicationService.remove(req.params.id);
    await auditService.log(
      req.user.id,
      AuditAction.APPLICATION_DELETED,
      AuditEntity.APPLICATION,
      req.params.id,
      null,
      req.ip,
    );
    res.json({ message: 'Application deleted' });
  } catch (error) {
    next(error);
  }
}

export async function getStats(req: Request, res: Response, next: NextFunction) {
  try {
    const stats = await applicationService.getStats(req.params.id);
    res.json(stats);
  } catch (error) {
    next(error);
  }
}
