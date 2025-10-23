import { Router } from 'express';
import authRoutes from './authRoutes';
import chatRoutes from './chatRoutes';
import userRoutes from './userRoutes';
import healthRoutes from './healthRoutes';

// 创建主路由器
const router = Router();

// API版本前缀
const API_VERSION = '/api/v1';

// 健康检查路由（不需要版本前缀）
router.use('/health', healthRoutes);

// API路由（带版本前缀）
router.use(`${API_VERSION}/auth`, authRoutes);
router.use(`${API_VERSION}/chat`, chatRoutes);
router.use(`${API_VERSION}/users`, userRoutes);

// API根路径信息
router.get(API_VERSION, (req, res) => {
  res.json({
    success: true,
    message: 'DeepSeek Chat API',
    version: 'v1',
    timestamp: new Date().toISOString(),
    endpoints: {
      auth: `${API_VERSION}/auth`,
      chat: `${API_VERSION}/chat`,
      users: `${API_VERSION}/users`,
      health: '/health'
    },
    documentation: {
      swagger: `${API_VERSION}/docs`,
      postman: `${API_VERSION}/postman`
    }
  });
});

// 根路径重定向到API信息
router.get('/', (req, res) => {
  res.redirect(API_VERSION);
});

// 404处理（放在最后）
router.use((req, res) => {
  res.status(404).json({
    success: false,
    message: '接口不存在',
    path: req.originalUrl,
    method: req.method,
    timestamp: new Date().toISOString()
  });
});

export default router;