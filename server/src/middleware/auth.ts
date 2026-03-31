import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import db from '../db/index';
import { Roles } from '../constants';
import type { AuthUser } from '../types/index';

export function authenticate(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Access token required' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as AuthUser;
    (req as any).user = decoded;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired access token' });
  }
}

export function authorize(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = (req as any).user as AuthUser | undefined;
    if (!user) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    if (!roles.includes(user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }
    next();
  };
}

export async function canModifyTask(req: Request, res: Response, next: NextFunction) {
  const user = (req as any).user as AuthUser | undefined;
  if (!user) return res.status(401).json({ error: 'Authentication required' });

  // ADMIN can always modify
  if (user.role === Roles.ADMIN) return next();

  const taskId = req.params.taskId || req.params.id;
  if (!taskId) return next();

  const task = await db('tasks')
    .leftJoin('applications', 'tasks.application_id', 'applications.id')
    .where('tasks.id', taskId)
    .select('tasks.*', 'applications.responsible_id')
    .first();

  if (!task) return res.status(404).json({ error: 'Task not found' });

  // MODULE_RESPONSIBLE can modify tasks in their modules
  if (user.role === Roles.MODULE_RESPONSIBLE && task.responsible_id === user.id) {
    return next();
  }

  // MEMBER can modify only if assignee
  if (user.role === Roles.MEMBER && task.assignee_id === user.id) {
    return next();
  }

  return res.status(403).json({ error: 'Insufficient permissions for this task' });
}

export async function canDeleteComment(req: Request, res: Response, next: NextFunction) {
  const user = (req as any).user as AuthUser | undefined;
  if (!user) return res.status(401).json({ error: 'Authentication required' });
  if (user.role === Roles.ADMIN) return next();

  const commentId = req.params.commentId || req.params.id;
  const comment = await db('task_comments')
    .join('tasks', 'task_comments.task_id', 'tasks.id')
    .leftJoin('applications', 'tasks.application_id', 'applications.id')
    .where('task_comments.id', commentId)
    .select('task_comments.user_id', 'task_comments.created_at', 'applications.responsible_id')
    .first();

  if (!comment) return res.status(404).json({ error: 'Comment not found' });

  // Author can delete own comment
  if (comment.user_id === user.id) return next();

  // MODULE_RESPONSIBLE can delete comments in their modules
  if (user.role === Roles.MODULE_RESPONSIBLE && comment.responsible_id === user.id) {
    return next();
  }

  return res.status(403).json({ error: 'Cannot delete this comment' });
}
