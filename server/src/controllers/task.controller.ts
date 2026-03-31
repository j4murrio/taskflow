import type { NextFunction, Request, Response } from 'express';
import { AuditAction, AuditEntity } from '../constants';
import db from '../db/index';
import * as auditService from '../services/audit.service';
import * as emailService from '../services/email.service';
import * as notificationService from '../services/notification.service';
import * as taskService from '../services/task.service';
import { getIO } from '../sockets/index';

export async function getByBoard(req: Request, res: Response, next: NextFunction) {
  try {
    const tasks = await taskService.getByBoard(req.params.boardId, req.query);
    res.json(tasks);
  } catch (error) {
    next(error);
  }
}

export async function getByBoardPaginated(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await taskService.getByBoardPaginated(req.params.boardId, req.query);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction) {
  try {
    const task = await taskService.getById(req.params.id);
    res.json(task);
  } catch (error) {
    next(error);
  }
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const task = await taskService.create(
      { ...req.body, board_id: req.params.boardId },
      req.user.id,
    );

    await auditService.log(
      req.user.id,
      AuditAction.TASK_CREATED,
      AuditEntity.TASK,
      task.id,
      { title: task.title },
      req.ip,
    );

    // Notify APPLICATION RESPONSIBLE
    const app = await db('applications')
      .join('users', 'applications.responsible_id', 'users.id')
      .where('applications.id', task.application_id)
      .select('users.*', 'applications.name as application_name')
      .first();

    const board = await db('boards').where({ id: task.board_id }).first();
    const taskPrefix = await emailService.getTaskPrefix(task.task_number);

    if (app && app.id !== req.user.id) {
      const notification = await notificationService.createNotification(app.id, 'task_created', {
        taskId: task.id,
        taskTitle: task.title,
        applicationName: app.application_name,
        boardName: board.name,
      });

      const io = getIO();
      if (io) io.to(`user:${app.id}`).emit('notification', notification);

      await emailService.sendTemplateEmail('task_created', app.email, app.lang_preference, {
        taskTitle: task.title,
        taskPrefix,
        applicationName: app.application_name,
        boardName: board.name,
        priority: task.priority,
        createdBy: req.user.email,
      });
    }

    // Notify assignee
    if (task.assignee_id && task.assignee_id !== req.user.id) {
      const assignee = await db('users').where({ id: task.assignee_id }).first();
      if (assignee) {
        const notification = await notificationService.createNotification(
          assignee.id,
          'task_assigned',
          {
            taskId: task.id,
            taskTitle: task.title,
          },
        );

        const io = getIO();
        if (io) io.to(`user:${assignee.id}`).emit('notification', notification);

        await emailService.sendTemplateEmail(
          'task_assigned',
          assignee.email,
          assignee.lang_preference,
          {
            taskTitle: task.title,
            taskPrefix,
            boardName: board.name,
            applicationName: app?.application_name || '',
            priority: task.priority,
          },
        );
      }
    }

    // Emit board update
    const io = getIO();
    if (io) {
      io.to(`board:${task.board_id}`).emit('task:created', task);
      io.emit('dashboard:refresh');
    }

    res.status(201).json(task);
  } catch (error) {
    next(error);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const oldTask = await db('tasks').where({ id: req.params.id }).first();
    const task = await taskService.update(req.params.id, req.body, req.user.id);

    await auditService.log(req.user.id, AuditAction.TASK_UPDATED, AuditEntity.TASK, task.id, req.body, req.ip);

    // If assignee changed, notify new assignee
    if (req.body.assignee_id && req.body.assignee_id !== oldTask.assignee_id) {
      const assignee = await db('users').where({ id: req.body.assignee_id }).first();
      const board = await db('boards').where({ id: task.board_id }).first();
      if (assignee && assignee.id !== req.user.id) {
        const notification = await notificationService.createNotification(
          assignee.id,
          'task_assigned',
          {
            taskId: task.id,
            taskTitle: task.title,
          },
        );
        const io = getIO();
        if (io) io.to(`user:${assignee.id}`).emit('notification', notification);

        const taskPrefix = await emailService.getTaskPrefix(task.task_number);
        await emailService.sendTemplateEmail(
          'task_assigned',
          assignee.email,
          assignee.lang_preference,
          {
            taskTitle: task.title,
            taskPrefix,
            boardName: board?.name || '',
            applicationName: '',
            priority: task.priority,
          },
        );
      }
    }

    const io = getIO();
    if (io) {
      io.to(`board:${task.board_id}`).emit('task:updated', task);
      io.emit('dashboard:refresh');
    }

    res.json(task);
  } catch (error) {
    next(error);
  }
}

export async function moveTask(req: Request, res: Response, next: NextFunction) {
  try {
    const { column_id, position } = req.body;
    const oldTask = await db('tasks')
      .join('columns', 'tasks.column_id', 'columns.id')
      .where('tasks.id', req.params.id)
      .select('tasks.*', 'columns.name as old_column_name')
      .first();

    const result = await taskService.moveTask(req.params.id, column_id, position, req.user.id);

    // If column changed, notify
    if (oldTask && oldTask.column_id !== column_id) {
      const newColumn = await db('columns').where({ id: column_id }).first();

      // Notify assignee
      if (oldTask.assignee_id && oldTask.assignee_id !== req.user.id) {
        const assignee = await db('users').where({ id: oldTask.assignee_id }).first();
        if (assignee) {
          const notification = await notificationService.createNotification(
            assignee.id,
            'task_status_changed',
            {
              taskId: oldTask.id,
              taskTitle: oldTask.title,
              oldStatus: oldTask.old_column_name,
              newStatus: newColumn?.name,
            },
          );
          const io = getIO();
          if (io) io.to(`user:${assignee.id}`).emit('notification', notification);

          const taskPrefix = await emailService.getTaskPrefix(oldTask.task_number);
          await emailService.sendTemplateEmail(
            'task_status_changed',
            assignee.email,
            assignee.lang_preference,
            {
              taskTitle: oldTask.title,
              taskPrefix,
              oldStatus: oldTask.old_column_name,
              newStatus: newColumn?.name,
              changedBy: req.user.email,
            },
          );
        }
      }

      // Notify APPLICATION RESPONSIBLE
      const app = await db('applications')
        .join('users', 'applications.responsible_id', 'users.id')
        .where('applications.id', oldTask.application_id)
        .select('users.*', 'applications.name as application_name')
        .first();

      if (app && app.id !== req.user.id && app.id !== oldTask.assignee_id) {
        const notification = await notificationService.createNotification(
          app.id,
          'task_status_changed',
          {
            taskId: oldTask.id,
            taskTitle: oldTask.title,
            oldStatus: oldTask.old_column_name,
            newStatus: newColumn?.name,
          },
        );
        const io = getIO();
        if (io) io.to(`user:${app.id}`).emit('notification', notification);
      }
    }

    const io = getIO();
    if (io) {
      io.to(`board:${oldTask.board_id}`).emit('task:moved', {
        id: req.params.id,
        column_id,
        position,
      });
      io.emit('dashboard:refresh');
    }

    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    const task = await db('tasks').where({ id: req.params.id }).first();
    await taskService.remove(req.params.id);
    await auditService.log(
      req.user.id,
      AuditAction.TASK_DELETED,
      AuditEntity.TASK,
      req.params.id,
      { title: task?.title },
      req.ip,
    );

    const io = getIO();
    if (io && task) {
      io.to(`board:${task.board_id}`).emit('task:deleted', { id: req.params.id });
      io.emit('dashboard:refresh');
    }

    res.json({ message: 'Task deleted' });
  } catch (error) {
    next(error);
  }
}

export async function getMyTasks(req: Request, res: Response, next: NextFunction) {
  try {
    const tasks = await taskService.getMyTasks(req.user.id, req.query);
    res.json(tasks);
  } catch (error) {
    next(error);
  }
}

