import { Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { User } from '../models';
import { AuthenticatedRequest, IAuthPayload, IApiError } from '../types';

// JWT认证中间件
export const authenticate = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    // 从请求头获取token
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      const error: IApiError = {
        message: '未提供认证token',
        status: 401,
        code: 'NO_TOKEN'
      };
      res.status(401).json({
        success: false,
        error: error.message,
        code: error.code
      });
      return;
    }

    const token = authHeader.substring(7); // 移除 'Bearer ' 前缀

    // 验证token
    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as IAuthPayload;
    
    // 检查用户是否存在
    const user = await User.findById(decoded.userId);
    if (!user) {
      const error: IApiError = {
        message: '用户不存在',
        status: 401,
        code: 'USER_NOT_FOUND'
      };
      res.status(401).json({
        success: false,
        error: error.message,
        code: error.code
      });
      return;
    }

    // 将用户信息添加到请求对象
    req.user = {
      userId: (user._id as any).toString(),
      username: user.username,
      email: user.email
    };

    next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      res.status(401).json({
        success: false,
        error: 'token无效',
        code: 'INVALID_TOKEN'
      });
      return;
    }

    if (error instanceof jwt.TokenExpiredError) {
      res.status(401).json({
        success: false,
        error: 'token已过期',
        code: 'TOKEN_EXPIRED'
      });
      return;
    }

    console.error('认证中间件错误:', error);
    res.status(500).json({
      success: false,
      error: '认证失败',
      code: 'AUTH_ERROR'
    });
  }
};

// 可选认证中间件（用于某些可以匿名访问的接口）
export const optionalAuth = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      // 没有token，继续执行但不设置用户信息
      next();
      return;
    }

    const token = authHeader.substring(7);
    
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET!) as IAuthPayload;
      const user = await User.findById(decoded.userId);
      
      if (user) {
        req.user = {
          userId: (user._id as any).toString(),
          username: user.username,
          email: user.email
        };
      }
    } catch (tokenError) {
      // token无效，但不阻止请求继续
      console.warn('可选认证中token无效:', tokenError);
    }

    next();
  } catch (error) {
    console.error('可选认证中间件错误:', error);
    next(); // 即使出错也继续执行
  }
};

// 生成JWT token
export const generateToken = (payload: {
  userId: string;
  username: string;
  email: string;
}): string => {
  return jwt.sign(
    payload,
    process.env.JWT_SECRET!,
    {
      expiresIn: process.env.JWT_EXPIRES_IN || '7d',
      issuer: 'deepseek-chat-api',
      audience: 'deepseek-chat-client'
    } as jwt.SignOptions
  );
};

// 验证token（不需要数据库查询）
export const verifyToken = (token: string): IAuthPayload => {
  return jwt.verify(token, process.env.JWT_SECRET!) as IAuthPayload;
};

// 刷新token
export const refreshToken = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: '未认证的用户',
        code: 'UNAUTHENTICATED'
      });
      return;
    }

    // 生成新的token
    const newToken = generateToken({
      userId: req.user.userId,
      username: req.user.username,
      email: req.user.email
    });

    res.json({
      success: true,
      data: {
        token: newToken,
        expiresIn: process.env.JWT_EXPIRES_IN || '7d'
      }
    });
  } catch (error) {
    console.error('刷新token错误:', error);
    res.status(500).json({
      success: false,
      error: '刷新token失败',
      code: 'REFRESH_ERROR'
    });
  }
};