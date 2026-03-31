import type { NextFunction, Request, Response } from 'express';
import { AuditAction, AuditEntity, DocEntityType } from '../constants';
import * as auditService from '../services/audit.service';
import * as documentService from '../services/document.service';
import * as machineService from '../services/machine.service';
import * as monitoringService from '../services/monitoring.service';

export async function getAll(req: Request, res: Response, next: NextFunction) {
  try {
    const machines = await machineService.getAll(req.query);
    res.json(machines);
  } catch (error) {
    next(error);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction) {
  try {
    const machine = await machineService.getById(req.params.id);
    res.json(machine);
  } catch (error) {
    next(error);
  }
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const machine = await machineService.create(req.body);
    await auditService.log(
      req.user.id,
      AuditAction.MACHINE_CREATED,
      AuditEntity.MACHINE,
      machine.id,
      { name: machine.name },
      req.ip,
    );
    res.status(201).json(machine);
  } catch (error) {
    next(error);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const machine = await machineService.update(req.params.id, req.body);
    await auditService.log(
      req.user.id,
      AuditAction.MACHINE_UPDATED,
      AuditEntity.MACHINE,
      req.params.id,
      req.body,
      req.ip,
    );
    res.json(machine);
  } catch (error) {
    next(error);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    await machineService.remove(req.params.id);
    await auditService.log(req.user.id, AuditAction.MACHINE_DELETED, AuditEntity.MACHINE, req.params.id, null, req.ip);
    res.json({ message: 'Machine deleted' });
  } catch (error) {
    next(error);
  }
}

// --- Documents ---

export async function getDocuments(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await documentService.getByEntity(DocEntityType.MACHINE, req.params.id, req.query);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function uploadDoc(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'File is required' });
    }
    const doc = await machineService.uploadDocument(req.params.id, req.file, req.user.id);
    await auditService.log(
      req.user.id,
      AuditAction.MACHINE_DOCUMENT_UPLOADED,
      'machine_document',
      doc.id,
      { filename: doc.filename, machineId: req.params.id },
      req.ip,
    );
    res.status(201).json(doc);
  } catch (error) {
    next(error);
  }
}

export async function downloadDoc(req: Request, res: Response, next: NextFunction) {
  try {
    const doc = await machineService.getDocument(req.params.docId);
    res.setHeader('Content-Type', doc.mimetype);
    res.setHeader('Content-Disposition', `inline; filename="${doc.filename}"`);
    res.send(doc.data);
  } catch (error) {
    next(error);
  }
}

export async function deleteDoc(req: Request, res: Response, next: NextFunction) {
  try {
    await machineService.deleteDocument(req.params.docId);
    await auditService.log(
      req.user.id,
      AuditAction.DOCUMENT_DELETED,
      'machine_document',
      req.params.docId,
      null,
      req.ip,
    );
    res.json({ message: 'Document deleted' });
  } catch (error) {
    next(error);
  }
}

// --- Monitoring ---

export async function updateMonitoring(req: Request, res: Response, next: NextFunction) {
  try {
    const machine = await monitoringService.updateMonitoringConfig(req.params.id, req.body);
    await auditService.log(
      req.user.id,
      AuditAction.MACHINE_MONITORING_UPDATED,
      AuditEntity.MACHINE,
      req.params.id,
      req.body,
      req.ip,
    );
    res.json(machine);
  } catch (error) {
    next(error);
  }
}

export async function runCheck(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await monitoringService.runCheck(req.params.id);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function getAllowedCommands(_req: Request, res: Response) {
  res.json({ commands: monitoringService.getAllowedCommands() });
}
