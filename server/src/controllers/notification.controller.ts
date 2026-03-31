import type { NextFunction, Request, Response } from 'express';
import * as notificationService from '../services/notification.service';

export async function getMyNotifications(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await notificationService.getByUser(req.user.id, req.query);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function markAsRead(req: Request, res: Response, next: NextFunction) {
  try {
    await notificationService.markAsRead(req.params.id, req.user.id);
    res.json({ message: 'Notification marked as read' });
  } catch (error) {
    next(error);
  }
}

export async function markAllAsRead(req: Request, res: Response, next: NextFunction) {
  try {
    await notificationService.markAllAsRead(req.user.id);
    res.json({ message: 'All notifications marked as read' });
  } catch (error) {
    next(error);
  }
}

export async function clearAll(req: Request, res: Response, next: NextFunction) {
  try {
    await notificationService.clearAll(req.user.id);
    res.json({ message: 'All notifications cleared' });
  } catch (error) {
    next(error);
  }
}
