import type { NextFunction, Request, Response } from 'express';
import { AuditAction, AuditEntity, DocEntityType } from '../constants';
import * as auditService from '../services/audit.service';
import * as documentService from '../services/document.service';

export async function getAll(req: Request, res: Response, next: NextFunction) {
  try {
    const docs = await documentService.getAll(req.query);
    res.json(docs);
  } catch (error) {
    next(error);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction) {
  try {
    const doc = await documentService.getById(req.params.id);
    res.json(doc);
  } catch (error) {
    next(error);
  }
}

export async function download(req: Request, res: Response, next: NextFunction) {
  try {
    const doc = await documentService.getFile(req.params.id);
    res.setHeader('Content-Type', doc.mimetype);
    res.setHeader('Content-Disposition', `inline; filename="${doc.filename}"`);
    res.send(doc.data);
  } catch (error) {
    next(error);
  }
}

export async function upload(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file provided' });
    }
    const { entity_type, entity_id, comment } = req.body;
    if (!entity_type) {
      return res.status(400).json({ error: 'entity_type is required' });
    }
    if (entity_type !== DocEntityType.GENERAL && !entity_id) {
      return res.status(400).json({ error: 'entity_id is required for non-general documents' });
    }
    if (entity_id && await documentService.isEntityClosed(entity_type, entity_id)) {
      return res.status(403).json({ error: 'Cannot upload documents to a closed entity' });
    }
    const doc = await documentService.upload(entity_type, entity_id || null, req.file, req.user.id, comment);
    await auditService.log(req.user.id, AuditAction.DOCUMENT_UPLOADED, AuditEntity.DOCUMENT, doc.id, {
      entity_type,
      entity_id,
      filename: doc.filename,
    }, req.ip);
    res.status(201).json(doc);
  } catch (error) {
    next(error);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const existing = await documentService.getById(req.params.id);
    if (await documentService.isEntityClosed(existing.entity_type, existing.entity_id)) {
      return res.status(403).json({ error: 'Cannot modify documents of a closed entity' });
    }
    const doc = await documentService.update(req.params.id, req.body);
    await auditService.log(req.user.id, AuditAction.DOCUMENT_UPDATED, AuditEntity.DOCUMENT, doc.id, {
      comment: req.body.comment,
    }, req.ip);
    res.json(doc);
  } catch (error) {
    next(error);
  }
}

export async function replaceFile(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file provided' });
    }
    const existing = await documentService.getById(req.params.id);
    if (await documentService.isEntityClosed(existing.entity_type, existing.entity_id)) {
      return res.status(403).json({ error: 'Cannot modify documents of a closed entity' });
    }
    const doc = await documentService.replace(req.params.id, req.file, req.body.comment);
    await auditService.log(req.user.id, AuditAction.DOCUMENT_REPLACED, AuditEntity.DOCUMENT, doc.id, {
      filename: doc.filename,
    }, req.ip);
    res.json(doc);
  } catch (error) {
    next(error);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    const existing = await documentService.getById(req.params.id);
    if (await documentService.isEntityClosed(existing.entity_type, existing.entity_id)) {
      return res.status(403).json({ error: 'Cannot modify documents of a closed entity' });
    }
    await auditService.log(req.user.id, AuditAction.DOCUMENT_DELETED, AuditEntity.DOCUMENT, req.params.id, {}, req.ip);
    await documentService.remove(req.params.id);
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
}

export async function getByEntity(req: Request, res: Response, next: NextFunction) {
  try {
    const { entityType, entityId } = req.params;
    const result = await documentService.getByEntity(entityType, entityId, req.query);
    res.json(result);
  } catch (error) {
    next(error);
  }
}
