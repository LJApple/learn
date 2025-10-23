import { Request, Response, NextFunction } from 'express';
import { AppError } from './errorHandler';

// 速率限制存储接口
interface RateLimitStore {
  [key: string]: {
    count: number;
    resetTime: number;
  };
}

// 速率限制配置
interface RateLimitConfig {
  windowMs: number; // 时间窗口（毫秒）
  max: number; // 最大请求数
  message?: string; // 自定义错误消息
  keyGenerator?: (req: Request) => string; // 自定义key生成器
  skipSuccessfulRequests?: boolean; // 是否跳过成功请求
  skipFailedRequests?: boolean; // 是否跳过失败请求
}

// 内存存储（生产环境建议使用Redis）
const store: RateLimitStore = {};

// 清理过期记录的定时器
setInterval(() => {
  const now = Date.now();
  Object.keys(store).forEach(key => {
    if (store[key].resetTime < now) {
      delete store[key];
    }
  });
}, 60000); // 每分钟清理一次

// 速率限制中间件工厂函数
export const rateLimit = (config: RateLimitConfig) => {
  const {
    windowMs,
    max,
    message = '请求过于频繁，请稍后再试',
    keyGenerator = (req: Request) => req.ip || 'unknown',
    skipSuccessfulRequests = false,
    skipFailedRequests = false
  } = config;

  return (req: Request, res: Response, next: NextFunction): void => {
    const key = keyGenerator(req);
    const now = Date.now();
    const resetTime = now + windowMs;

    // 获取或创建记录
    if (!store[key] || store[key].resetTime < now) {
      store[key] = {
        count: 0,
        resetTime
      };
    }

    const record = store[key];

    // 检查是否超过限制
    if (record.count >= max) {
      const retryAfter = Math.ceil((record.resetTime - now) / 1000);
      
      res.set({
        'X-RateLimit-Limit': max.toString(),
        'X-RateLimit-Remaining': '0',
        'X-RateLimit-Reset': new Date(record.resetTime).toISOString(),
        'Retry-After': retryAfter.toString()
      });

      throw new AppError(message, 429, 'TOO_MANY_REQUESTS');
    }

    // 增加计数
    record.count++;

    // 设置响应头
    res.set({
      'X-RateLimit-Limit': max.toString(),
      'X-RateLimit-Remaining': (max - record.count).toString(),
      'X-RateLimit-Reset': new Date(record.resetTime).toISOString()
    });

    // 监听响应完成事件
    if (skipSuccessfulRequests || skipFailedRequests) {
      const originalSend = res.send;
      res.send = function(body) {
        const statusCode = res.statusCode;
        const isSuccess = statusCode >= 200 && statusCode < 300;
        const isError = statusCode >= 400;

        // 根据配置决定是否回滚计数
        if ((skipSuccessfulRequests && isSuccess) || (skipFailedRequests && isError)) {
          record.count--;
        }

        return originalSend.call(this, body);
      };
    }

    next();
  };
};

// 预定义的速率限制配置
export const rateLimitConfigs = {
  // 通用API限制
  general: rateLimit({
    windowMs: 15 * 60 * 1000, // 15分钟
    max: 100, // 每15分钟最多100个请求
    message: '请求过于频繁，请15分钟后再试'
  }),

  // 认证相关限制（更严格）
  auth: rateLimit({
    windowMs: 15 * 60 * 1000, // 15分钟
    max: 5, // 每15分钟最多5次登录尝试
    message: '登录尝试过于频繁，请15分钟后再试',
    skipSuccessfulRequests: true // 成功的请求不计入限制
  }),

  // 聊天消息限制
  chat: rateLimit({
    windowMs: 60 * 1000, // 1分钟
    max: 20, // 每分钟最多20条消息
    message: '发送消息过于频繁，请稍后再试',
    keyGenerator: (req: Request) => {
      // 基于用户ID限制，如果没有用户ID则使用IP
      const userId = (req as any).user?.userId;
      return userId || req.ip || 'unknown';
    }
  }),

  // 文件上传限制
  upload: rateLimit({
    windowMs: 60 * 60 * 1000, // 1小时
    max: 10, // 每小时最多10次上传
    message: '文件上传过于频繁，请1小时后再试'
  }),

  // 注册限制
  register: rateLimit({
    windowMs: 15 * 60 * 1000, // 15分钟（而不是1小时）
    max: 10, // 每15分钟最多10次注册（而不是3次）
    message: '注册过于频繁，请15分钟后再试'
  }),

  // 密码重置限制
  passwordReset: rateLimit({
    windowMs: 60 * 60 * 1000, // 1小时
    max: 3, // 每小时最多3次密码重置
    message: '密码重置请求过于频繁，请1小时后再试'
  })
};

// 基于用户的速率限制
export const userRateLimit = (config: Omit<RateLimitConfig, 'keyGenerator'>) => {
  return rateLimit({
    ...config,
    keyGenerator: (req: Request) => {
      const userId = (req as any).user?.userId;
      return userId ? `user:${userId}` : `ip:${req.ip || 'unknown'}`;
    }
  });
};

// 基于IP的速率限制
export const ipRateLimit = (config: Omit<RateLimitConfig, 'keyGenerator'>) => {
  return rateLimit({
    ...config,
    keyGenerator: (req: Request) => `ip:${req.ip || 'unknown'}`
  });
};