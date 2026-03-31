import { Router } from 'express';
import * as auditReportController from '../controllers/audit-report.controller';
import { authenticate } from '../middleware/auth';

const router = Router();

router.post('/', authenticate, auditReportController.create);
router.get('/', authenticate, auditReportController.getAll);
router.get('/boards-in-range', authenticate, auditReportController.getBoardsInRange);
router.get('/:id', authenticate, auditReportController.getById);
router.get('/:id/download-all', authenticate, auditReportController.downloadAll);
router.delete('/:id', authenticate, auditReportController.remove);

export default router;
