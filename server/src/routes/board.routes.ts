import { Router } from 'express';
import * as boardController from '../controllers/board.controller';
import { Roles } from '../constants';
import { authenticate, authorize } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { boardMemberSchema, boardSchema } from '../schemas/index';

const router = Router();

router.get('/', authenticate, boardController.getAll);
router.get('/:id', authenticate, boardController.getById);
router.post('/', authenticate, authorize(Roles.ADMIN), validate(boardSchema), boardController.create);
router.put('/:id', authenticate, authorize(Roles.ADMIN), validate(boardSchema), boardController.update);
router.delete('/:id', authenticate, authorize(Roles.ADMIN), boardController.remove);
router.post('/:id/close', authenticate, authorize(Roles.ADMIN), boardController.closeBoard);
router.post('/:id/reopen', authenticate, authorize(Roles.ADMIN), boardController.reopenBoard);

// Members
router.get('/:id/members', authenticate, boardController.getMembers);
router.post(
  '/:id/members',
  authenticate,
  authorize(Roles.ADMIN),
  validate(boardMemberSchema),
  boardController.addMember,
);
router.delete(
  '/:id/members/:userId',
  authenticate,
  authorize(Roles.ADMIN),
  boardController.removeMember,
);

export default router;
