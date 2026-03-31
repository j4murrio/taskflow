import { Router } from 'express';
import * as exportController from '../controllers/export.controller';
import { authenticate } from '../middleware/auth';

const router = Router();

router.get('/board/:boardId', authenticate, exportController.exportBoard);
router.get('/machines', authenticate, exportController.exportMachines);
router.get('/companies', authenticate, exportController.exportCompanies);
router.get('/applications', authenticate, exportController.exportApplications);

export default router;
