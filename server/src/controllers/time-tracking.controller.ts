import type { NextFunction, Request, Response } from 'express';
import { AuditAction, AuditEntity, Roles } from '../constants';
import * as auditService from '../services/audit.service';
import * as timeTrackingService from '../services/time-tracking.service';

export async function getStatus(req: Request, res: Response, next: NextFunction) {
  try {
    const entry = await timeTrackingService.getActiveEntry(req.user.id);
    const todaySeconds = await timeTrackingService.getTodaySeconds(req.user.id);
    res.json({ active: !!entry, entry: entry || null, today_seconds: todaySeconds });
  } catch (error) {
    next(error);
  }
}

export async function clockIn(req: Request, res: Response, next: NextFunction) {
  try {
    const entry = await timeTrackingService.clockIn(req.user.id);
    await auditService.log(req.user.id, AuditAction.TIME_CLOCK_IN, AuditEntity.TIME_ENTRY, entry.id, null, req.ip);
    res.status(201).json(entry);
  } catch (error) {
    next(error);
  }
}

export async function clockOut(req: Request, res: Response, next: NextFunction) {
  try {
    const entry = await timeTrackingService.clockOut(req.user.id);
    await auditService.log(req.user.id, AuditAction.TIME_CLOCK_OUT, AuditEntity.TIME_ENTRY, entry.id, null, req.ip);
    res.json(entry);
  } catch (error) {
    next(error);
  }
}

export async function getEntries(req: Request, res: Response, next: NextFunction) {
  try {
    // Non-admin users can only see their own entries
    const isAdmin = req.user.role === Roles.ADMIN;
    const userId = isAdmin ? (req.query.user_id as string || null) : req.user.id;

    const result = await timeTrackingService.getEntries({
      page: parseInt(req.query.page as string, 10) || 1,
      limit: parseInt(req.query.limit as string, 10) || 20,
      user_id: userId,
      date_from: req.query.date_from as string || null,
      date_to: req.query.date_to as string || null,
      search: isAdmin ? (req.query.search as string || null) : null,
    });
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function getSummary(req: Request, res: Response, next: NextFunction) {
  try {
    const isAdmin = req.user.role === Roles.ADMIN;
    const userId = isAdmin ? (req.query.user_id as string || null) : req.user.id;

    const result = await timeTrackingService.getSummary({
      user_id: userId,
      date_from: req.query.date_from as string || null,
      date_to: req.query.date_to as string || null,
    });
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function getReport(req: Request, res: Response, next: NextFunction) {
  try {
    const isAdmin = req.user.role === Roles.ADMIN;
    const rawIds = req.query.user_ids as string | undefined;
    const userIds = isAdmin
      ? (rawIds ? rawIds.split(',').filter(Boolean) : null)
      : [req.user.id];

    const result = await timeTrackingService.getReport({
      user_ids: userIds,
      application_id: req.query.application_id as string || null,
      date_from: req.query.date_from as string || null,
      date_to: req.query.date_to as string || null,
    });
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function exportReport(req: Request, res: Response, next: NextFunction) {
  try {
    const isAdmin = req.user.role === Roles.ADMIN;
    const rawIds = req.query.user_ids as string | undefined;
    const userIds = isAdmin
      ? (rawIds ? rawIds.split(',').filter(Boolean) : null)
      : [req.user.id];

    const buffer = await timeTrackingService.exportReportToExcel({
      user_ids: userIds,
      application_id: req.query.application_id as string || null,
      date_from: req.query.date_from as string || null,
      date_to: req.query.date_to as string || null,
      lang: req.query.lang as string || 'es',
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=auditoria_fichajes.xlsx');
    res.send(Buffer.from(buffer as ArrayBuffer));
  } catch (error) {
    next(error);
  }
}

export async function createEntry(req: Request, res: Response, next: NextFunction) {
  try {
    const { clock_in, clock_out } = req.body;
    const entry = await timeTrackingService.createEntry(req.user.id, clock_in, clock_out || null);
    await auditService.log(req.user.id, AuditAction.TIME_ENTRY_CREATED, AuditEntity.TIME_ENTRY, entry.id, null, req.ip);
    res.status(201).json(entry);
  } catch (error) {
    next(error);
  }
}

export async function updateEntry(req: Request, res: Response, next: NextFunction) {
  try {
    const { clock_in, clock_out } = req.body;
    const entry = await timeTrackingService.updateEntry(req.params.id, req.user.id, clock_in, clock_out || null);
    await auditService.log(req.user.id, AuditAction.TIME_ENTRY_UPDATED, AuditEntity.TIME_ENTRY, entry.id, null, req.ip);
    res.json(entry);
  } catch (error) {
    next(error);
  }
}

export async function deleteEntry(req: Request, res: Response, next: NextFunction) {
  try {
    const entry = await timeTrackingService.deleteEntry(req.params.id, req.user.id);
    await auditService.log(req.user.id, AuditAction.TIME_ENTRY_DELETED, AuditEntity.TIME_ENTRY, entry.id, null, req.ip);
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
}
