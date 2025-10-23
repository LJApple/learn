"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createError = exports.asyncHandler = exports.errorHandler = exports.notFound = exports.AppError = void 0;
class AppError extends Error {
    constructor(message, statusCode, code) {
        super(message);
        this.statusCode = statusCode;
        this.code = code;
        this.isOperational = true;
        Error.captureStackTrace(this, this.constructor);
    }
}
exports.AppError = AppError;
const notFound = (req, res, next) => {
    const error = new AppError(`路径 ${req.originalUrl} 未找到`, 404, 'NOT_FOUND');
    next(error);
};
exports.notFound = notFound;
const errorHandler = (error, req, res, next) => {
    let statusCode = 500;
    let message = '服务器内部错误';
    let code = 'INTERNAL_ERROR';
    if (error instanceof AppError) {
        statusCode = error.statusCode;
        message = error.message;
        code = error.code || 'APP_ERROR';
    }
    else if (error.name === 'ValidationError') {
        statusCode = 400;
        message = '数据验证失败';
        code = 'VALIDATION_ERROR';
        const validationErrors = Object.values(error.errors).map((err) => err.message);
        message = validationErrors.join(', ');
    }
    else if (error.name === 'MongoServerError' && error.code === 11000) {
        statusCode = 400;
        message = '数据已存在';
        code = 'DUPLICATE_ERROR';
        const field = Object.keys(error.keyPattern)[0];
        message = `${field} 已存在`;
    }
    else if (error.name === 'CastError') {
        statusCode = 400;
        message = '无效的ID格式';
        code = 'INVALID_ID';
    }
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
    else if (error.name === 'MulterError') {
        statusCode = 400;
        code = 'FILE_UPLOAD_ERROR';
        switch (error.code) {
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
    }
    else {
        console.warn('客户端错误:', {
            message: error.message,
            url: req.originalUrl,
            method: req.method,
            ip: req.ip,
            timestamp: new Date().toISOString()
        });
    }
    const errorResponse = {
        success: false,
        error: message,
        ...(code && { code })
    };
    if (process.env.NODE_ENV === 'development') {
        errorResponse.stack = error.stack;
    }
    res.status(statusCode).json(errorResponse);
};
exports.errorHandler = errorHandler;
const asyncHandler = (fn) => {
    return (req, res, next) => {
        Promise.resolve(fn(req, res, next)).catch(next);
    };
};
exports.asyncHandler = asyncHandler;
exports.createError = {
    badRequest: (message = '请求参数错误', code) => new AppError(message, 400, code),
    unauthorized: (message = '未授权访问', code) => new AppError(message, 401, code),
    forbidden: (message = '禁止访问', code) => new AppError(message, 403, code),
    notFound: (message = '资源未找到', code) => new AppError(message, 404, code),
    conflict: (message = '资源冲突', code) => new AppError(message, 409, code),
    tooManyRequests: (message = '请求过于频繁', code) => new AppError(message, 429, code),
    internal: (message = '服务器内部错误', code) => new AppError(message, 500, code)
};
//# sourceMappingURL=errorHandler.js.map