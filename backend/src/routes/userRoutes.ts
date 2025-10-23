import { Router } from 'express';
import { userController } from '../controllers';
import { authenticate } from '../middleware/auth';
import { validate, validationSchemas, validatePagination } from '../middleware/validation';
import { rateLimit, rateLimitConfigs } from '../middleware/rateLimit';

const router = Router();

// 所有用户路由都需要认证
router.use(authenticate);

// 获取用户活动统计（当前用户）
router.get(
  '/activity',
  userController.getUserActivity
);

// 导出用户数据（当前用户）
router.get(
  '/export',
  rateLimitConfigs.general,
  userController.exportUserData
);

// 以下是管理员功能路由（在实际应用中需要添加管理员权限验证中间件）

// 获取用户列表（管理员功能）
router.get(
  '/',
  validatePagination,
  userController.getUsers
);

// 获取用户详细信息（管理员功能）
router.get(
  '/:userId',
  validate(validationSchemas.getUserById),
  userController.getUserById
);

// 更新用户信息（管理员功能）
router.put(
  '/:userId',
  rateLimitConfigs.general,
  validate(validationSchemas.updateUser),
  userController.updateUser
);

// 删除用户（管理员功能）
router.delete(
  '/:userId',
  rateLimitConfigs.general,
  validate(validationSchemas.deleteUser),
  userController.deleteUser
);

// 批量删除用户（管理员功能）
router.post(
  '/batch/delete',
  rateLimitConfigs.general,
  validate(validationSchemas.batchDeleteUsers),
  userController.batchDeleteUsers
);

// 获取系统统计信息（管理员功能）
router.get(
  '/admin/stats',
  userController.getSystemStats
);

export default router;