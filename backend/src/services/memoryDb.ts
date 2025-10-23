import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';

class MemoryDatabaseService {
  private static instance: MemoryDatabaseService;
  private mongoServer: MongoMemoryServer | null = null;

  private constructor() {}

  public static getInstance(): MemoryDatabaseService {
    if (!MemoryDatabaseService.instance) {
      MemoryDatabaseService.instance = new MemoryDatabaseService();
    }
    return MemoryDatabaseService.instance;
  }

  public async start(): Promise<string> {
    try {
      console.log('🚀 启动内存MongoDB服务器...');
      this.mongoServer = await MongoMemoryServer.create({
        instance: {
          port: 27017,
          dbName: 'deepseek-chat-test'
        }
      });
      
      const uri = this.mongoServer.getUri();
      console.log('✅ 内存MongoDB服务器已启动:', uri);
      return uri;
    } catch (error) {
      console.error('❌ 启动内存MongoDB服务器失败:', error);
      throw error;
    }
  }

  public async stop(): Promise<void> {
    try {
      if (this.mongoServer) {
        console.log('🛑 关闭内存MongoDB服务器...');
        await this.mongoServer.stop();
        this.mongoServer = null;
        console.log('✅ 内存MongoDB服务器已关闭');
      }
    } catch (error) {
      console.error('❌ 关闭内存MongoDB服务器失败:', error);
      throw error;
    }
  }

  public async connect(): Promise<void> {
    try {
      const uri = await this.start();
      await mongoose.connect(uri);
      console.log('✅ 已连接到内存MongoDB数据库');
    } catch (error) {
      console.error('❌ 连接内存MongoDB数据库失败:', error);
      throw error;
    }
  }

  public async disconnect(): Promise<void> {
    try {
      await mongoose.disconnect();
      await this.stop();
      console.log('✅ 已断开内存MongoDB数据库连接');
    } catch (error) {
      console.error('❌ 断开内存MongoDB数据库连接失败:', error);
      throw error;
    }
  }
}

export default MemoryDatabaseService.getInstance();