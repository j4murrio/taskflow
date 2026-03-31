import type { NextFunction, Request, Response } from 'express';
import { AuditAction, AuditEntity } from '../constants';
import * as auditService from '../services/audit.service';
import * as columnService from '../services/column.service';

export async function getByBoard(req: Request, res: Response, next: NextFunction) {
  try {
    const columns = await columnService.getByBoard(req.params.boardId);
    res.json(columns);
  } catch (error) {
    next(error);
  }
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const column = await columnService.create({ ...req.body, board_id: req.params.boardId });
    await auditService.log(
      req.user.id,
      AuditAction.COLUMN_CREATED_OR_UPDATED,
      AuditEntity.COLUMN,
      column.id,
      { name: column.name },
      req.ip,
    );
    res.status(201).json(column);
  } catch (error) {
    next(error);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const column = await columnService.update(req.params.id, req.body);
    res.json(column);
  } catch (error) {
    next(error);
  }
}

export async function reorder(req: Request, res: Response, next: NextFunction) {
  try {
    await columnService.reorder(req.params.boardId, req.body.ordered_ids);
    res.json({ message: 'Columns reordered' });
  } catch (error) {
    next(error);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    await columnService.remove(req.params.id);
    await auditService.log(req.user.id, AuditAction.COLUMN_DELETED, AuditEntity.COLUMN, req.params.id, null, req.ip);
    res.json({ message: 'Column deleted' });
  } catch (error) {
    next(error);
  }
}
