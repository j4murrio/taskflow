import { Router } from 'express';
import * as companyController from '../controllers/company.controller';
import * as companyDocController from '../controllers/company-document.controller';
import { Roles } from '../constants';
import { authenticate, authorize } from '../middleware/auth';
import { uploadDocument } from '../middleware/upload';
import { validate } from '../middleware/validate';
import { companySchema } from '../schemas/index';

const router = Router();

router.get('/', authenticate, companyController.getAll);
router.get('/:id', authenticate, companyController.getById);
router.get('/:id/stats', authenticate, companyController.getStats);
router.post(
  '/',
  authenticate,
  authorize(Roles.ADMIN),
  validate(companySchema),
  companyController.create,
);
router.put('/:id', authenticate, authorize(Roles.ADMIN), companyController.update);
router.delete('/:id', authenticate, authorize(Roles.ADMIN), companyController.remove);

// Documents
router.get('/:id/documents', authenticate, companyDocController.getByCompany);
router.post('/:id/documents', authenticate, authorize(Roles.ADMIN), uploadDocument.single('file'), companyDocController.upload);
router.get('/:id/documents/:docId/download', authenticate, companyDocController.download);
router.delete('/:id/documents/:docId', authenticate, authorize(Roles.ADMIN), companyDocController.remove);

export default router;
