import type { NextFunction, Request, Response } from 'express';
import { AuditAction, AuditEntity, DocEntityType } from '../constants';
import * as documentService from '../services/document.service';
import * as auditService from '../services/audit.service';

export async function getByCompany(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await documentService.getByEntity(DocEntityType.COMPANY, req.params.id, req.query);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function upload(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file provided' });
    const doc = await documentService.upload(DocEntityType.COMPANY, req.params.id, req.file, req.user.id, req.body.comment || null);
    await auditService.log(req.user.id, AuditAction.COMPANY_DOCUMENT_UPLOADED, AuditEntity.COMPANY, req.params.id, {
      document_id: doc.id, filename: doc.filename,
    }, req.ip);
    res.status(201).json(doc);
  } catch (error) {
    next(error);
  }
}

export async function download(req: Request, res: Response, next: NextFunction) {
  try {
    const doc = await documentService.getFile(req.params.docId);
    res.setHeader('Content-Type', doc.mimetype);
    res.setHeader('Content-Disposition', `inline; filename="${doc.filename}"`);
    res.send(doc.data);
  } catch (error) {
    next(error);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    await auditService.log(req.user.id, AuditAction.COMPANY_DOCUMENT_DELETED, AuditEntity.COMPANY, req.params.id, {
      document_id: req.params.docId,
    }, req.ip);
    await documentService.remove(req.params.docId);
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
}
