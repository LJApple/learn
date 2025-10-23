import { Request, Response, NextFunction } from 'express';
import { IApiError, IApiResponse } from '../types';

// 自定义错误类
export class AppError extends Error {
  public statusCode: number;
  public code?: string;
  public isOperational: boolean;

  constructor(message: string, statusCode: number, code?: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }
}

// 404错误处理中间件
export const notFound = (req: Request, res: Response, next: NextFunction): void => {
  const error = new AppError(`路径 ${req.originalUrl} 未找到`, 404, 'NOT_FOUND');
  next(error);
};

// 全局错误处理中间件
export const errorHandler = (
  error: Error | AppError,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  let statusCode = 500;
  let message = '服务器内部错误';
  let code = 'INTERNAL_ERROR';

  // 处理自定义错误
  if (error instanceof AppError) {
    statusCode = error.statusCode;
    message = error.message;
    code = error.code || 'APP_ERROR';
  }
  // 处理MongoDB错误
  else if (error.name === 'ValidationError') {
    statusCode = 400;
    message = '数据验证失败';
    code = 'VALIDATION_ERROR';
    
    // 提取具体的验证错误信息
    const validationErrors = Object.values((error as any).errors).map(
      (err: any) => err.message
    );
    message = validationErrors.join(', ');
  }
  // 处理MongoDB重复键错误
  else if (error.name === 'MongoServerError' && (error as any).code === 11000) {
    statusCode = 400;
    message = '数据已存在';
    code = 'DUPLICATE_ERROR';
    
    // 提取重复的字段信息
    const field = Object.keys((error as any).keyPattern)[0];
    message = `${field} 已存在`;
  }
  // 处理MongoDB CastError
  else if (error.name === 'CastError') {
    statusCode = 400;
    message = '无效的ID格式';
    code = 'INVALID_ID';
  }
  // 处理JWT错误
  else if (error.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'token无效';
    code = 'INVALID_TOKEN';
  }
  else if (error.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'token已过期';
    code = 'TOKEN_EXPIRED';
  }
  // 处理Multer文件上传错误
  else if (error.name === 'MulterError') {
    statusCode = 400;
    code = 'FILE_UPLOAD_ERROR';
    
    switch ((error as any).code) {
      case 'LIMIT_FILE_SIZE':
        message = '文件大小超出限制';
        break;
      case 'LIMIT_FILE_COUNT':
        message = '文件数量超出限制';
        break;
      case 'LIMIT_UNEXPECTED_FILE':
        message = '意外的文件字段';
        break;
      default:
        message = '文件上传失败';
    }
  }

  // 记录错误日志
  if (statusCode >= 500) {
    console.error('服务器错误:', {
      message: error.message,
      stack: error.stack,
      url: req.originalUrl,
      method: req.method,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      timestamp: new Date().toISOString()
    });
  } else {
    console.warn('客户端错误:', {
      message: error.message,
      url: req.originalUrl,
      method: req.method,
      ip: req.ip,
      timestamp: new Date().toISOString()
    });
  }

  // 构建错误响应
  const errorResponse: IApiResponse = {
    success: false,
    error: message,
    ...(code && { code })
  };

  // 在开发环境下返回错误堆栈
  if (process.env.NODE_ENV === 'development') {
    errorResponse.stack = error.stack;
  }

  res.status(statusCode).json(errorResponse);
};

// 异步错误捕获包装器
export const asyncHandler = (fn: Function) => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

// 常用错误创建函数
export const createError = {
  badRequest: (message: string = '请求参数错误', code?: string) => 
    new AppError(message, 400, code),
  
  unauthorized: (message: string = '未授权访问', code?: string) => 
    new AppError(message, 401, code),
  
  forbidden: (message: string = '禁止访问', code?: string) => 
    new AppError(message, 403, code),
  
  notFound: (message: string = '资源未找到', code?: string) => 
    new AppError(message, 404, code),
  
  conflict: (message: string = '资源冲突', code?: string) => 
    new AppError(message, 409, code),
  
  tooManyRequests: (message: string = '请求过于频繁', code?: string) => 
    new AppError(message, 429, code),
  
  internal: (message: string = '服务器内部错误', code?: string) => 
    new AppError(message, 500, code)
};