import { Router } from 'express';
import * as applicationController from '../controllers/application.controller';
import * as appDocController from '../controllers/application-document.controller';
import { Roles } from '../constants';
import { authenticate, authorize } from '../middleware/auth';
import { uploadDocument } from '../middleware/upload';
import { validate } from '../middleware/validate';
import { applicationSchema } from '../schemas/index';

const router = Router();

router.get('/', authenticate, applicationController.getAll);
router.get('/board/:boardId', authenticate, applicationController.getByBoard);
router.get('/:id', authenticate, applicationController.getById);
router.get('/:id/stats', authenticate, applicationController.getStats);
router.post(
  '/board/:boardId',
  authenticate,
  authorize(Roles.ADMIN),
  validate(applicationSchema),
  applicationController.create,
);
router.put('/:id', authenticate, authorize(Roles.ADMIN), applicationController.update);
router.delete('/:id', authenticate, authorize(Roles.ADMIN), applicationController.remove);

// Documents
router.get('/:id/documents', authenticate, appDocController.getByApplication);
router.post('/:id/documents', authenticate, authorize(Roles.ADMIN), uploadDocument.single('file'), appDocController.upload);
router.get('/:id/documents/:docId/download', authenticate, appDocController.download);
router.delete('/:id/documents/:docId', authenticate, authorize(Roles.ADMIN), appDocController.remove);

export default router;
