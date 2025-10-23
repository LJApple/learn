import axios, { AxiosInstance, AxiosResponse, AxiosError, InternalAxiosRequestConfig } from 'axios';
import { IAIRequest, IAIResponse, IAIStreamChunk, IAIMessage } from '../types';

// AI服务配置
interface AIServiceConfig {
  apiKey: string;
  baseURL: string;
  timeout?: number;
  maxRetries?: number;
}

// 流式响应处理器类型
type StreamHandler = (chunk: IAIStreamChunk) => void;
type StreamErrorHandler = (error: Error) => void;
type StreamCompleteHandler = () => void;

// AI服务类
class AIService {
  private client: AxiosInstance;
  private config: AIServiceConfig;
  private defaultModel: string = 'deepseek-chat';

  constructor(config: AIServiceConfig) {
    this.config = config;
    
    // 创建axios实例
    this.client = axios.create({
      baseURL: config.baseURL,
      timeout: config.timeout || 30000,
      headers: {
        'Authorization': `Bearer ${config.apiKey}`,
        'Content-Type': 'application/json',
        'User-Agent': 'DeepSeek-Chat-Backend/1.0.0'
      }
    });

    // 请求拦截器
    this.client.interceptors.request.use(
      (config: InternalAxiosRequestConfig) => {
        console.log(`🤖 AI请求: ${config.method?.toUpperCase()} ${config.url}`);
        return config;
      },
      (error: AxiosError) => {
        console.error('❌ AI请求拦截器错误:', error);
        return Promise.reject(error);
      }
    );

    // 响应拦截器
    this.client.interceptors.response.use(
      (response: AxiosResponse) => {
        console.log(`✅ AI响应: ${response.status} ${response.config.url}`);
        return response;
      },
      async (error: AxiosError) => {
        console.error('❌ AI响应错误:', error.response?.data || error.message);
        
        // 重试逻辑
        if (this.shouldRetry(error) && error.config && !(error.config as any)._retry) {
          (error.config as any)._retry = true;
          (error.config as any)._retryCount = ((error.config as any)._retryCount || 0) + 1;
          
          if ((error.config as any)._retryCount <= (this.config.maxRetries || 3)) {
            console.log(`🔄 重试AI请求 (${(error.config as any)._retryCount}/${this.config.maxRetries || 3})`);
            await this.delay(1000 * (error.config as any)._retryCount); // 指数退避
            return this.client.request(error.config);
          }
        }
        
        return Promise.reject(this.handleError(error));
      }
    );
  }

  // 发送聊天消息（非流式）
  public async sendMessage(request: IAIRequest): Promise<IAIResponse> {
    try {
      const payload = {
        model: request.model || this.defaultModel,
        messages: request.messages,
        temperature: request.temperature || 0.7,
        max_tokens: request.max_tokens || 4000,
        stream: false
      };

      const response: AxiosResponse<IAIResponse> = await this.client.post('/chat/completions', payload);
      
      // 验证响应格式
      if (!this.isValidResponse(response.data)) {
        throw new Error('AI服务返回的响应格式无效');
      }

      return response.data;
    } catch (error) {
      console.error('❌ 发送AI消息失败:', error);
      throw this.handleError(error);
    }
  }

  // 发送聊天消息（流式）
  public async sendMessageStream(
    request: IAIRequest,
    onChunk: StreamHandler,
    onError?: StreamErrorHandler,
    onComplete?: StreamCompleteHandler
  ): Promise<void> {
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
        timeout: 60000 // 流式请求使用更长的超时时间
      });

      let buffer = '';

      response.data.on('data', (chunk: Buffer) => {
        try {
          buffer += chunk.toString();
          const lines = buffer.split('\n');
          buffer = lines.pop() || ''; // 保留最后一个不完整的行

          for (const line of lines) {
            const trimmedLine = line.trim();
            
            if (trimmedLine === '') continue;
            if (trimmedLine === 'data: [DONE]') {
              onComplete?.();
              return;
            }
            
            if (trimmedLine.startsWith('data: ')) {
              try {
                const jsonStr = trimmedLine.substring(6);
                const data: IAIStreamChunk = JSON.parse(jsonStr);
                
                if (this.isValidStreamChunk(data)) {
                  onChunk(data);
                }
              } catch (parseError) {
                console.warn('⚠️ 解析流式数据失败:', parseError);
              }
            }
          }
        } catch (error) {
          console.error('❌ 处理流式数据失败:', error);
          onError?.(error instanceof Error ? error : new Error('处理流式数据失败'));
        }
      });

      response.data.on('error', (error: Error) => {
        console.error('❌ 流式响应错误:', error);
        onError?.(error);
      });

      response.data.on('end', () => {
        console.log('✅ 流式响应结束');
        onComplete?.();
      });

    } catch (error) {
      console.error('❌ 发送流式AI消息失败:', error);
      onError?.(this.handleError(error));
    }
  }

  // 获取可用模型列表
  public async getModels(): Promise<string[]> {
    try {
      const response = await this.client.get('/models');
      
      if (response.data && response.data.data) {
        return response.data.data.map((model: any) => model.id);
      }
      
      return [this.defaultModel];
    } catch (error) {
      console.error('❌ 获取模型列表失败:', error);
      return [this.defaultModel];
    }
  }

  // 健康检查
  public async healthCheck(): Promise<{
    status: 'healthy' | 'unhealthy';
    details: any;
  }> {
    try {
      const testMessage: IAIMessage[] = [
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
    } catch (error) {
      return {
        status: 'unhealthy',
        details: {
          message: 'AI服务连接失败',
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  // 验证响应格式
  private isValidResponse(data: any): data is IAIResponse {
    return (
      data &&
      typeof data.id === 'string' &&
      typeof data.object === 'string' &&
      Array.isArray(data.choices) &&
      data.choices.length > 0 &&
      data.choices[0].message &&
      typeof data.choices[0].message.content === 'string'
    );
  }

  // 验证流式数据块格式
  private isValidStreamChunk(data: any): data is IAIStreamChunk {
    return (
      data &&
      typeof data.id === 'string' &&
      typeof data.object === 'string' &&
      Array.isArray(data.choices) &&
      data.choices.length > 0
    );
  }

  // 判断是否应该重试
  private shouldRetry(error: any): boolean {
    if (!error.response) return true; // 网络错误，重试
    
    const status = error.response.status;
    // 5xx服务器错误或429限流错误可以重试
    return status >= 500 || status === 429;
  }

  // 延迟函数
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // 错误处理
  private handleError(error: any): Error {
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
    } else if (error.code === 'ECONNABORTED') {
      return new Error('AI服务请求超时');
    } else if (error.code === 'ENOTFOUND' || error.code === 'ECONNREFUSED') {
      return new Error('无法连接到AI服务');
    } else {
      return new Error(`AI服务错误: ${error.message || '未知错误'}`);
    }
  }
}

// 创建AI服务实例
let aiServiceInstance: AIService | null = null;

// 初始化AI服务
export const initializeAIService = (config?: Partial<AIServiceConfig>): AIService => {
  const fullConfig: AIServiceConfig = {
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

// 获取AI服务实例
export const getAIService = (): AIService => {
  if (!aiServiceInstance) {
    throw new Error('AI服务未初始化，请先调用 initializeAIService()');
  }
  return aiServiceInstance;
};

// 便捷函数
export const sendAIMessage = (request: IAIRequest) => getAIService().sendMessage(request);
export const sendAIMessageStream = (
  request: IAIRequest,
  onChunk: StreamHandler,
  onError?: StreamErrorHandler,
  onComplete?: StreamCompleteHandler
) => getAIService().sendMessageStream(request, onChunk, onError, onComplete);
export const getAIModels = () => getAIService().getModels();
export const checkAIHealth = () => getAIService().healthCheck();