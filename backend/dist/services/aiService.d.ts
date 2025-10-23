import { IAIRequest, IAIResponse, IAIStreamChunk } from '../types';
interface AIServiceConfig {
    apiKey: string;
    baseURL: string;
    timeout?: number;
    maxRetries?: number;
}
type StreamHandler = (chunk: IAIStreamChunk) => void;
type StreamErrorHandler = (error: Error) => void;
type StreamCompleteHandler = () => void;
declare class AIService {
    private client;
    private config;
    private defaultModel;
    constructor(config: AIServiceConfig);
    sendMessage(request: IAIRequest): Promise<IAIResponse>;
    sendMessageStream(request: IAIRequest, onChunk: StreamHandler, onError?: StreamErrorHandler, onComplete?: StreamCompleteHandler): Promise<void>;
    getModels(): Promise<string[]>;
    healthCheck(): Promise<{
        status: 'healthy' | 'unhealthy';
        details: any;
    }>;
    private isValidResponse;
    private isValidStreamChunk;
    private shouldRetry;
    private delay;
    private handleError;
}
export declare const initializeAIService: (config?: Partial<AIServiceConfig>) => AIService;
export declare const getAIService: () => AIService;
export declare const sendAIMessage: (request: IAIRequest) => Promise<IAIResponse>;
export declare const sendAIMessageStream: (request: IAIRequest, onChunk: StreamHandler, onError?: StreamErrorHandler, onComplete?: StreamCompleteHandler) => Promise<void>;
export declare const getAIModels: () => Promise<string[]>;
export declare const checkAIHealth: () => Promise<{
    status: "healthy" | "unhealthy";
    details: any;
}>;
export {};
//# sourceMappingURL=aiService.d.ts.map