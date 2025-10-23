"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getDatabaseStats = exports.getDatabaseHealth = exports.isDatabaseReady = exports.disconnectDatabase = exports.connectDatabase = exports.databaseService = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
class DatabaseService {
    constructor() {
        this.isConnected = false;
    }
    static getInstance() {
        if (!DatabaseService.instance) {
            DatabaseService.instance = new DatabaseService();
        }
        return DatabaseService.instance;
    }
    async connect(config) {
        try {
            if (this.isConnected) {
                console.log('数据库已连接');
                return;
            }
            const uri = config?.uri || process.env.MONGODB_URI || 'mongodb://localhost:27017/deepseek-chat';
            const defaultOptions = {
                maxPoolSize: 10,
                minPoolSize: 2,
                maxIdleTimeMS: 30000,
                serverSelectionTimeoutMS: 5000,
                socketTimeoutMS: 45000,
                bufferCommands: false,
            };
            const options = { ...defaultOptions, ...config?.options };
            mongoose_1.default.connection.on('connected', () => {
                console.log('✅ MongoDB连接成功');
                this.isConnected = true;
            });
            mongoose_1.default.connection.on('error', (error) => {
                console.error('❌ MongoDB连接错误:', error);
                this.isConnected = false;
            });
            mongoose_1.default.connection.on('disconnected', () => {
                console.log('⚠️ MongoDB连接断开');
                this.isConnected = false;
            });
            process.on('SIGINT', async () => {
                await this.disconnect();
                process.exit(0);
            });
            process.on('SIGTERM', async () => {
                await this.disconnect();
                process.exit(0);
            });
            await mongoose_1.default.connect(uri, options);
            console.log(`🚀 正在连接MongoDB: ${this.maskUri(uri)}`);
        }
        catch (error) {
            console.error('❌ 数据库连接失败:', error);
            throw error;
        }
    }
    async disconnect() {
        try {
            if (!this.isConnected) {
                console.log('数据库未连接');
                return;
            }
            await mongoose_1.default.connection.close();
            this.isConnected = false;
            console.log('✅ 数据库连接已关闭');
        }
        catch (error) {
            console.error('❌ 关闭数据库连接失败:', error);
            throw error;
        }
    }
    isConnectionReady() {
        return this.isConnected && mongoose_1.default.connection.readyState === 1;
    }
    getConnectionInfo() {
        const connection = mongoose_1.default.connection;
        return {
            isConnected: this.isConnected,
            readyState: connection.readyState,
            host: connection.host,
            port: connection.port,
            name: connection.name
        };
    }
    async healthCheck() {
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
            await mongoose_1.default.connection.db?.admin().ping();
            return {
                status: 'healthy',
                details: {
                    message: '数据库连接正常',
                    connectionInfo: this.getConnectionInfo()
                }
            };
        }
        catch (error) {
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
    async getStats() {
        try {
            if (!this.isConnectionReady()) {
                throw new Error('数据库未连接');
            }
            const stats = await mongoose_1.default.connection.db?.stats();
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
        }
        catch (error) {
            console.error('获取数据库统计信息失败:', error);
            throw error;
        }
    }
    async clearDatabase() {
        if (process.env.NODE_ENV === 'production') {
            throw new Error('不能在生产环境中清理数据库');
        }
        try {
            if (!this.isConnectionReady()) {
                throw new Error('数据库未连接');
            }
            const collections = await mongoose_1.default.connection.db?.collections();
            if (!collections) {
                throw new Error('无法获取数据库集合列表');
            }
            for (const collection of collections) {
                await collection.deleteMany({});
            }
            console.log('✅ 数据库已清理');
        }
        catch (error) {
            console.error('❌ 清理数据库失败:', error);
            throw error;
        }
    }
    maskUri(uri) {
        return uri.replace(/\/\/([^:]+):([^@]+)@/, '//***:***@');
    }
}
exports.databaseService = DatabaseService.getInstance();
const connectDatabase = (config) => exports.databaseService.connect(config);
exports.connectDatabase = connectDatabase;
const disconnectDatabase = () => exports.databaseService.disconnect();
exports.disconnectDatabase = disconnectDatabase;
const isDatabaseReady = () => exports.databaseService.isConnectionReady();
exports.isDatabaseReady = isDatabaseReady;
const getDatabaseHealth = () => exports.databaseService.healthCheck();
exports.getDatabaseHealth = getDatabaseHealth;
const getDatabaseStats = () => exports.databaseService.getStats();
exports.getDatabaseStats = getDatabaseStats;
//# sourceMappingURL=database.js.map