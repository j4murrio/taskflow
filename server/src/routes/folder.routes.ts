import { Router } from 'express';
import * as folderController from '../controllers/folder.controller';
import { Roles } from '../constants';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();

router.get('/', authenticate, folderController.getAll);
router.post('/', authenticate, authorize(Roles.ADMIN), folderController.create);
router.put('/:id', authenticate, authorize(Roles.ADMIN), folderController.update);
router.delete('/:id', authenticate, authorize(Roles.ADMIN), folderController.remove);
router.post('/assign', authenticate, authorize(Roles.ADMIN), folderController.assignItem);

export default router;
