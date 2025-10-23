import mongoose from 'mongoose';
interface DatabaseConfig {
    uri: string;
    options?: mongoose.ConnectOptions;
}
declare class DatabaseService {
    private static instance;
    private isConnected;
    private constructor();
    static getInstance(): DatabaseService;
    connect(config?: DatabaseConfig): Promise<void>;
    disconnect(): Promise<void>;
    isConnectionReady(): boolean;
    getConnectionInfo(): {
        isConnected: boolean;
        readyState: number;
        host?: string;
        port?: number;
        name?: string;
    };
    healthCheck(): Promise<{
        status: 'healthy' | 'unhealthy';
        details: any;
    }>;
    getStats(): Promise<any>;
    clearDatabase(): Promise<void>;
    private maskUri;
}
export declare const databaseService: DatabaseService;
export declare const connectDatabase: (config?: DatabaseConfig) => Promise<void>;
export declare const disconnectDatabase: () => Promise<void>;
export declare const isDatabaseReady: () => boolean;
export declare const getDatabaseHealth: () => Promise<{
    status: "healthy" | "unhealthy";
    details: any;
}>;
export declare const getDatabaseStats: () => Promise<any>;
export {};
//# sourceMappingURL=database.d.ts.map