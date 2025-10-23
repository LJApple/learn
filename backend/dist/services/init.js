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
exports.healthCheckServices = exports.shutdownServices = exports.initializeServices = void 0;
const database_1 = require("./database");
const aiService_1 = require("./aiService");
const initializeServices = async (config) => {
    try {
        console.log('🚀 开始初始化服务...');
        console.log('📊 初始化数据库服务...');
        if (config?.database?.uri) {
            await database_1.databaseService.connect({ uri: config.database.uri });
        }
        else {
            await database_1.databaseService.connect();
        }
        console.log('✅ 数据库服务初始化完成');
        console.log('🤖 初始化AI服务...');
        (0, aiService_1.initializeAIService)(config?.ai);
        console.log('✅ AI服务初始化完成');
        console.log('🎉 所有服务初始化完成');
    }
    catch (error) {
        console.error('❌ 服务初始化失败:', error);
        throw error;
    }
};
exports.initializeServices = initializeServices;
const shutdownServices = async () => {
    try {
        console.log('🛑 开始关闭服务...');
        console.log('📊 关闭数据库连接...');
        await database_1.databaseService.disconnect();
        console.log('✅ 数据库连接已关闭');
        console.log('🎉 所有服务已关闭');
    }
    catch (error) {
        console.error('❌ 关闭服务时出错:', error);
        throw error;
    }
};
exports.shutdownServices = shutdownServices;
const healthCheckServices = async () => {
    try {
        console.log('🔍 开始服务健康检查...');
        const databaseHealth = await database_1.databaseService.healthCheck();
        const { getAIService } = await Promise.resolve().then(() => __importStar(require('./aiService')));
        const aiHealth = await getAIService().healthCheck();
        const overall = databaseHealth.status === 'healthy' && aiHealth.status === 'healthy' ? 'healthy' : 'unhealthy';
        const result = {
            database: databaseHealth,
            ai: aiHealth,
            overall
        };
        console.log('✅ 服务健康检查完成:', result);
        return result;
    }
    catch (error) {
        console.error('❌ 服务健康检查失败:', error);
        return {
            database: { status: 'error', error: error instanceof Error ? error.message : 'Unknown error' },
            ai: { status: 'error', error: error instanceof Error ? error.message : 'Unknown error' },
            overall: 'unhealthy'
        };
    }
};
exports.healthCheckServices = healthCheckServices;
//# sourceMappingURL=init.js.map