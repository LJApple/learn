import { databaseService } from './database';
import { initializeAIService } from './aiService';

// 服务初始化配置
interface ServiceConfig {
  database?: {
    uri?: string;
  };
  ai?: {
    apiKey?: string;
    baseURL?: string;
    timeout?: number;
    maxRetries?: number;
  };
}

// 初始化所有服务
export const initializeServices = async (config?: ServiceConfig): Promise<void> => {
  try {
    console.log('🚀 开始初始化服务...');

    // 1. 初始化数据库服务
    console.log('📊 初始化数据库服务...');
    if (config?.database?.uri) {
      await databaseService.connect({ uri: config.database.uri });
    } else {
      await databaseService.connect();
    }
    console.log('✅ 数据库服务初始化完成');

    // 2. 初始化AI服务
    console.log('🤖 初始化AI服务...');
    initializeAIService(config?.ai);
    console.log('✅ AI服务初始化完成');

    console.log('🎉 所有服务初始化完成');
  } catch (error) {
    console.error('❌ 服务初始化失败:', error);
    throw error;
  }
};

// 关闭所有服务
export const shutdownServices = async (): Promise<void> => {
  try {
    console.log('🛑 开始关闭服务...');

    // 关闭数据库连接
    console.log('📊 关闭数据库连接...');
    await databaseService.disconnect();
    console.log('✅ 数据库连接已关闭');

    console.log('🎉 所有服务已关闭');
  } catch (error) {
    console.error('❌ 关闭服务时出错:', error);
    throw error;
  }
};

// 健康检查所有服务
export const healthCheckServices = async (): Promise<{
  database: any;
  ai: any;
  overall: 'healthy' | 'unhealthy';
}> => {
  try {
    console.log('🔍 开始服务健康检查...');

    // 检查数据库服务
    const databaseHealth = await databaseService.healthCheck();
    
    // 检查AI服务
    const { getAIService } = await import('./aiService');
    const aiHealth = await getAIService().healthCheck();

 // 计算整体健康状态
    const overall: 'healthy' | 'unhealthy' = databaseHealth.status === 'healthy' && aiHealth.status === 'healthy' ? 'healthy' : 'unhealthy';

    const result = {
      database: databaseHealth,
      ai: aiHealth,
      overall
    };

    console.log('✅ 服务健康检查完成:', result);
    return result;
  } catch (error) {
    console.error('❌ 服务健康检查失败:', error);
    return {
      database: { status: 'error', error: error instanceof Error ? error.message : 'Unknown error' },
      ai: { status: 'error', error: error instanceof Error ? error.message : 'Unknown error' },
      overall: 'unhealthy'
    };
  }
};