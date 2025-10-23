"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const helmet_1 = __importDefault(require("helmet"));
const morgan_1 = __importDefault(require("morgan"));
const dotenv_1 = __importDefault(require("dotenv"));
const path_1 = __importDefault(require("path"));
const errorHandler_1 = require("./middleware/errorHandler");
const routes_1 = __importDefault(require("./routes"));
dotenv_1.default.config();
const app = (0, express_1.default)();
app.set('trust proxy', 1);
app.use((0, helmet_1.default)({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            scriptSrc: ["'self'"],
            imgSrc: ["'self'", "data:", "https:"],
            connectSrc: ["'self'"],
            fontSrc: ["'self'"],
            objectSrc: ["'none'"],
            mediaSrc: ["'self'"],
            frameSrc: ["'none'"],
        },
    },
    crossOriginEmbedderPolicy: false
}));
const corsOptions = {
    origin: function (origin, callback) {
        const allowedOrigins = [
            process.env.FRONTEND_URL || 'http://localhost:3000',
            'http://localhost:3000',
            'http://localhost:5173',
            'http://127.0.0.1:3000',
            'http://127.0.0.1:5173'
        ];
        if (process.env.NODE_ENV === 'development') {
            return callback(null, true);
        }
        if (!origin || allowedOrigins.includes(origin)) {
            callback(null, true);
        }
        else {
            callback(new Error('CORS策略不允许此源'), false);
        }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    exposedHeaders: ['X-Total-Count', 'X-Page-Count']
};
app.use((0, cors_1.default)(corsOptions));
if (process.env.NODE_ENV === 'development') {
    app.use((0, morgan_1.default)('dev'));
}
else {
    app.use((0, morgan_1.default)('combined'));
}
app.use(express_1.default.json({
    limit: process.env.MAX_FILE_SIZE || '10mb',
    verify: (req, res, buf) => {
        try {
            JSON.parse(buf.toString());
        }
        catch (error) {
            throw new Error('无效的JSON格式');
        }
    }
}));
app.use(express_1.default.urlencoded({
    extended: true,
    limit: process.env.MAX_FILE_SIZE || '10mb'
}));
const uploadsPath = process.env.UPLOAD_PATH || './uploads';
app.use('/uploads', express_1.default.static(path_1.default.resolve(uploadsPath)));
app.use((req, res, next) => {
    req.id = Math.random().toString(36).substring(2, 15);
    res.setHeader('X-Request-ID', req.id);
    next();
});
app.use((req, res, next) => {
    req.startTime = Date.now();
    next();
});
app.use((req, res, next) => {
    const oldSend = res.send;
    res.send = function (data) {
        const responseTime = Date.now() - req.startTime;
        res.setHeader('X-Response-Time', `${responseTime}ms`);
        if (responseTime > 1000) {
            console.warn(`🐌 慢请求警告: ${req.method} ${req.originalUrl} - ${responseTime}ms`);
        }
        return oldSend.call(this, data);
    };
    next();
});
app.use('/', routes_1.default);
app.use(errorHandler_1.notFound);
app.use(errorHandler_1.errorHandler);
process.on('SIGTERM', () => {
    console.log('🛑 收到SIGTERM信号，开始优雅关闭...');
    process.exit(0);
});
process.on('SIGINT', () => {
    console.log('🛑 收到SIGINT信号，开始优雅关闭...');
    process.exit(0);
});
process.on('uncaughtException', (error) => {
    console.error('💥 未捕获的异常:', error);
    process.exit(1);
});
process.on('unhandledRejection', (reason, promise) => {
    console.error('💥 未处理的Promise拒绝:', reason);
    console.error('Promise:', promise);
    process.exit(1);
});
exports.default = app;
//# sourceMappingURL=app.js.map