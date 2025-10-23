import { Router, Request, Response } from 'express';
import { asyncHandler } from '../middleware/errorHandler';
import { healthCheckServices } from '../services/init';
import { checkAIHealth } from '../services/aiService';
import { databaseService } from '../services/database';

const router = Router();

// 基础健康检查
router.get('/ping', (req, res) => {
  res.json({
    success: true,
    message: 'pong',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// 详细健康检查
router.get('/health', asyncHandler(async (req: Request, res: Response) => {
  const health = await healthCheckServices();
  
  const status = health.overall === 'healthy' ? 200 : 503;
  
  res.status(status).json({
    success: health.overall === 'healthy',
    status: health.overall,
    timestamp: new Date().toISOString(),
    services: {
      database: health.database,
      ai: health.ai
    },
    system: {
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      version: process.version,
      platform: process.platform
    }
  });
}));

// 数据库健康检查
router.get('/health/database', asyncHandler(async (req: Request, res: Response) => {
  const dbHealth = await databaseService.healthCheck();
  
  const status = dbHealth.status === 'healthy' ? 200 : 503;
  
  res.status(status).json({
    success: dbHealth.status === 'healthy',
    service: 'database',
    status: dbHealth.status,
    details: dbHealth,
    timestamp: new Date().toISOString()
  });
}));

// AI服务健康检查
router.get('/health/ai', asyncHandler(async (req: Request, res: Response) => {
  const aiHealth = await checkAIHealth();
  
  const status = aiHealth.status === 'healthy' ? 200 : 503;
  
  res.status(status).json({
    success: aiHealth.status === 'healthy',
    service: 'ai',
    status: aiHealth.status,
    details: aiHealth.details,
    timestamp: new Date().toISOString()
  });
}));

// 系统信息
router.get('/info', (req, res) => {
  res.json({
    success: true,
    data: {
      name: 'DeepSeek Chat Backend',
      version: '1.0.0',
      environment: process.env.NODE_ENV || 'development',
      node: {
        version: process.version,
        platform: process.platform,
        arch: process.arch
      },
      memory: process.memoryUsage(),
      uptime: process.uptime(),
      timestamp: new Date().toISOString()
    }
  });
});

// 准备就绪检查（用于容器编排）
router.get('/ready', asyncHandler(async (req: Request, res: Response) => {
  try {
    // 检查关键服务是否就绪
    const [dbHealth, aiHealth] = await Promise.all([
      databaseService.healthCheck(),
      checkAIHealth()
    ]);

    const isReady = dbHealth.status === 'healthy' && aiHealth.status === 'healthy';

    if (isReady) {
      res.json({
        success: true,
        status: 'ready',
        message: '服务已就绪',
        timestamp: new Date().toISOString()
      });
    } else {
      res.status(503).json({
        success: false,
        status: 'not_ready',
        message: '服务未就绪',
        details: {
          database: dbHealth.status,
          ai: aiHealth.status
        },
        timestamp: new Date().toISOString()
      });
    }
  } catch (error) {
    res.status(503).json({
      success: false,
      status: 'error',
      message: '健康检查失败',
      error: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date().toISOString()
    });
  }
}));

// 存活检查（用于容器编排）
router.get('/live', (req, res) => {
  res.json({
    success: true,
    status: 'alive',
    message: '服务运行中',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

export default router;