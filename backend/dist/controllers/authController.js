"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.getUserStats = exports.deleteAccount = exports.logout = exports.refreshAccessToken = exports.changePassword = exports.updateProfile = exports.getCurrentUser = exports.login = exports.register = void 0;
const models_1 = require("../models");
const auth_1 = require("../middleware/auth");
const errorHandler_1 = require("../middleware/errorHandler");
exports.register = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const { username, email, password } = req.body;
    const existingUser = await models_1.User.findOne({
        $or: [{ email }, { username }]
    });
    if (existingUser) {
        if (existingUser.email === email) {
            throw errorHandler_1.createError.conflict('该邮箱已被注册');
        }
        if (existingUser.username === username) {
            throw errorHandler_1.createError.conflict('该用户名已被使用');
        }
    }
    const user = new models_1.User({
        username,
        email,
        password
    });
    await user.save();
    const token = (0, auth_1.generateToken)(user._id.toString());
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
exports.login = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const { email, password } = req.body;
    const user = await models_1.User.findOne({ email }).select('+password');
    if (!user) {
        throw errorHandler_1.createError.unauthorized('邮箱或密码错误');
    }
    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
        throw errorHandler_1.createError.unauthorized('邮箱或密码错误');
    }
    user.lastLoginAt = new Date();
    await user.save();
    const token = (0, auth_1.generateToken)(user._id.toString());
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
exports.getCurrentUser = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const user = await models_1.User.findById(req.user.id);
    if (!user) {
        throw errorHandler_1.createError.notFound('用户不存在');
    }
    res.json({
        success: true,
        data: {
            user: user.toJSON()
        }
    });
});
exports.updateProfile = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const { username, avatar } = req.body;
    const userId = req.user.id;
    if (username) {
        const existingUser = await models_1.User.findOne({
            username,
            _id: { $ne: userId }
        });
        if (existingUser) {
            throw errorHandler_1.createError.conflict('该用户名已被使用');
        }
    }
    const user = await models_1.User.findByIdAndUpdate(userId, {
        ...(username && { username }),
        ...(avatar && { avatar })
    }, { new: true, runValidators: true });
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
exports.changePassword = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const { currentPassword, newPassword } = req.body;
    const userId = req.user.id;
    const user = await models_1.User.findById(userId).select('+password');
    if (!user) {
        throw errorHandler_1.createError.notFound('用户不存在');
    }
    const isCurrentPasswordValid = await user.comparePassword(currentPassword);
    if (!isCurrentPasswordValid) {
        throw errorHandler_1.createError.unauthorized('当前密码错误');
    }
    user.password = newPassword;
    await user.save();
    res.json({
        success: true,
        message: '密码修改成功'
    });
});
exports.refreshAccessToken = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const { refreshToken: token } = req.body;
    if (!token) {
        throw errorHandler_1.createError.badRequest('刷新令牌不能为空');
    }
    try {
        const newToken = await (0, auth_1.refreshToken)(token);
        res.json({
            success: true,
            message: '令牌刷新成功',
            data: {
                token: newToken,
                expiresIn: process.env.JWT_EXPIRES_IN || '7d'
            }
        });
    }
    catch (error) {
        throw errorHandler_1.createError.unauthorized('刷新令牌无效或已过期');
    }
});
exports.logout = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    res.json({
        success: true,
        message: '登出成功'
    });
});
exports.deleteAccount = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const { password } = req.body;
    const userId = req.user.id;
    const user = await models_1.User.findById(userId).select('+password');
    if (!user) {
        throw errorHandler_1.createError.notFound('用户不存在');
    }
    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
        throw errorHandler_1.createError.unauthorized('密码错误');
    }
    const { Conversation, Message } = await Promise.resolve().then(() => __importStar(require('../models')));
    const conversations = await Conversation.find({ userId });
    const conversationIds = conversations.map(conv => conv._id);
    await Message.deleteMany({ conversationId: { $in: conversationIds } });
    await Conversation.deleteMany({ userId });
    await models_1.User.findByIdAndDelete(userId);
    res.json({
        success: true,
        message: '账户删除成功'
    });
});
exports.getUserStats = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const userId = req.user.id;
    const { Conversation, Message } = await Promise.resolve().then(() => __importStar(require('../models')));
    const [conversationCount, messageCount, user] = await Promise.all([
        Conversation.countDocuments({ userId }),
        Message.countDocuments({
            conversationId: {
                $in: await Conversation.find({ userId }).distinct('_id')
            }
        }),
        models_1.User.findById(userId)
    ]);
    if (!user) {
        throw errorHandler_1.createError.notFound('用户不存在');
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
//# sourceMappingURL=authController.js.map