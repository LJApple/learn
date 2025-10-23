import { Router } from 'express';
import { authController } from '../controllers';
import { authenticate } from '../middleware/auth';
import { validate, validationSchemas } from '../middleware/validation';
import { rateLimit, rateLimitConfigs } from '../middleware/rateLimit';

const router = Router();

// 用户注册
router.post(
  '/register',
  rateLimitConfigs.register,
  validate(validationSchemas.register),
  authController.register
);

// 用户登录
router.post(
  '/login',
  rateLimitConfigs.auth,
  validate(validationSchemas.login),
  authController.login
);

// 刷新访问令牌
router.post(
  '/refresh',
  rateLimitConfigs.auth,
  authController.refreshAccessToken
);

// 获取当前用户信息（需要认证）
router.get(
  '/me',
  authenticate,
  authController.getCurrentUser
);

// 更新用户资料（需要认证）
router.put(
  '/profile',
  authenticate,
  rateLimitConfigs.general,
  validate(validationSchemas.updateProfile),
  authController.updateProfile
);

// 修改密码（需要认证）
router.put(
  '/password',
  authenticate,
  rateLimitConfigs.passwordReset,
  validate(validationSchemas.changePassword),
  authController.changePassword
);

// 用户登出（需要认证）
router.post(
  '/logout',
  authenticate,
  authController.logout
);

// 删除账户（需要认证）
router.delete(
  '/account',
  authenticate,
  rateLimitConfigs.general,
  validate(validationSchemas.deleteAccount),
  authController.deleteAccount
);

// 获取用户统计信息（需要认证）
router.get(
  '/stats',
  authenticate,
  authController.getUserStats
);

export default router;