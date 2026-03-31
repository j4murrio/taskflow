import type { NextFunction, Request, Response } from 'express';
import { AuditAction, AuditEntity, BoardStatus } from '../constants';
import * as auditService from '../services/audit.service';
import * as boardService from '../services/board.service';
import * as emailService from '../services/email.service';
import * as userService from '../services/user.service';

export async function getAll(req: Request, res: Response, next: NextFunction) {
  try {
    const { page, limit, search } = req.query;
    const result = await userService.getAll({
      page: parseInt(page) || 1,
      limit: parseInt(limit) || 20,
      search: search || '',
    });
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await userService.getById(req.params.id);
    res.json(user);
  } catch (error) {
    next(error);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await userService.update(req.params.id, req.body);
    await auditService.log(req.user.id, AuditAction.USER_UPDATED, AuditEntity.USER, req.params.id, req.body, req.ip);
    res.json(user);
  } catch (error) {
    next(error);
  }
}

export async function updateProfile(req: Request, res: Response, next: NextFunction) {
  try {
    const { name, lang_preference, default_board_id, notification_preferences } = req.body;
    const data: any = {};
    if (name !== undefined) data.name = name;
    if (lang_preference !== undefined) data.lang_preference = lang_preference;
    if (default_board_id !== undefined) {
      if (default_board_id) {
        const board = await boardService.getById(default_board_id);
        if (board.status === BoardStatus.CLOSED) {
          return res.status(400).json({ error: 'Cannot set a closed board as default' });
        }
      }
      data.default_board_id = default_board_id;
    }
    if (notification_preferences !== undefined) data.notification_preferences = JSON.stringify(notification_preferences);
    const user = await userService.update(req.user.id, data);
    res.json(user);
  } catch (error) {
    next(error);
  }
}

export async function getNotificationPreferences(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await userService.getById(req.user.id);
    res.json(user.notification_preferences || {
      task_created: true,
      task_assigned: true,
      task_status_changed: true,
      task_due_reminder: true,
      mention: true,
    });
  } catch (error) {
    next(error);
  }
}

export async function unsubscribe(req: Request, res: Response, next: NextFunction) {
  try {
    const { token, type } = req.query;
    if (!token || !type) {
      return res.status(400).send(htmlPage('Error', 'Missing token or type parameter.'));
    }

    const result = await emailService.handleUnsubscribe(token as string, type as string);
    const lang = result.lang;

    if (lang === 'en') {
      const label = type === 'all' ? 'all email notifications' : `"${type}" notifications`;
      return res.send(htmlPage('Unsubscribed', `<p>You have been successfully unsubscribed from ${label}.</p><p>You can re-enable notifications from your <a href="/">TaskFlow profile</a>.</p>`));
    }

    const label = type === 'all' ? 'todas las notificaciones por email' : `las notificaciones de tipo "${type}"`;
    res.send(htmlPage('Suscripción cancelada', `<p>Te has desuscrito correctamente de ${label}.</p><p>Puedes volver a activarlas desde tu <a href="/">perfil de TaskFlow</a>.</p>`));
  } catch (error) {
    next(error);
  }
}

function htmlPage(title: string, body: string) {
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} - TaskFlow</title>
<style>body{margin:0;padding:0;background:#f4f4f5;font-family:Arial,sans-serif;display:flex;justify-content:center;align-items:center;min-height:100vh}
.card{max-width:500px;background:#fff;border-radius:8px;padding:40px;box-shadow:0 2px 8px rgba(0,0,0,0.1);text-align:center}
h1{color:#2563eb;margin-bottom:16px}a{color:#2563eb}</style>
</head><body><div class="card"><h1>${title}</h1>${body}</div></body></html>`;
}

export async function changePassword(req: Request, res: Response, next: NextFunction) {
  try {
    const { old_password, new_password } = req.body;
    await userService.changePassword(req.user.id, old_password, new_password);
    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    next(error);
  }
}

export async function uploadAvatar(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    await userService.updateAvatar(req.user.id, req.file.buffer);
    res.json({ message: 'Avatar updated' });
  } catch (error) {
    next(error);
  }
}

export async function getAvatar(req: Request, res: Response, next: NextFunction) {
  try {
    const avatar = await userService.getAvatar(req.params.id);
    res.set('Content-Type', 'image/png');
    res.send(avatar);
  } catch (error) {
    next(error);
  }
}

export async function adminResetPassword(req: Request, res: Response, next: NextFunction) {
  try {
    const { new_password } = req.body;
    await userService.resetPassword(req.params.id, new_password);
    await auditService.log(req.user.id, AuditAction.USER_PASSWORD_RESET, AuditEntity.USER, req.params.id, null, req.ip);
    res.json({ message: 'Password reset successfully' });
  } catch (error) {
    next(error);
  }
}

export async function deactivate(req: Request, res: Response, next: NextFunction) {
  try {
    await userService.deactivate(req.params.id);
    await auditService.log(req.user.id, AuditAction.USER_DEACTIVATED, AuditEntity.USER, req.params.id, null, req.ip);
    res.json({ message: 'User deactivated' });
  } catch (error) {
    next(error);
  }
}
