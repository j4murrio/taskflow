import type { NextFunction, Request, Response } from 'express';
import { AuditAction, AuditEntity, DocEntityType } from '../constants';
import * as documentService from '../services/document.service';
import * as auditService from '../services/audit.service';

export async function getByApplication(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await documentService.getByEntity(DocEntityType.APPLICATION, req.params.id, req.query);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function upload(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file provided' });
    if (await documentService.isEntityClosed('application', req.params.id)) {
      return res.status(403).json({ error: 'Cannot modify documents of a closed board' });
    }
    const doc = await documentService.upload(DocEntityType.APPLICATION, req.params.id, req.file, req.user.id, req.body.comment || null);
    await auditService.log(req.user.id, AuditAction.APP_DOCUMENT_UPLOADED, AuditEntity.APPLICATION, req.params.id, {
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
    if (await documentService.isEntityClosed('application', req.params.id)) {
      return res.status(403).json({ error: 'Cannot modify documents of a closed board' });
    }
    await auditService.log(req.user.id, AuditAction.APP_DOCUMENT_DELETED, AuditEntity.APPLICATION, req.params.id, {
      document_id: req.params.docId,
    }, req.ip);
    await documentService.remove(req.params.docId);
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
}
