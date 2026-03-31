import { Router } from 'express';
import * as machineController from '../controllers/machine.controller';
import { Roles } from '../constants';
import { authenticate, authorize } from '../middleware/auth';
import { uploadDocument } from '../middleware/upload';
import { validate } from '../middleware/validate';
import { machineSchema, machineMonitoringSchema } from '../schemas/index';

const router = Router();

router.get('/', authenticate, machineController.getAll);
router.get('/:id', authenticate, machineController.getById);
router.post(
  '/',
  authenticate,
  authorize(Roles.ADMIN),
  validate(machineSchema),
  machineController.create,
);
router.put('/:id', authenticate, authorize(Roles.ADMIN), machineController.update);
router.delete('/:id', authenticate, authorize(Roles.ADMIN), machineController.remove);

// Monitoring
router.get('/monitoring/commands', authenticate, machineController.getAllowedCommands);
router.put(
  '/:id/monitoring',
  authenticate,
  authorize(Roles.ADMIN),
  validate(machineMonitoringSchema),
  machineController.updateMonitoring,
);
router.post('/:id/monitoring/check', authenticate, authorize(Roles.ADMIN), machineController.runCheck);

// Documents
router.get('/:id/documents', authenticate, machineController.getDocuments);
router.post(
  '/:id/documents',
  authenticate,
  uploadDocument.single('document'),
  machineController.uploadDoc,
);
router.get('/:id/documents/:docId', authenticate, machineController.downloadDoc);
router.delete(
  '/:id/documents/:docId',
  authenticate,
  authorize(Roles.ADMIN),
  machineController.deleteDoc,
);

export default router;
