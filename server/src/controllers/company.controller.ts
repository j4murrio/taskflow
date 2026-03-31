import type { NextFunction, Request, Response } from 'express';
import { AuditAction, AuditEntity } from '../constants';
import * as auditService from '../services/audit.service';
import * as companyService from '../services/company.service';

export async function getAll(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await companyService.getAll({
      page: parseInt(req.query.page, 10) || 1,
      limit: parseInt(req.query.limit, 10) || 20,
      search: req.query.search as string || null,
      folder_id: req.query.folder_id as string || null,
    });
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction) {
  try {
    const company = await companyService.getById(req.params.id);
    res.json(company);
  } catch (error) {
    next(error);
  }
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const company = await companyService.create(req.body);
    await auditService.log(
      req.user.id,
      AuditAction.COMPANY_CREATED,
      AuditEntity.COMPANY,
      company.id,
      { name: company.name },
      req.ip,
    );
    res.status(201).json(company);
  } catch (error) {
    next(error);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const company = await companyService.update(req.params.id, req.body);
    await auditService.log(
      req.user.id,
      AuditAction.COMPANY_UPDATED,
      AuditEntity.COMPANY,
      req.params.id,
      req.body,
      req.ip,
    );
    res.json(company);
  } catch (error) {
    next(error);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    await companyService.remove(req.params.id);
    await auditService.log(req.user.id, AuditAction.COMPANY_DELETED, AuditEntity.COMPANY, req.params.id, null, req.ip);
    res.json({ message: 'Company deleted' });
  } catch (error) {
    next(error);
  }
}

export async function getStats(req: Request, res: Response, next: NextFunction) {
  try {
    const stats = await companyService.getStats(req.params.id);
    res.json(stats);
  } catch (error) {
    next(error);
  }
}
