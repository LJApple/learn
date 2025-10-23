"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getSystemStats = exports.exportUserData = exports.getUserActivity = exports.batchDeleteUsers = exports.deleteUser = exports.updateUser = exports.getUserById = exports.getUsers = void 0;
const models_1 = require("../models");
const errorHandler_1 = require("../middleware/errorHandler");
exports.getUsers = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const { page = 1, limit = 20, search, sortBy = 'createdAt', sortOrder = 'desc' } = req.query;
    const skip = (page - 1) * limit;
    const query = {};
    if (search) {
        query.$or = [
            { username: { $regex: search, $options: 'i' } },
            { email: { $regex: search, $options: 'i' } }
        ];
    }
    const sort = {};
    sort[sortBy] = sortOrder === 'asc' ? 1 : -1;
    const [users, total] = await Promise.all([
        models_1.User.find(query)
            .sort(sort)
            .skip(skip)
            .limit(limit)
            .select('-password'),
        models_1.User.countDocuments(query)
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
exports.getUserById = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const { userId } = req.params;
    const user = await models_1.User.findById(userId).select('-password');
    if (!user) {
        throw errorHandler_1.createError.notFound('用户不存在');
    }
    const [conversationCount, messageCount] = await Promise.all([
        models_1.Conversation.countDocuments({ userId }),
        models_1.Message.countDocuments({
            conversationId: {
                $in: await models_1.Conversation.find({ userId }).distinct('_id')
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
exports.updateUser = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const { userId } = req.params;
    const { username, email, avatar, isActive } = req.body;
    if (username || email) {
        const query = {
            _id: { $ne: userId }
        };
        if (username && email) {
            query.$or = [{ username }, { email }];
        }
        else if (username) {
            query.username = username;
        }
        else if (email) {
            query.email = email;
        }
        const existingUser = await models_1.User.findOne(query);
        if (existingUser) {
            if (existingUser.username === username) {
                throw errorHandler_1.createError.conflict('该用户名已被使用');
            }
            if (existingUser.email === email) {
                throw errorHandler_1.createError.conflict('该邮箱已被使用');
            }
        }
    }
    const user = await models_1.User.findByIdAndUpdate(userId, {
        ...(username && { username }),
        ...(email && { email }),
        ...(avatar !== undefined && { avatar }),
        ...(isActive !== undefined && { isActive })
    }, { new: true, runValidators: true }).select('-password');
    if (!user) {
        throw errorHandler_1.createError.notFound('用户不存在');
    }
    res.json({
        success: true,
        message: '用户信息更新成功',
        data: {
            user: user.toJSON()
        }
    });
});
exports.deleteUser = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const { userId } = req.params;
    const user = await models_1.User.findById(userId);
    if (!user) {
        throw errorHandler_1.createError.notFound('用户不存在');
    }
    const conversations = await models_1.Conversation.find({ userId });
    const conversationIds = conversations.map(conv => conv._id);
    await models_1.Message.deleteMany({ conversationId: { $in: conversationIds } });
    await models_1.Conversation.deleteMany({ userId });
    await models_1.User.findByIdAndDelete(userId);
    res.json({
        success: true,
        message: '用户删除成功'
    });
});
exports.batchDeleteUsers = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const { userIds } = req.body;
    if (!Array.isArray(userIds) || userIds.length === 0) {
        throw errorHandler_1.createError.badRequest('用户ID列表不能为空');
    }
    const users = await models_1.User.find({ _id: { $in: userIds } });
    if (users.length !== userIds.length) {
        throw errorHandler_1.createError.badRequest('部分用户不存在');
    }
    const conversations = await models_1.Conversation.find({ userId: { $in: userIds } });
    const conversationIds = conversations.map(conv => conv._id);
    await models_1.Message.deleteMany({ conversationId: { $in: conversationIds } });
    await models_1.Conversation.deleteMany({ userId: { $in: userIds } });
    const result = await models_1.User.deleteMany({ _id: { $in: userIds } });
    res.json({
        success: true,
        message: `成功删除 ${result.deletedCount} 个用户`,
        data: {
            deletedCount: result.deletedCount
        }
    });
});
exports.getUserActivity = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const userId = req.user.id;
    const { days = 30 } = req.query;
    const daysNum = parseInt(days);
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - daysNum);
    const [conversationStats, messageStats, recentConversations, recentMessages] = await Promise.all([
        models_1.Conversation.aggregate([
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
        models_1.Message.aggregate([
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
                    role: 'user'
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
        models_1.Conversation.find({ userId })
            .sort({ updatedAt: -1 })
            .limit(5)
            .populate('lastMessage'),
        models_1.Message.find({
            conversationId: {
                $in: await models_1.Conversation.find({ userId }).distinct('_id')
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
exports.exportUserData = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const userId = req.user.id;
    const [user, conversations, messages] = await Promise.all([
        models_1.User.findById(userId).select('-password'),
        models_1.Conversation.find({ userId }),
        models_1.Message.find({
            conversationId: {
                $in: await models_1.Conversation.find({ userId }).distinct('_id')
            }
        }).populate('conversationId', 'title')
    ]);
    if (!user) {
        throw errorHandler_1.createError.notFound('用户不存在');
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
exports.getSystemStats = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const [totalUsers, activeUsers, totalConversations, totalMessages, todayUsers, todayConversations, todayMessages] = await Promise.all([
        models_1.User.countDocuments(),
        models_1.User.countDocuments({ isActive: true }),
        models_1.Conversation.countDocuments(),
        models_1.Message.countDocuments(),
        models_1.User.countDocuments({
            createdAt: {
                $gte: new Date(new Date().setHours(0, 0, 0, 0))
            }
        }),
        models_1.Conversation.countDocuments({
            createdAt: {
                $gte: new Date(new Date().setHours(0, 0, 0, 0))
            }
        }),
        models_1.Message.countDocuments({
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
//# sourceMappingURL=userController.js.map