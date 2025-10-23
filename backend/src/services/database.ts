import mongoose from 'mongoose';
import memoryDb from './memoryDb';

// 数据库连接配置
interface DatabaseConfig {
  uri: string;
  options?: mongoose.ConnectOptions;
}

// 数据库连接类
class DatabaseService {
  private static instance: DatabaseService;
  private isConnected: boolean = false;

  private constructor() {}

  // 单例模式
  public static getInstance(): DatabaseService {
    if (!DatabaseService.instance) {
      DatabaseService.instance = new DatabaseService();
    }
    return DatabaseService.instance;
  }

  // 连接数据库
  public async connect(config?: DatabaseConfig): Promise<void> {
    try {
      if (this.isConnected) {
        console.log('数据库已连接');
        return;
      }

      const uri = config?.uri || process.env.MONGODB_URI || 'mongodb://localhost:27017/deepseek-chat';
      
      // 如果是本地测试环境，使用内存数据库
      if (process.env.NODE_ENV === 'development' && uri.includes('127.0.0.1:27017')) {
        console.log('🚀 使用内存MongoDB进行开发测试...');
        await memoryDb.connect();
        this.isConnected = true;
        return;
      }
      
      const defaultOptions: mongoose.ConnectOptions = {
        // 连接池配置
        maxPoolSize: 10, // 最大连接数
        minPoolSize: 2,  // 最小连接数
        maxIdleTimeMS: 30000, // 连接空闲时间
        serverSelectionTimeoutMS: 5000, // 服务器选择超时
        socketTimeoutMS: 45000, // Socket超时
        
        // 其他配置
        bufferCommands: false, // 禁用mongoose缓冲
      };

      const options = { ...defaultOptions, ...config?.options };

      // 设置事件监听器
      mongoose.connection.on('connected', () => {
        console.log('✅ MongoDB连接成功');
        this.isConnected = true;
      });

      mongoose.connection.on('error', (error) => {
        console.error('❌ MongoDB连接错误:', error);
        this.isConnected = false;
      });

      mongoose.connection.on('disconnected', () => {
        console.log('⚠️ MongoDB连接断开');
        this.isConnected = false;
      });

      // 优雅关闭处理
      process.on('SIGINT', async () => {
        await this.disconnect();
        process.exit(0);
      });

      process.on('SIGTERM', async () => {
        await this.disconnect();
        process.exit(0);
      });

      // 连接数据库
      await mongoose.connect(uri, options);
      
      console.log(`🚀 正在连接MongoDB: ${this.maskUri(uri)}`);
      
    } catch (error) {
      console.error('❌ 数据库连接失败:', error);
      throw error;
    }
  }

  // 断开数据库连接
  public async disconnect(): Promise<void> {
    try {
      if (!this.isConnected) {
        console.log('数据库未连接');
        return;
      }

      // 如果使用的是内存数据库，调用内存数据库的断开方法
      if (process.env.NODE_ENV === 'development' && process.env.MONGODB_URI?.includes('127.0.0.1:27017')) {
        await memoryDb.disconnect();
        this.isConnected = false;
        return;
      }

      await mongoose.connection.close();
      this.isConnected = false;
      console.log('✅ 数据库连接已关闭');
    } catch (error) {
      console.error('❌ 关闭数据库连接失败:', error);
      throw error;
    }
  }

  // 检查连接状态
  public isConnectionReady(): boolean {
    return this.isConnected && mongoose.connection.readyState === 1;
  }

  // 获取连接状态信息
  public getConnectionInfo(): {
    isConnected: boolean;
    readyState: number;
    host?: string;
    port?: number;
    name?: string;
  } {
    const connection = mongoose.connection;
    return {
      isConnected: this.isConnected,
      readyState: connection.readyState,
      host: connection.host,
      port: connection.port,
      name: connection.name
    };
  }

  // 健康检查
  public async healthCheck(): Promise<{
    status: 'healthy' | 'unhealthy';
    details: any;
  }> {
    try {
      if (!this.isConnectionReady()) {
        return {
          status: 'unhealthy',
          details: {
            message: '数据库未连接',
            connectionInfo: this.getConnectionInfo()
          }
        };
      }

      // 执行简单的数据库操作来测试连接
      await mongoose.connection.db?.admin().ping();

      return {
        status: 'healthy',
        details: {
          message: '数据库连接正常',
          connectionInfo: this.getConnectionInfo()
        }
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        details: {
          message: '数据库健康检查失败',
          error: error instanceof Error ? error.message : 'Unknown error',
          connectionInfo: this.getConnectionInfo()
        }
      };
    }
  }

  // 获取数据库统计信息
  public async getStats(): Promise<any> {
    try {
      if (!this.isConnectionReady()) {
        throw new Error('数据库未连接');
      }

      const stats = await mongoose.connection.db?.stats();
      if (!stats) {
        throw new Error('无法获取数据库统计信息');
      }
      return {
        collections: stats.collections,
        dataSize: stats.dataSize,
        storageSize: stats.storageSize,
        indexes: stats.indexes,
        indexSize: stats.indexSize,
        objects: stats.objects
      };
    } catch (error) {
      console.error('获取数据库统计信息失败:', error);
      throw error;
    }
  }

  // 清理数据库（仅用于测试环境）
  public async clearDatabase(): Promise<void> {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('不能在生产环境中清理数据库');
    }

    try {
      if (!this.isConnectionReady()) {
        throw new Error('数据库未连接');
      }

      const collections = await mongoose.connection.db?.collections();
      if (!collections) {
        throw new Error('无法获取数据库集合列表');
      }
      
      for (const collection of collections) {
        await collection.deleteMany({});
      }

      console.log('✅ 数据库已清理');
    } catch (error) {
      console.error('❌ 清理数据库失败:', error);
      throw error;
    }
  }

  // 掩码URI中的敏感信息
  private maskUri(uri: string): string {
    return uri.replace(/\/\/([^:]+):([^@]+)@/, '//***:***@');
  }
}

// 导出单例实例
export const databaseService = DatabaseService.getInstance();

// 便捷函数
export const connectDatabase = (config?: DatabaseConfig) => databaseService.connect(config);
export const disconnectDatabase = () => databaseService.disconnect();
export const isDatabaseReady = () => databaseService.isConnectionReady();
export const getDatabaseHealth = () => databaseService.healthCheck();
export const getDatabaseStats = () => databaseService.getStats();