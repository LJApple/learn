import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from '../models';
import { generateToken, refreshToken } from '../middleware/auth';
import { asyncHandler, createError } from '../middleware/errorHandler';
import { AuthenticatedRequest, IUser, ILoginInput, IRegisterInput, IAuthPayload } from '../types';

// 用户注册
export const register = asyncHandler(async (req: Request<{}, {}, IRegisterInput>, res: Response) => {
  const { username, email, password } = req.body;

  // 检查用户是否已存在
  const existingUser = await User.findOne({
    $or: [{ email }, { username }]
  });

  if (existingUser) {
    if (existingUser.email === email) {
      throw createError.conflict('该邮箱已被注册');
    }
    if (existingUser.username === username) {
      throw createError.conflict('该用户名已被使用');
    }
  }

  // 创建新用户
  const user = new User({
    username,
    email,
    password // 密码会在模型的pre-save中间件中自动加密
  });

  await user.save();

  // 生成JWT令牌
  const token = generateToken({
    userId: (user._id as any).toString(),
    username: user.username,
    email: user.email
  });

  // 返回用户信息（不包含密码）
  const userResponse = user.toJSON();

  res.status(201).json({
    success: true,
    message: '注册成功',
    data: {
      user: userResponse,
      token,
      expiresIn: process.env.JWT_EXPIRES_IN || '7d'
    }
  });
});

// 用户登录
export const login = asyncHandler(async (req: Request<{}, {}, ILoginInput>, res: Response) => {
  const { email, password } = req.body;

  // 查找用户（包含密码字段）
  const user = await User.findOne({ email }).select('+password');

  if (!user) {
    throw createError.unauthorized('邮箱或密码错误');
  }

  // 验证密码
  const isPasswordValid = await user.comparePassword(password);

  if (!isPasswordValid) {
    throw createError.unauthorized('邮箱或密码错误');
  }

  // 更新最后登录时间
  user.lastLoginAt = new Date();
  await user.save();

  // 生成JWT令牌
  const token = generateToken({
    userId: (user._id as any).toString(),
    username: user.username,
    email: user.email
  });

  // 返回用户信息（不包含密码）
  const userResponse = user.toJSON();

  res.json({
    success: true,
    message: '登录成功',
    data: {
      user: userResponse,
      token,
      expiresIn: process.env.JWT_EXPIRES_IN || '7d'
    }
  });
});

// 获取当前用户信息
export const getCurrentUser = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const user = await User.findById(req.user!.id);

  if (!user) {
    throw createError.notFound('用户不存在');
  }

  res.json({
    success: true,
    data: {
      user: user.toJSON()
    }
  });
});

// 更新用户信息
export const updateProfile = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { username, avatar } = req.body;
  const userId = req.user!.id;

  // 检查用户名是否已被其他用户使用
  if (username) {
    const existingUser = await User.findOne({
      username,
      _id: { $ne: userId }
    });

    if (existingUser) {
      throw createError.conflict('该用户名已被使用');
    }
  }

  // 更新用户信息
  const user = await User.findByIdAndUpdate(
    userId,
    {
      ...(username && { username }),
      ...(avatar && { avatar })
    },
    { new: true, runValidators: true }
  );

  if (!user) {
    throw createError.notFound('用户不存在');
  }

  res.json({
    success: true,
    message: '用户信息更新成功',
    data: {
      user: user.toJSON()
    }
  });
});

// 修改密码
export const changePassword = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { currentPassword, newPassword } = req.body;
  const userId = req.user!.id;

  // 查找用户（包含密码字段）
  const user = await User.findById(userId).select('+password');

  if (!user) {
    throw createError.notFound('用户不存在');
  }

  // 验证当前密码
  const isCurrentPasswordValid = await user.comparePassword(currentPassword);

  if (!isCurrentPasswordValid) {
    throw createError.unauthorized('当前密码错误');
  }

  // 更新密码
  user.password = newPassword; // 密码会在模型的pre-save中间件中自动加密
  await user.save();

  res.json({
    success: true,
    message: '密码修改成功'
  });
});

// 刷新令牌
export const refreshAccessToken = asyncHandler(async (req: Request, res: Response) => {
  const { refreshToken: token } = req.body;

  if (!token) {
    throw createError.badRequest('刷新令牌不能为空');
  }

  try {
    // 验证token
    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as IAuthPayload;
    
    // 检查用户是否存在
    const user = await User.findById(decoded.userId);
    if (!user) {
      throw createError.unauthorized('用户不存在');
    }

    // 生成新的token
    const newToken = generateToken({
      userId: (user._id as any).toString(),
      username: user.username,
      email: user.email
    });

    res.json({
      success: true,
      message: '令牌刷新成功',
      data: {
        token: newToken,
        expiresIn: process.env.JWT_EXPIRES_IN || '7d'
      }
    });
  } catch (error) {
    throw createError.unauthorized('刷新令牌无效或已过期');
  }
});

// 用户登出（可选实现，主要用于清理客户端令牌）
export const logout = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  // 在实际应用中，可以在这里实现令牌黑名单机制
  // 或者记录用户登出时间等

  res.json({
    success: true,
    message: '登出成功'
  });
});

// 删除账户
export const deleteAccount = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { password } = req.body;
  const userId = req.user!.id;

  // 查找用户（包含密码字段）
  const user = await User.findById(userId).select('+password');

  if (!user) {
    throw createError.notFound('用户不存在');
  }

  // 验证密码
  const isPasswordValid = await user.comparePassword(password);

  if (!isPasswordValid) {
    throw createError.unauthorized('密码错误');
  }

  // 删除用户相关的所有数据
  const { Conversation, Message } = await import('../models');
  
  // 删除用户的所有对话和消息
  const conversations = await Conversation.find({ userId });
  const conversationIds = conversations.map(conv => conv._id);
  
  await Message.deleteMany({ conversationId: { $in: conversationIds } });
  await Conversation.deleteMany({ userId });
  
  // 删除用户
  await User.findByIdAndDelete(userId);

  res.json({
    success: true,
    message: '账户删除成功'
  });
});

// 获取用户统计信息
export const getUserStats = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;

  const { Conversation, Message } = await import('../models');

  // 获取统计数据
  const [conversationCount, messageCount, user] = await Promise.all([
    Conversation.countDocuments({ userId }),
    Message.countDocuments({ 
      conversationId: { 
        $in: await Conversation.find({ userId }).distinct('_id') 
      } 
    }),
    User.findById(userId)
  ]);

  if (!user) {
    throw createError.notFound('用户不存在');
  }

  res.json({
    success: true,
    data: {
      user: user.toJSON(),
      stats: {
        conversationCount,
        messageCount,
        joinedAt: user.createdAt,
        lastLoginAt: user.lastLoginAt
      }
    }
  });
});