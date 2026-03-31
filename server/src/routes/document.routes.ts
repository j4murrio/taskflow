import { Router } from 'express';
import * as documentController from '../controllers/document.controller';
import { authenticate } from '../middleware/auth';
import { uploadDocument } from '../middleware/upload';

const router = Router();

router.get('/', authenticate, documentController.getAll);
router.get('/entity/:entityType/:entityId', authenticate, documentController.getByEntity);
router.get('/:id', authenticate, documentController.getById);
router.get('/:id/download', authenticate, documentController.download);
router.post(
  '/',
  authenticate,
  uploadDocument.single('document'),
  documentController.upload,
);
router.put('/:id', authenticate, documentController.update);
router.put(
  '/:id/replace',
  authenticate,
  uploadDocument.single('document'),
  documentController.replaceFile,
);
router.delete('/:id', authenticate, documentController.remove);

export default router;
