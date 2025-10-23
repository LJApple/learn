"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.checkAIHealth = exports.getAIModels = exports.sendAIMessageStream = exports.sendAIMessage = exports.getAIService = exports.initializeAIService = void 0;
const axios_1 = __importDefault(require("axios"));
class AIService {
    constructor(config) {
        this.defaultModel = 'deepseek-chat';
        this.config = config;
        this.client = axios_1.default.create({
            baseURL: config.baseURL,
            timeout: config.timeout || 30000,
            headers: {
                'Authorization': `Bearer ${config.apiKey}`,
                'Content-Type': 'application/json',
                'User-Agent': 'DeepSeek-Chat-Backend/1.0.0'
            }
        });
        this.client.interceptors.request.use((config) => {
            console.log(`🤖 AI请求: ${config.method?.toUpperCase()} ${config.url}`);
            return config;
        }, (error) => {
            console.error('❌ AI请求拦截器错误:', error);
            return Promise.reject(error);
        });
        this.client.interceptors.response.use((response) => {
            console.log(`✅ AI响应: ${response.status} ${response.config.url}`);
            return response;
        }, async (error) => {
            console.error('❌ AI响应错误:', error.response?.data || error.message);
            if (this.shouldRetry(error) && error.config && !error.config._retry) {
                error.config._retry = true;
                error.config._retryCount = (error.config._retryCount || 0) + 1;
                if (error.config._retryCount <= (this.config.maxRetries || 3)) {
                    console.log(`🔄 重试AI请求 (${error.config._retryCount}/${this.config.maxRetries || 3})`);
                    await this.delay(1000 * error.config._retryCount);
                    return this.client.request(error.config);
                }
            }
            return Promise.reject(this.handleError(error));
        });
    }
    async sendMessage(request) {
        try {
            const payload = {
                model: request.model || this.defaultModel,
                messages: request.messages,
                temperature: request.temperature || 0.7,
                max_tokens: request.max_tokens || 4000,
                stream: false
            };
            const response = await this.client.post('/chat/completions', payload);
            if (!this.isValidResponse(response.data)) {
                throw new Error('AI服务返回的响应格式无效');
            }
            return response.data;
        }
        catch (error) {
            console.error('❌ 发送AI消息失败:', error);
            throw this.handleError(error);
        }
    }
    async sendMessageStream(request, onChunk, onError, onComplete) {
        try {
            const payload = {
                model: request.model || this.defaultModel,
                messages: request.messages,
                temperature: request.temperature || 0.7,
                max_tokens: request.max_tokens || 4000,
                stream: true
            };
            const response = await this.client.post('/chat/completions', payload, {
                responseType: 'stream',
                timeout: 60000
            });
            let buffer = '';
            response.data.on('data', (chunk) => {
                try {
                    buffer += chunk.toString();
                    const lines = buffer.split('\n');
                    buffer = lines.pop() || '';
                    for (const line of lines) {
                        const trimmedLine = line.trim();
                        if (trimmedLine === '')
                            continue;
                        if (trimmedLine === 'data: [DONE]') {
                            onComplete?.();
                            return;
                        }
                        if (trimmedLine.startsWith('data: ')) {
                            try {
                                const jsonStr = trimmedLine.substring(6);
                                const data = JSON.parse(jsonStr);
                                if (this.isValidStreamChunk(data)) {
                                    onChunk(data);
                                }
                            }
                            catch (parseError) {
                                console.warn('⚠️ 解析流式数据失败:', parseError);
                            }
                        }
                    }
                }
                catch (error) {
                    console.error('❌ 处理流式数据失败:', error);
                    onError?.(error instanceof Error ? error : new Error('处理流式数据失败'));
                }
            });
            response.data.on('error', (error) => {
                console.error('❌ 流式响应错误:', error);
                onError?.(error);
            });
            response.data.on('end', () => {
                console.log('✅ 流式响应结束');
                onComplete?.();
            });
        }
        catch (error) {
            console.error('❌ 发送流式AI消息失败:', error);
            onError?.(this.handleError(error));
        }
    }
    async getModels() {
        try {
            const response = await this.client.get('/models');
            if (response.data && response.data.data) {
                return response.data.data.map((model) => model.id);
            }
            return [this.defaultModel];
        }
        catch (error) {
            console.error('❌ 获取模型列表失败:', error);
            return [this.defaultModel];
        }
    }
    async healthCheck() {
        try {
            const testMessage = [
                { role: 'user', content: 'Hello' }
            ];
            const response = await this.sendMessage({
                messages: testMessage,
                max_tokens: 10
            });
            return {
                status: 'healthy',
                details: {
                    message: 'AI服务连接正常',
                    model: response.model,
                    responseTime: Date.now()
                }
            };
        }
        catch (error) {
            return {
                status: 'unhealthy',
                details: {
                    message: 'AI服务连接失败',
                    error: error instanceof Error ? error.message : 'Unknown error'
                }
            };
        }
    }
    isValidResponse(data) {
        return (data &&
            typeof data.id === 'string' &&
            typeof data.object === 'string' &&
            Array.isArray(data.choices) &&
            data.choices.length > 0 &&
            data.choices[0].message &&
            typeof data.choices[0].message.content === 'string');
    }
    isValidStreamChunk(data) {
        return (data &&
            typeof data.id === 'string' &&
            typeof data.object === 'string' &&
            Array.isArray(data.choices) &&
            data.choices.length > 0);
    }
    shouldRetry(error) {
        if (!error.response)
            return true;
        const status = error.response.status;
        return status >= 500 || status === 429;
    }
    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
    handleError(error) {
        if (error.response) {
            const status = error.response.status;
            const data = error.response.data;
            switch (status) {
                case 400:
                    return new Error(`请求参数错误: ${data?.error?.message || '未知错误'}`);
                case 401:
                    return new Error('API密钥无效或已过期');
                case 403:
                    return new Error('访问被拒绝，请检查API权限');
                case 429:
                    return new Error('请求频率过高，请稍后重试');
                case 500:
                    return new Error('AI服务内部错误');
                case 503:
                    return new Error('AI服务暂时不可用');
                default:
                    return new Error(`AI服务错误 (${status}): ${data?.error?.message || '未知错误'}`);
            }
        }
        else if (error.code === 'ECONNABORTED') {
            return new Error('AI服务请求超时');
        }
        else if (error.code === 'ENOTFOUND' || error.code === 'ECONNREFUSED') {
            return new Error('无法连接到AI服务');
        }
        else {
            return new Error(`AI服务错误: ${error.message || '未知错误'}`);
        }
    }
}
let aiServiceInstance = null;
const initializeAIService = (config) => {
    const fullConfig = {
        apiKey: config?.apiKey || process.env.DEEPSEEK_API_KEY || '',
        baseURL: config?.baseURL || process.env.DEEPSEEK_API_URL || 'https://api.deepseek.com/v1',
        timeout: config?.timeout || 30000,
        maxRetries: config?.maxRetries || 3
    };
    if (!fullConfig.apiKey) {
        throw new Error('AI服务API密钥未配置');
    }
    aiServiceInstance = new AIService(fullConfig);
    return aiServiceInstance;
};
exports.initializeAIService = initializeAIService;
const getAIService = () => {
    if (!aiServiceInstance) {
        throw new Error('AI服务未初始化，请先调用 initializeAIService()');
    }
    return aiServiceInstance;
};
exports.getAIService = getAIService;
const sendAIMessage = (request) => (0, exports.getAIService)().sendMessage(request);
exports.sendAIMessage = sendAIMessage;
const sendAIMessageStream = (request, onChunk, onError, onComplete) => (0, exports.getAIService)().sendMessageStream(request, onChunk, onError, onComplete);
exports.sendAIMessageStream = sendAIMessageStream;
const getAIModels = () => (0, exports.getAIService)().getModels();
exports.getAIModels = getAIModels;
const checkAIHealth = () => (0, exports.getAIService)().healthCheck();
exports.checkAIHealth = checkAIHealth;
//# sourceMappingURL=aiService.js.map