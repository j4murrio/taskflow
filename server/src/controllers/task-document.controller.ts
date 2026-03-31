import type { NextFunction, Request, Response } from 'express';
import { AuditAction, AuditEntity } from '../constants';
import * as documentService from '../services/document.service';
import * as auditService from '../services/audit.service';

export async function getByTask(req: Request, res: Response, next: NextFunction) {
  try {
    const docs = await documentService.getByEntity('task', req.params.taskId);
    res.json(docs);
  } catch (error) {
    next(error);
  }
}

export async function upload(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file provided' });
    }
    if (await documentService.isEntityClosed('task', req.params.taskId)) {
      return res.status(403).json({ error: 'Cannot modify documents of a closed task or board' });
    }
    const comment = req.body.comment || null;
    const doc = await documentService.upload('task', req.params.taskId, req.file, req.user.id, comment);
    await auditService.log(req.user.id, AuditAction.TASK_DOCUMENT_UPLOADED, AuditEntity.TASK, req.params.taskId, {
      document_id: doc.id,
      filename: doc.filename,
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
    if (await documentService.isEntityClosed('task', req.params.taskId)) {
      return res.status(403).json({ error: 'Cannot modify documents of a closed task or board' });
    }
    await auditService.log(req.user.id, AuditAction.TASK_DOCUMENT_DELETED, AuditEntity.TASK, req.params.taskId, {
      document_id: req.params.docId,
    }, req.ip);
    await documentService.remove(req.params.docId);
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
}
