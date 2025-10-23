"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const errorHandler_1 = require("../middleware/errorHandler");
const init_1 = require("../services/init");
const aiService_1 = require("../services/aiService");
const database_1 = require("../services/database");
const router = (0, express_1.Router)();
router.get('/ping', (req, res) => {
    res.json({
        success: true,
        message: 'pong',
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
    });
});
router.get('/health', (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const health = await (0, init_1.healthCheckServices)();
    const status = health.overall === 'healthy' ? 200 : 503;
    res.status(status).json({
        success: health.overall === 'healthy',
        status: health.overall,
        timestamp: new Date().toISOString(),
        services: {
            database: health.database,
            ai: health.ai
        },
        system: {
            uptime: process.uptime(),
            memory: process.memoryUsage(),
            version: process.version,
            platform: process.platform
        }
    });
}));
router.get('/health/database', (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const dbHealth = await database_1.databaseService.healthCheck();
    const status = dbHealth.status === 'connected' ? 200 : 503;
    res.status(status).json({
        success: dbHealth.status === 'connected',
        service: 'database',
        status: dbHealth.status,
        details: dbHealth,
        timestamp: new Date().toISOString()
    });
}));
router.get('/health/ai', (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const aiHealth = await (0, aiService_1.checkAIHealth)();
    const status = aiHealth.status === 'healthy' ? 200 : 503;
    res.status(status).json({
        success: aiHealth.status === 'healthy',
        service: 'ai',
        status: aiHealth.status,
        details: aiHealth.details,
        timestamp: new Date().toISOString()
    });
}));
router.get('/info', (req, res) => {
    res.json({
        success: true,
        data: {
            name: 'DeepSeek Chat Backend',
            version: '1.0.0',
            environment: process.env.NODE_ENV || 'development',
            node: {
                version: process.version,
                platform: process.platform,
                arch: process.arch
            },
            memory: process.memoryUsage(),
            uptime: process.uptime(),
            timestamp: new Date().toISOString()
        }
    });
});
router.get('/ready', (0, errorHandler_1.asyncHandler)(async (req, res) => {
    try {
        const [dbHealth, aiHealth] = await Promise.all([
            database_1.databaseService.healthCheck(),
            (0, aiService_1.checkAIHealth)()
        ]);
        const isReady = dbHealth.status === 'connected' && aiHealth.status === 'healthy';
        if (isReady) {
            res.json({
                success: true,
                status: 'ready',
                message: '服务已就绪',
                timestamp: new Date().toISOString()
            });
        }
        else {
            res.status(503).json({
                success: false,
                status: 'not_ready',
                message: '服务未就绪',
                details: {
                    database: dbHealth.status,
                    ai: aiHealth.status
                },
                timestamp: new Date().toISOString()
            });
        }
    }
    catch (error) {
        res.status(503).json({
            success: false,
            status: 'error',
            message: '健康检查失败',
            error: error instanceof Error ? error.message : 'Unknown error',
            timestamp: new Date().toISOString()
        });
    }
}));
router.get('/live', (req, res) => {
    res.json({
        success: true,
        status: 'alive',
        message: '服务运行中',
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
    });
});
exports.default = router;
//# sourceMappingURL=healthRoutes.js.map