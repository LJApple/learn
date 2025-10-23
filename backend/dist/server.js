"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const app_1 = __importDefault(require("./app"));
const init_1 = require("./services/init");
const PORT = parseInt(process.env.PORT || '5000', 10);
const HOST = process.env.HOST || '0.0.0.0';
const NODE_ENV = process.env.NODE_ENV || 'development';
async function startServer() {
    try {
        console.log('🚀 启动DeepSeek Chat后端服务...');
        console.log(`📍 环境: ${NODE_ENV}`);
        console.log(`🌐 主机: ${HOST}`);
        console.log(`🔌 端口: ${PORT}`);
        console.log('⚙️ 初始化服务...');
        await (0, init_1.initializeServices)({
            database: {
                uri: process.env.MONGODB_URI
            },
            ai: {
                apiKey: process.env.DEEPSEEK_API_KEY,
                baseURL: process.env.DEEPSEEK_API_URL,
                timeout: parseInt(process.env.AI_TIMEOUT || '30000'),
                maxRetries: parseInt(process.env.AI_MAX_RETRIES || '3')
            }
        });
        const server = app_1.default.listen(PORT, HOST, () => {
            console.log('✅ 服务器启动成功!');
            console.log(`🌍 服务地址: http://${HOST}:${PORT}`);
            console.log(`📚 API文档: http://${HOST}:${PORT}/api/v1`);
            console.log(`💓 健康检查: http://${HOST}:${PORT}/health`);
            console.log('🎉 DeepSeek Chat后端服务已就绪!');
            if (NODE_ENV === 'development') {
                console.log('\n📋 可用的API端点:');
                console.log(`   认证: http://${HOST}:${PORT}/api/v1/auth`);
                console.log(`   聊天: http://${HOST}:${PORT}/api/v1/chat`);
                console.log(`   用户: http://${HOST}:${PORT}/api/v1/users`);
                console.log(`   健康: http://${HOST}:${PORT}/health`);
            }
        });
        server.timeout = 60000;
        server.keepAliveTimeout = 65000;
        server.headersTimeout = 66000;
        const gracefulShutdown = async (signal) => {
            console.log(`\n🛑 收到${signal}信号，开始优雅关闭...`);
            server.close(async (error) => {
                if (error) {
                    console.error('❌ 关闭HTTP服务器时出错:', error);
                }
                else {
                    console.log('✅ HTTP服务器已关闭');
                }
                try {
                    console.log('🔌 关闭服务连接...');
                    await (0, init_1.shutdownServices)();
                    console.log('✅ 所有服务已关闭');
                    console.log('👋 服务器已优雅关闭');
                    process.exit(0);
                }
                catch (shutdownError) {
                    console.error('❌ 关闭服务时出错:', shutdownError);
                    process.exit(1);
                }
            });
            setTimeout(() => {
                console.error('⏰ 优雅关闭超时，强制退出');
                process.exit(1);
            }, 30000);
        };
        process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
        process.on('SIGINT', () => gracefulShutdown('SIGINT'));
        server.on('error', (error) => {
            if (error.code === 'EADDRINUSE') {
                console.error(`❌ 端口 ${PORT} 已被占用`);
                process.exit(1);
            }
            else if (error.code === 'EACCES') {
                console.error(`❌ 没有权限绑定端口 ${PORT}`);
                process.exit(1);
            }
            else {
                console.error('❌ 服务器错误:', error);
                process.exit(1);
            }
        });
        server.on('connection', (socket) => {
            socket.setTimeout(60000);
            socket.on('timeout', () => {
                console.warn('⚠️ Socket连接超时');
                socket.destroy();
            });
        });
        return server;
    }
    catch (error) {
        console.error('💥 启动服务器失败:', error);
        try {
            await (0, init_1.shutdownServices)();
        }
        catch (shutdownError) {
            console.error('❌ 清理服务时出错:', shutdownError);
        }
        process.exit(1);
    }
}
process.on('uncaughtException', async (error) => {
    console.error('💥 未捕获的异常:', error);
    try {
        await (0, init_1.shutdownServices)();
    }
    catch (shutdownError) {
        console.error('❌ 清理服务时出错:', shutdownError);
    }
    process.exit(1);
});
process.on('unhandledRejection', async (reason, promise) => {
    console.error('💥 未处理的Promise拒绝:', reason);
    console.error('Promise:', promise);
    try {
        await (0, init_1.shutdownServices)();
    }
    catch (shutdownError) {
        console.error('❌ 清理服务时出错:', shutdownError);
    }
    process.exit(1);
});
if (require.main === module) {
    startServer().catch((error) => {
        console.error('💥 启动失败:', error);
        process.exit(1);
    });
}
exports.default = startServer;
//# sourceMappingURL=server.js.map