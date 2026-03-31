import { Router } from 'express';
import * as timeTrackingController from '../controllers/time-tracking.controller';
import { authenticate } from '../middleware/auth';

const router = Router();

// All routes require authentication
router.get('/status', authenticate, timeTrackingController.getStatus);
router.post('/clock-in', authenticate, timeTrackingController.clockIn);
router.post('/clock-out', authenticate, timeTrackingController.clockOut);
router.get('/entries', authenticate, timeTrackingController.getEntries);
router.get('/summary', authenticate, timeTrackingController.getSummary);
router.get('/report/export', authenticate, timeTrackingController.exportReport);
router.get('/report', authenticate, timeTrackingController.getReport);
router.post('/entries', authenticate, timeTrackingController.createEntry);
router.put('/entries/:id', authenticate, timeTrackingController.updateEntry);
router.delete('/entries/:id', authenticate, timeTrackingController.deleteEntry);

export default router;
