"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const authRoutes_1 = __importDefault(require("./authRoutes"));
const chatRoutes_1 = __importDefault(require("./chatRoutes"));
const userRoutes_1 = __importDefault(require("./userRoutes"));
const healthRoutes_1 = __importDefault(require("./healthRoutes"));
const router = (0, express_1.Router)();
const API_VERSION = '/api/v1';
router.use('/health', healthRoutes_1.default);
router.use(`${API_VERSION}/auth`, authRoutes_1.default);
router.use(`${API_VERSION}/chat`, chatRoutes_1.default);
router.use(`${API_VERSION}/users`, userRoutes_1.default);
router.get(API_VERSION, (req, res) => {
    res.json({
        success: true,
        message: 'DeepSeek Chat API',
        version: 'v1',
        timestamp: new Date().toISOString(),
        endpoints: {
            auth: `${API_VERSION}/auth`,
            chat: `${API_VERSION}/chat`,
            users: `${API_VERSION}/users`,
            health: '/health'
        },
        documentation: {
            swagger: `${API_VERSION}/docs`,
            postman: `${API_VERSION}/postman`
        }
    });
});
router.get('/', (req, res) => {
    res.redirect(API_VERSION);
});
router.use('*', (req, res) => {
    res.status(404).json({
        success: false,
        message: '接口不存在',
        path: req.originalUrl,
        method: req.method,
        timestamp: new Date().toISOString()
    });
});
exports.default = router;
//# sourceMappingURL=index.js.map