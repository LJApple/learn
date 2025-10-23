import app from './app';
import { initializeServices, shutdownServices } from './services/init';

// 服务器配置
const PORT = parseInt(process.env.PORT || '5000', 10);
const HOST = process.env.HOST || '0.0.0.0';
const NODE_ENV = process.env.NODE_ENV || 'development';

// 启动服务器
async function startServer() {
  try {
    console.log('🚀 启动DeepSeek Chat后端服务...');
    console.log(`📍 环境: ${NODE_ENV}`);
    console.log(`🌐 主机: ${HOST}`);
    console.log(`🔌 端口: ${PORT}`);

    // 初始化所有服务
    console.log('⚙️ 初始化服务...');
    await initializeServices({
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

    // 启动HTTP服务器
    const server = app.listen(PORT, HOST, () => {
      console.log('✅ 服务器启动成功!');
      console.log(`🌍 服务地址: http://${HOST}:${PORT}`);
      console.log(`📚 API文档: http://${HOST}:${PORT}/api/v1`);
      console.log(`💓 健康检查: http://${HOST}:${PORT}/health`);
      console.log('🎉 DeepSeek Chat后端服务已就绪!');
      
      // 在开发环境下显示更多信息
      if (NODE_ENV === 'development') {
        console.log('\n📋 可用的API端点:');
        console.log(`   认证: http://${HOST}:${PORT}/api/v1/auth`);
        console.log(`   聊天: http://${HOST}:${PORT}/api/v1/chat`);
        console.log(`   用户: http://${HOST}:${PORT}/api/v1/users`);
        console.log(`   健康: http://${HOST}:${PORT}/health`);
      }
    });

    // 设置服务器超时
    server.timeout = 60000; // 60秒
    server.keepAliveTimeout = 65000; // 65秒
    server.headersTimeout = 66000; // 66秒

    // 优雅关闭处理
    const gracefulShutdown = async (signal: string) => {
      console.log(`\n🛑 收到${signal}信号，开始优雅关闭...`);
      
      // 停止接受新连接
      server.close(async (error) => {
        if (error) {
          console.error('❌ 关闭HTTP服务器时出错:', error);
        } else {
          console.log('✅ HTTP服务器已关闭');
        }

        try {
          // 关闭所有服务
          console.log('🔌 关闭服务连接...');
          await shutdownServices();
          console.log('✅ 所有服务已关闭');
          
          console.log('👋 服务器已优雅关闭');
          process.exit(0);
        } catch (shutdownError) {
          console.error('❌ 关闭服务时出错:', shutdownError);
          process.exit(1);
        }
      });

      // 强制关闭超时
      setTimeout(() => {
        console.error('⏰ 优雅关闭超时，强制退出');
        process.exit(1);
      }, 30000); // 30秒超时
    };

    // 监听关闭信号
    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));

    // 错误处理
    server.on('error', (error: NodeJS.ErrnoException) => {
      if (error.code === 'EADDRINUSE') {
        console.error(`❌ 端口 ${PORT} 已被占用`);
        process.exit(1);
      } else if (error.code === 'EACCES') {
        console.error(`❌ 没有权限绑定端口 ${PORT}`);
        process.exit(1);
      } else {
        console.error('❌ 服务器错误:', error);
        process.exit(1);
      }
    });

    // 监听连接事件
    server.on('connection', (socket) => {
      // 设置socket超时
      socket.setTimeout(60000);
      
      socket.on('timeout', () => {
        console.warn('⚠️ Socket连接超时');
        socket.destroy();
      });
    });

    return server;

  } catch (error) {
    console.error('💥 启动服务器失败:', error);
    
    try {
      await shutdownServices();
    } catch (shutdownError) {
      console.error('❌ 清理服务时出错:', shutdownError);
    }
    
    process.exit(1);
  }
}

// 未捕获异常处理
process.on('uncaughtException', async (error: Error) => {
  console.error('💥 未捕获的异常:', error);
  
  try {
    await shutdownServices();
  } catch (shutdownError) {
    console.error('❌ 清理服务时出错:', shutdownError);
  }
  
  process.exit(1);
});

// 未处理的Promise拒绝
process.on('unhandledRejection', async (reason: any, promise: Promise<any>) => {
  console.error('💥 未处理的Promise拒绝:', reason);
  console.error('Promise:', promise);
  
  try {
    await shutdownServices();
  } catch (shutdownError) {
    console.error('❌ 清理服务时出错:', shutdownError);
  }
  
  process.exit(1);
});

// 启动服务器
if (require.main === module) {
  startServer().catch((error) => {
    console.error('💥 启动失败:', error);
    process.exit(1);
  });
}

export default startServer;