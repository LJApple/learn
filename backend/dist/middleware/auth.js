"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.refreshToken = exports.verifyToken = exports.generateToken = exports.optionalAuth = exports.authenticate = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const models_1 = require("../models");
const authenticate = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            const error = {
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
        const token = authHeader.substring(7);
        const decoded = jsonwebtoken_1.default.verify(token, process.env.JWT_SECRET);
        const user = await models_1.User.findById(decoded.userId);
        if (!user) {
            const error = {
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
        req.user = {
            userId: user._id.toString(),
            username: user.username,
            email: user.email
        };
        next();
    }
    catch (error) {
        if (error instanceof jsonwebtoken_1.default.JsonWebTokenError) {
            res.status(401).json({
                success: false,
                error: 'token无效',
                code: 'INVALID_TOKEN'
            });
            return;
        }
        if (error instanceof jsonwebtoken_1.default.TokenExpiredError) {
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
exports.authenticate = authenticate;
const optionalAuth = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            next();
            return;
        }
        const token = authHeader.substring(7);
        try {
            const decoded = jsonwebtoken_1.default.verify(token, process.env.JWT_SECRET);
            const user = await models_1.User.findById(decoded.userId);
            if (user) {
                req.user = {
                    userId: user._id.toString(),
                    username: user.username,
                    email: user.email
                };
            }
        }
        catch (tokenError) {
            console.warn('可选认证中token无效:', tokenError);
        }
        next();
    }
    catch (error) {
        console.error('可选认证中间件错误:', error);
        next();
    }
};
exports.optionalAuth = optionalAuth;
const generateToken = (payload) => {
    return jsonwebtoken_1.default.sign(payload, process.env.JWT_SECRET, {
        expiresIn: process.env.JWT_EXPIRES_IN || '7d',
        issuer: 'deepseek-chat-api',
        audience: 'deepseek-chat-client'
    });
};
exports.generateToken = generateToken;
const verifyToken = (token) => {
    return jsonwebtoken_1.default.verify(token, process.env.JWT_SECRET);
};
exports.verifyToken = verifyToken;
const refreshToken = async (req, res, next) => {
    try {
        if (!req.user) {
            res.status(401).json({
                success: false,
                error: '未认证的用户',
                code: 'UNAUTHENTICATED'
            });
            return;
        }
        const newToken = (0, exports.generateToken)({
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
    }
    catch (error) {
        console.error('刷新token错误:', error);
        res.status(500).json({
            success: false,
            error: '刷新token失败',
            code: 'REFRESH_ERROR'
        });
    }
};
exports.refreshToken = refreshToken;
//# sourceMappingURL=auth.js.map