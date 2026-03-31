import type { NextFunction, Request, Response } from 'express';
import { AuditAction, AuditEntity } from '../constants';
import * as auditService from '../services/audit.service';
import * as boardService from '../services/board.service';

export async function getAll(req: Request, res: Response, next: NextFunction) {
  try {
    const { name, status, date_from, date_to, show_all, page, limit } = req.query;
    const filters = {
      name,
      status,
      date_from,
      date_to,
      showAll: show_all === 'true',
      page,
      limit,
    };
    const result = await boardService.getAll(req.user.id, req.user.role, filters);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction) {
  try {
    const board = await boardService.getById(req.params.id);
    res.json(board);
  } catch (error) {
    next(error);
  }
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const board = await boardService.create(req.body, req.user.id);
    await auditService.log(
      req.user.id,
      AuditAction.BOARD_CREATED,
      AuditEntity.BOARD,
      board.id,
      { name: board.name },
      req.ip,
    );
    res.status(201).json(board);
  } catch (error) {
    next(error);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const board = await boardService.update(req.params.id, req.body);
    await auditService.log(req.user.id, AuditAction.BOARD_UPDATED, AuditEntity.BOARD, req.params.id, req.body, req.ip);
    res.json(board);
  } catch (error) {
    next(error);
  }
}

export async function archive(req: Request, res: Response, next: NextFunction) {
  try {
    await boardService.archive(req.params.id);
    await auditService.log(req.user.id, AuditAction.BOARD_CLOSED, AuditEntity.BOARD, req.params.id, null, req.ip);
    res.json({ message: 'Board closed' });
  } catch (error) {
    next(error);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    await boardService.remove(req.params.id);
    await auditService.log(req.user.id, AuditAction.BOARD_DELETED, AuditEntity.BOARD, req.params.id, null, req.ip);
    res.json({ message: 'Board deleted' });
  } catch (error) {
    next(error);
  }
}

export async function closeBoard(req: Request, res: Response, next: NextFunction) {
  try {
    const { action, target_board_id, new_board_name } = req.body;
    const result = await boardService.closeBoard(
      req.params.id,
      { action, target_board_id, new_board_name },
      req.user.id,
    );
    await auditService.log(req.user.id, AuditAction.BOARD_CLOSED, AuditEntity.BOARD, req.params.id, { action, ...result }, req.ip);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function reopenBoard(req: Request, res: Response, next: NextFunction) {
  try {
    await boardService.reopenBoard(req.params.id);
    await auditService.log(req.user.id, AuditAction.BOARD_REOPENED, AuditEntity.BOARD, req.params.id, null, req.ip);
    res.json({ message: 'Board reopened' });
  } catch (error) {
    next(error);
  }
}

export async function getMembers(req: Request, res: Response, next: NextFunction) {
  try {
    const members = await boardService.getMembers(req.params.id);
    res.json(members);
  } catch (error) {
    next(error);
  }
}

export async function addMember(req: Request, res: Response, next: NextFunction) {
  try {
    const { user_id, role_in_board } = req.body;
    await boardService.addMember(req.params.id, user_id, role_in_board);
    await auditService.log(
      req.user.id,
      AuditAction.MEMBER_ADDED,
      AuditEntity.BOARD,
      req.params.id,
      { user_id, role_in_board },
      req.ip,
    );
    res.status(201).json({ message: 'Member added' });
  } catch (error) {
    next(error);
  }
}

export async function removeMember(req: Request, res: Response, next: NextFunction) {
  try {
    await boardService.removeMember(req.params.id, req.params.userId);
    await auditService.log(
      req.user.id,
      AuditAction.MEMBER_REMOVED,
      AuditEntity.BOARD,
      req.params.id,
      { user_id: req.params.userId },
      req.ip,
    );
    res.json({ message: 'Member removed' });
  } catch (error) {
    next(error);
  }
}
