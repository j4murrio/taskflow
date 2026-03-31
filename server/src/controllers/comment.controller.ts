import type { NextFunction, Request, Response } from 'express';
import db from '../db/index';
import * as commentService from '../services/comment.service';
import * as emailService from '../services/email.service';
import * as notificationService from '../services/notification.service';
import { getIO } from '../sockets/index';

export async function getByTask(req: Request, res: Response, next: NextFunction) {
  try {
    const comments = await commentService.getByTask(req.params.taskId);
    res.json(comments);
  } catch (error) {
    next(error);
  }
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const comment = await commentService.create(req.params.taskId, req.user.id, req.body.content);

    // Check for @mentions
    const mentions = commentService.extractMentions(req.body.content);
    if (mentions.length > 0) {
      const task = await db('tasks').where({ id: req.params.taskId }).first();

      for (const mention of mentions) {
        const mentionedUser = await db('users')
          .where(function () {
            this.where('name', mention).orWhere('email', mention);
          })
          .first();

        if (mentionedUser && mentionedUser.id !== req.user.id) {
          const notification = await notificationService.createNotification(
            mentionedUser.id,
            'mention',
            {
              taskId: req.params.taskId,
              taskTitle: task?.title,
              commentContent: req.body.content.substring(0, 200),
              mentionedBy: req.user.email,
            },
          );

          const io = getIO();
          if (io) io.to(`user:${mentionedUser.id}`).emit('notification', notification);

          const taskPrefix = task?.task_number ? await emailService.getTaskPrefix(task.task_number) : '';
          await emailService.sendTemplateEmail(
            'mention',
            mentionedUser.email,
            mentionedUser.lang_preference,
            {
              taskTitle: task?.title,
              taskPrefix,
              mentionedBy: req.user.email,
              commentContent: req.body.content.substring(0, 200),
            },
          );
        }
      }
    }

    const io = getIO();
    if (io) {
      const task = await db('tasks').where({ id: req.params.taskId }).first();
      if (task)
        io.to(`board:${task.board_id}`).emit('comment:created', {
          taskId: req.params.taskId,
          comment,
        });
    }

    res.status(201).json(comment);
  } catch (error) {
    next(error);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const comment = await commentService.update(
      req.params.commentId,
      req.user.id,
      req.body.content,
    );
    res.json(comment);
  } catch (error) {
    next(error);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    await commentService.remove(req.params.commentId);
    res.json({ message: 'Comment deleted' });
  } catch (error) {
    next(error);
  }
}
