import { Router } from 'express';
import { apiLimiter } from '../middleware/rateLimiter';
import { requireModule } from '../middleware/moduleAccess';
import adminRoutes from './admin.routes';
import applicationRoutes from './application.routes';
import auditReportRoutes from './audit-report.routes';
import authRoutes from './auth.routes';
import boardRoutes from './board.routes';
import columnRoutes from './column.routes';
import companyRoutes from './company.routes';
import documentRoutes from './document.routes';
import exportRoutes from './export.routes';
import folderRoutes from './folder.routes';
import machineRoutes from './machine.routes';
import notificationRoutes from './notification.routes';
import taskRoutes from './task.routes';
import timeTrackingRoutes from './time-tracking.routes';
import userRoutes from './user.routes';

const router = Router();

router.use(apiLimiter);

// Core routes (no module gate)
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/admin', adminRoutes);
router.use('/export', exportRoutes);
router.use('/folders', folderRoutes);

// Module-gated routes
router.use('/boards', requireModule('boards'), boardRoutes);
router.use('/columns', requireModule('boards'), columnRoutes);
router.use('/tasks', requireModule('boards'), taskRoutes);
router.use('/applications', requireModule('applications'), applicationRoutes);
router.use('/notifications', requireModule('notifications'), notificationRoutes);
router.use('/companies', requireModule('companies'), companyRoutes);
router.use('/documents', requireModule('documents'), documentRoutes);
router.use('/machines', requireModule('machines'), machineRoutes);
router.use('/audits', requireModule('audits'), auditReportRoutes);
router.use('/time-tracking', requireModule('time_tracking'), timeTrackingRoutes);

export default router;
