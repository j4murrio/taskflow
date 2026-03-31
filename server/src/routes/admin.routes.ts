import { Router } from 'express';
import * as adminController from '../controllers/admin.controller';
import { Roles } from '../constants';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();

router.get('/audit-logs/export', authenticate, authorize(Roles.ADMIN), adminController.exportAuditLogs);
router.get('/audit-logs', authenticate, authorize(Roles.ADMIN), adminController.getAuditLogs);
router.get('/audit-reports', authenticate, authorize(Roles.ADMIN), adminController.getAuditReports);
router.get('/email-templates', authenticate, authorize(Roles.ADMIN), adminController.getEmailTemplates);
router.put(
  '/email-templates/:id',
  authenticate,
  authorize(Roles.ADMIN),
  adminController.updateEmailTemplate,
);
router.post('/email/test', authenticate, authorize(Roles.ADMIN), adminController.sendTestEmail);
router.get('/dashboard', authenticate, adminController.getDashboard);
router.get('/modules', authenticate, adminController.getModules);
router.put('/modules', authenticate, authorize(Roles.ADMIN), adminController.updateModules);
router.get('/settings/:key', authenticate, authorize(Roles.ADMIN), adminController.getSettings);
router.put('/settings/:key', authenticate, authorize(Roles.ADMIN), adminController.updateSettings);
router.post('/seed-mock-data', authenticate, authorize(Roles.ADMIN), adminController.seedMockData);

export default router;
