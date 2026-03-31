import { Router } from 'express';
import * as userController from '../controllers/user.controller';
import { Roles } from '../constants';
import { authenticate, authorize } from '../middleware/auth';
import { upload } from '../middleware/upload';
import { validate } from '../middleware/validate';
import { adminResetPasswordSchema, changePasswordSchema, updateProfileSchema, updateUserSchema } from '../schemas/index';

const router = Router();

// Public unsubscribe route (no auth, uses token)
router.get('/unsubscribe', userController.unsubscribe);

// Profile routes (authenticated user)
router.get('/profile', authenticate, (req, res, next) => {
  req.params.id = req.user.id;
  userController.getById(req, res, next);
});
router.put('/profile', authenticate, validate(updateProfileSchema), userController.updateProfile);
router.get('/profile/notification-preferences', authenticate, userController.getNotificationPreferences);
router.put(
  '/profile/password',
  authenticate,
  validate(changePasswordSchema),
  userController.changePassword,
);
router.put('/profile/avatar', authenticate, upload.single('avatar'), userController.uploadAvatar);

// Admin routes
router.get('/', authenticate, authorize(Roles.ADMIN), userController.getAll);
router.get('/:id', authenticate, authorize(Roles.ADMIN), userController.getById);
router.get('/:id/avatar', userController.getAvatar);
router.put(
  '/:id',
  authenticate,
  authorize(Roles.ADMIN),
  validate(updateUserSchema),
  userController.update,
);
router.put(
  '/:id/password',
  authenticate,
  authorize(Roles.ADMIN),
  validate(adminResetPasswordSchema),
  userController.adminResetPassword,
);
router.delete('/:id', authenticate, authorize(Roles.ADMIN), userController.deactivate);

export default router;
