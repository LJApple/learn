import { Request, Response } from 'express';
import { User, Conversation, Message } from '../models';
import { asyncHandler, createError } from '../middleware/errorHandler';
import { AuthenticatedRequest, IPaginationQuery } from '../types';

// 获取用户列表（管理员功能）
export const getUsers = asyncHandler(async (req: Request, res: Response) => {
  const { page = 1, limit = 20, search, sortBy = 'createdAt', sortOrder = 'desc' } = req.query as IPaginationQuery & {
    search?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  };

  const skip = (page - 1) * limit;

  // 构建查询条件
  const query: any = {};
  if (search) {
    query.$or = [
      { username: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } }
    ];
  }

  // 构建排序条件
  const sort: any = {};
  sort[sortBy] = sortOrder === 'asc' ? 1 : -1;

  // 获取用户列表
  const [users, total] = await Promise.all([
    User.find(query)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .select('-password'),
    User.countDocuments(query)
  ]);

  res.json({
    success: true,
    data: {
      users,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    }
  });
});

// 获取用户详细信息
export const getUserById = asyncHandler(async (req: Request, res: Response) => {
  const { userId } = req.params;

  const user = await User.findById(userId).select('-password');

  if (!user) {
    throw createError.notFound('用户不存在');
  }

  // 获取用户统计信息
  const [conversationCount, messageCount] = await Promise.all([
    Conversation.countDocuments({ userId }),
    Message.countDocuments({ 
      conversationId: { 
        $in: await Conversation.find({ userId }).distinct('_id') 
      } 
    })
  ]);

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

// 更新用户信息（管理员功能）
export const updateUser = asyncHandler(async (req: Request, res: Response) => {
  const { userId } = req.params;
  const { username, email, avatar, isActive } = req.body;

  // 检查用户名和邮箱是否已被其他用户使用
  if (username || email) {
    const query: any = {
      _id: { $ne: userId }
    };

    if (username && email) {
      query.$or = [{ username }, { email }];
    } else if (username) {
      query.username = username;
    } else if (email) {
      query.email = email;
    }

    const existingUser = await User.findOne(query);

    if (existingUser) {
      if (existingUser.username === username) {
        throw createError.conflict('该用户名已被使用');
      }
      if (existingUser.email === email) {
        throw createError.conflict('该邮箱已被使用');
      }
    }
  }

  // 更新用户信息
  const user = await User.findByIdAndUpdate(
    userId,
    {
      ...(username && { username }),
      ...(email && { email }),
      ...(avatar !== undefined && { avatar }),
      ...(isActive !== undefined && { isActive })
    },
    { new: true, runValidators: true }
  ).select('-password');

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

// 删除用户（管理员功能）
export const deleteUser = asyncHandler(async (req: Request, res: Response) => {
  const { userId } = req.params;

  const user = await User.findById(userId);

  if (!user) {
    throw createError.notFound('用户不存在');
  }

  // 删除用户相关的所有数据
  const conversations = await Conversation.find({ userId });
  const conversationIds = conversations.map(conv => conv._id);
  
  // 删除所有消息
  await Message.deleteMany({ conversationId: { $in: conversationIds } });
  
  // 删除所有对话
  await Conversation.deleteMany({ userId });
  
  // 删除用户
  await User.findByIdAndDelete(userId);

  res.json({
    success: true,
    message: '用户删除成功'
  });
});

// 批量删除用户（管理员功能）
export const batchDeleteUsers = asyncHandler(async (req: Request, res: Response) => {
  const { userIds } = req.body;

  if (!Array.isArray(userIds) || userIds.length === 0) {
    throw createError.badRequest('用户ID列表不能为空');
  }

  // 验证所有用户是否存在
  const users = await User.find({ _id: { $in: userIds } });

  if (users.length !== userIds.length) {
    throw createError.badRequest('部分用户不存在');
  }

  // 删除用户相关的所有数据
  const conversations = await Conversation.find({ userId: { $in: userIds } });
  const conversationIds = conversations.map(conv => conv._id);
  
  // 删除所有消息
  await Message.deleteMany({ conversationId: { $in: conversationIds } });
  
  // 删除所有对话
  await Conversation.deleteMany({ userId: { $in: userIds } });
  
  // 删除用户
  const result = await User.deleteMany({ _id: { $in: userIds } });

  res.json({
    success: true,
    message: `成功删除 ${result.deletedCount} 个用户`,
    data: {
      deletedCount: result.deletedCount
    }
  });
});

// 获取用户活动统计
export const getUserActivity = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;
  const { days = 30 } = req.query;

  const daysNum = parseInt(days as string);
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - daysNum);

  // 获取用户在指定时间段内的活动统计
  const [
    conversationStats,
    messageStats,
    recentConversations,
    recentMessages
  ] = await Promise.all([
    // 对话统计
    Conversation.aggregate([
      {
        $match: {
          userId: userId,
          createdAt: { $gte: startDate }
        }
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: '%Y-%m-%d',
              date: '$createdAt'
            }
          },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]),

    // 消息统计
    Message.aggregate([
      {
        $lookup: {
          from: 'conversations',
          localField: 'conversationId',
          foreignField: '_id',
          as: 'conversation'
        }
      },
      {
        $match: {
          'conversation.userId': userId,
          createdAt: { $gte: startDate },
          role: 'user' // 只统计用户发送的消息
        }
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: '%Y-%m-%d',
              date: '$createdAt'
            }
          },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]),

    // 最近的对话
    Conversation.find({ userId })
      .sort({ updatedAt: -1 })
      .limit(5)
      .populate('lastMessage'),

    // 最近的消息
    Message.find({
      conversationId: {
        $in: await Conversation.find({ userId }).distinct('_id')
      }
    })
      .sort({ createdAt: -1 })
      .limit(10)
      .populate('conversationId', 'title')
  ]);

  res.json({
    success: true,
    data: {
      period: {
        days: daysNum,
        startDate,
        endDate: new Date()
      },
      stats: {
        conversations: conversationStats,
        messages: messageStats
      },
      recent: {
        conversations: recentConversations,
        messages: recentMessages
      }
    }
  });
});

// 导出用户数据
export const exportUserData = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;

  // 获取用户的所有数据
  const [user, conversations, messages] = await Promise.all([
    User.findById(userId).select('-password'),
    Conversation.find({ userId }),
    Message.find({
      conversationId: {
        $in: await Conversation.find({ userId }).distinct('_id')
      }
    }).populate('conversationId', 'title')
  ]);

  if (!user) {
    throw createError.notFound('用户不存在');
  }

  const exportData = {
    user: user.toJSON(),
    conversations: conversations.map(conv => conv.toJSON()),
    messages: messages.map(msg => msg.toJSON()),
    exportedAt: new Date(),
    version: '1.0'
  };

  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', `attachment; filename="user-data-${userId}-${Date.now()}.json"`);

  res.json({
    success: true,
    data: exportData
  });
});

// 获取系统统计信息（管理员功能）
export const getSystemStats = asyncHandler(async (req: Request, res: Response) => {
  const [
    totalUsers,
    activeUsers,
    totalConversations,
    totalMessages,
    todayUsers,
    todayConversations,
    todayMessages
  ] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ isActive: true }),
    Conversation.countDocuments(),
    Message.countDocuments(),
    
    // 今日新增统计
    User.countDocuments({
      createdAt: {
        $gte: new Date(new Date().setHours(0, 0, 0, 0))
      }
    }),
    Conversation.countDocuments({
      createdAt: {
        $gte: new Date(new Date().setHours(0, 0, 0, 0))
      }
    }),
    Message.countDocuments({
      createdAt: {
        $gte: new Date(new Date().setHours(0, 0, 0, 0))
      }
    })
  ]);

  res.json({
    success: true,
    data: {
      users: {
        total: totalUsers,
        active: activeUsers,
        todayNew: todayUsers
      },
      conversations: {
        total: totalConversations,
        todayNew: todayConversations
      },
      messages: {
        total: totalMessages,
        todayNew: todayMessages
      },
      updatedAt: new Date()
    }
  });
});