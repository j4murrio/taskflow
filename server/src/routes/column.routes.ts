import { Router } from 'express';
import * as columnController from '../controllers/column.controller';
import { Roles } from '../constants';
import { authenticate, authorize } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { columnSchema, reorderColumnsSchema } from '../schemas/index';

const router = Router();

router.get('/board/:boardId', authenticate, columnController.getByBoard);
router.post(
  '/board/:boardId',
  authenticate,
  authorize(Roles.ADMIN),
  validate(columnSchema),
  columnController.create,
);
router.put(
  '/board/:boardId/reorder',
  authenticate,
  authorize(Roles.ADMIN),
  validate(reorderColumnsSchema),
  columnController.reorder,
);
router.put('/:id', authenticate, authorize(Roles.ADMIN), columnController.update);
router.delete('/:id', authenticate, authorize(Roles.ADMIN), columnController.remove);

export default router;
