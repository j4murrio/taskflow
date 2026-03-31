import { Router } from 'express';
import * as authController from '../controllers/auth.controller';
import { Roles } from '../constants';
import { authenticate, authorize } from '../middleware/auth';
import { authLimiter } from '../middleware/rateLimiter';
import { validate } from '../middleware/validate';
import { inviteSchema, loginSchema, registerSchema } from '../schemas/index';

const router = Router();

router.post('/login', authLimiter, validate(loginSchema), authController.login);
router.post('/register', authLimiter, validate(registerSchema), authController.register);
router.post('/refresh', authController.refresh);
router.post('/logout', authenticate, authController.logout);
router.get('/me', authController.me);
router.post(
  '/invite',
  authenticate,
  authorize(Roles.ADMIN),
  validate(inviteSchema),
  authController.invite,
);

export default router;
