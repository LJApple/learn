"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ipRateLimit = exports.userRateLimit = exports.rateLimitConfigs = exports.rateLimit = void 0;
const errorHandler_1 = require("./errorHandler");
const store = {};
setInterval(() => {
    const now = Date.now();
    Object.keys(store).forEach(key => {
        if (store[key].resetTime < now) {
            delete store[key];
        }
    });
}, 60000);
const rateLimit = (config) => {
    const { windowMs, max, message = '请求过于频繁，请稍后再试', keyGenerator = (req) => req.ip || 'unknown', skipSuccessfulRequests = false, skipFailedRequests = false } = config;
    return (req, res, next) => {
        const key = keyGenerator(req);
        const now = Date.now();
        const resetTime = now + windowMs;
        if (!store[key] || store[key].resetTime < now) {
            store[key] = {
                count: 0,
                resetTime
            };
        }
        const record = store[key];
        if (record.count >= max) {
            const retryAfter = Math.ceil((record.resetTime - now) / 1000);
            res.set({
                'X-RateLimit-Limit': max.toString(),
                'X-RateLimit-Remaining': '0',
                'X-RateLimit-Reset': new Date(record.resetTime).toISOString(),
                'Retry-After': retryAfter.toString()
            });
            throw new errorHandler_1.AppError(message, 429, 'TOO_MANY_REQUESTS');
        }
        record.count++;
        res.set({
            'X-RateLimit-Limit': max.toString(),
            'X-RateLimit-Remaining': (max - record.count).toString(),
            'X-RateLimit-Reset': new Date(record.resetTime).toISOString()
        });
        if (skipSuccessfulRequests || skipFailedRequests) {
            const originalSend = res.send;
            res.send = function (body) {
                const statusCode = res.statusCode;
                const isSuccess = statusCode >= 200 && statusCode < 300;
                const isError = statusCode >= 400;
                if ((skipSuccessfulRequests && isSuccess) || (skipFailedRequests && isError)) {
                    record.count--;
                }
                return originalSend.call(this, body);
            };
        }
        next();
    };
};
exports.rateLimit = rateLimit;
exports.rateLimitConfigs = {
    general: (0, exports.rateLimit)({
        windowMs: 15 * 60 * 1000,
        max: 100,
        message: '请求过于频繁，请15分钟后再试'
    }),
    auth: (0, exports.rateLimit)({
        windowMs: 15 * 60 * 1000,
        max: 5,
        message: '登录尝试过于频繁，请15分钟后再试',
        skipSuccessfulRequests: true
    }),
    chat: (0, exports.rateLimit)({
        windowMs: 60 * 1000,
        max: 20,
        message: '发送消息过于频繁，请稍后再试',
        keyGenerator: (req) => {
            const userId = req.user?.userId;
            return userId || req.ip || 'unknown';
        }
    }),
    upload: (0, exports.rateLimit)({
        windowMs: 60 * 60 * 1000,
        max: 10,
        message: '文件上传过于频繁，请1小时后再试'
    }),
    register: (0, exports.rateLimit)({
        windowMs: 60 * 60 * 1000,
        max: 3,
        message: '注册过于频繁，请1小时后再试'
    }),
    passwordReset: (0, exports.rateLimit)({
        windowMs: 60 * 60 * 1000,
        max: 3,
        message: '密码重置请求过于频繁，请1小时后再试'
    })
};
const userRateLimit = (config) => {
    return (0, exports.rateLimit)({
        ...config,
        keyGenerator: (req) => {
            const userId = req.user?.userId;
            return userId ? `user:${userId}` : `ip:${req.ip || 'unknown'}`;
        }
    });
};
exports.userRateLimit = userRateLimit;
const ipRateLimit = (config) => {
    return (0, exports.rateLimit)({
        ...config,
        keyGenerator: (req) => `ip:${req.ip || 'unknown'}`
    });
};
exports.ipRateLimit = ipRateLimit;
//# sourceMappingURL=rateLimit.js.map