import { Router } from 'express';
import * as authController from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { loginLimiter } from '../middleware/rateLimiters.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { loginBody } from '../validation/schemas.js';

export const authRouter = Router();

authRouter.post(
  '/login',
  loginLimiter,
  validate({ body: loginBody }),
  asyncHandler(authController.login)
);
authRouter.post('/logout', authController.logout);
// Public. Empty unless SHOW_DEMO_ACCOUNTS=true on the server.
authRouter.get('/demo-accounts', asyncHandler(authController.demoAccounts));
authRouter.get('/me', authenticate, asyncHandler(authController.me));
