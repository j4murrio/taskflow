import type { NextFunction, Request, Response } from 'express';
import { AuditAction, AuditEntity } from '../constants';
import * as auditReportService from '../services/audit-report.service';
import * as auditService from '../services/audit.service';

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const { name, start_date, end_date, filters, lang } = req.body;
    const normalizedLang = typeof lang === 'string' && lang.startsWith('en') ? 'en' : 'es';
    const audit = await auditReportService.createAudit({
      name,
      startDate: start_date,
      endDate: end_date,
      filters: filters || {},
      lang: normalizedLang,
      userId: req.user.id,
    });
    await auditService.log(req.user.id, AuditAction.AUDIT_CREATED, AuditEntity.AUDIT, audit.id, {
      name,
      start_date,
      end_date,
      filters,
    }, req.ip);
    res.status(201).json(audit);
  } catch (error) {
    next(error);
  }
}

export async function getAll(req: Request, res: Response, next: NextFunction) {
  try {
    const { page, limit, search, created_by, date_from, date_to } = req.query;
    const result = await auditReportService.getAll({
      page: parseInt(page as string) || 1,
      limit: parseInt(limit as string) || 10,
      userId: req.user.id,
      role: req.user.role,
      search: search as string || null,
      created_by: created_by as string || null,
      date_from: date_from as string || null,
      date_to: date_to as string || null,
    });
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction) {
  try {
    const audit = await auditReportService.getById(req.params.id, req.user.id, req.user.role);
    res.json(audit);
  } catch (error) {
    next(error);
  }
}

export async function getBoardsInRange(req: Request, res: Response, next: NextFunction) {
  try {
    const { start_date, end_date } = req.query;
    if (!start_date || !end_date) {
      return res.status(400).json({ error: 'start_date and end_date are required' });
    }
    const boards = await auditReportService.getBoardsInRange(start_date as string, end_date as string);
    res.json(boards);
  } catch (error) {
    next(error);
  }
}

export async function downloadAll(req: Request, res: Response, next: NextFunction) {
  try {
    const { archive, auditName } = await auditReportService.downloadAllAsZip(req.params.id, req.user.id, req.user.role);
    const safeName = auditName.replace(/[^a-zA-Z0-9_\-\s]/g, '').trim().replace(/\s+/g, '_');
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}.zip"`);
    archive.pipe(res);
  } catch (error) {
    next(error);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    await auditReportService.remove(req.params.id, req.user.id, req.user.role);
    await auditService.log(req.user.id, AuditAction.AUDIT_DELETED, AuditEntity.AUDIT, req.params.id, null, req.ip);
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
}
