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
export declare const initializeServices: (config?: ServiceConfig) => Promise<void>;
export declare const shutdownServices: () => Promise<void>;
export declare const healthCheckServices: () => Promise<{
    database: any;
    ai: any;
    overall: "healthy" | "unhealthy";
}>;
export {};
//# sourceMappingURL=init.d.ts.map