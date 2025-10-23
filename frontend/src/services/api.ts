import axios from 'axios';
import { ApiResponse, Message, Conversation, ChatSettings } from '../types';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('auth_token');
  console.log('🔑 API请求拦截器 - Token状态:', token ? '存在' : '不存在');
  console.log('🔗 请求URL:', config.url);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
    console.log('✅ 已添加Authorization头');
  } else {
    console.log('❌ 未找到token，跳过Authorization头');
  }
  return config;
});

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    console.log('🚨 API响应错误:', error.response?.status, error.response?.data);
    if (error.response?.status === 401) {
      console.log('🔒 401错误 - 清除token并重定向到登录页');
      localStorage.removeItem('auth_token');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export const chatApi = {
  // Send message and get streaming response
  sendMessage: async (
    message: string,
    conversationId: string,
    settings: ChatSettings,
    onChunk: (chunk: string) => void
  ): Promise<{ userMessage: Message; assistantMessage: Message }> => {
    try {
      const token = localStorage.getItem('auth_token');
      if (!token) {
        throw new Error('未找到认证token，请重新登录');
      }

      // 验证conversationId是否有效
      if (!conversationId || conversationId.trim() === '') {
        throw new Error('对话ID无效');
      }

      console.log('Sending message to conversation:', conversationId);

      const response = await fetch(`${API_BASE_URL}/chat/conversations/${conversationId}/messages/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          content: message,
          model: settings.model,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('No response body');
      }

      let userMessage: Message | null = null;
      let assistantMessage: Message | null = null;

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = new TextDecoder().decode(value);
          const lines = chunk.split('\n');

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              try {
                const data = JSON.parse(line.slice(6));
                
                if (data.type === 'user_message') {
                  userMessage = {
                    id: data.data._id,
                    content: data.data.content,
                    role: 'user',
                    timestamp: new Date(data.data.createdAt),
                  };
                } else if (data.type === 'content_delta') {
                  onChunk(data.data.content);
                } else if (data.type === 'message_complete') {
                  assistantMessage = {
                    id: data.data.assistantMessage._id,
                    content: data.data.assistantMessage.content,
                    role: 'assistant',
                    timestamp: new Date(data.data.assistantMessage.createdAt),
                  };
                }
              } catch (parseError) {
                console.warn('Failed to parse SSE data:', parseError);
              }
            }
          }
        }
      } finally {
        reader.releaseLock();
      }

      if (!userMessage || !assistantMessage) {
        throw new Error('Failed to receive complete message data');
      }

      return { userMessage, assistantMessage };
    } catch (error) {
      console.error('Send message error:', error);
      throw error;
    }
  },

  // Get conversation history
  getConversations: async (): Promise<ApiResponse<Conversation[]>> => {
    try {
      const response = await api.get('/conversations');
      return response.data;
    } catch (error) {
      console.error('Get conversations error:', error);
      throw error;
    }
  },

  // Create new conversation
  createConversation: async (title: string): Promise<ApiResponse<Conversation>> => {
    try {
      console.log('Creating new conversation with title:', title);
      const response = await api.post('/conversations', { title });
      console.log('Conversation created:', response.data);
      return response.data;
    } catch (error) {
      console.error('Create conversation error:', error);
      throw error;
    }
  },

  // Delete conversation
  deleteConversation: async (id: string): Promise<ApiResponse<void>> => {
    try {
      const response = await api.delete(`/conversations/${id}`);
      return response.data;
    } catch (error) {
      console.error('Delete conversation error:', error);
      throw error;
    }
  },

  // Update conversation title
  updateConversationTitle: async (id: string, title: string): Promise<ApiResponse<Conversation>> => {
    try {
      const response = await api.patch(`/conversations/${id}`, { title });
      return response.data;
    } catch (error) {
      console.error('Update conversation error:', error);
      throw error;
    }
  },
};

export const authApi = {
  login: async (email: string, password: string): Promise<ApiResponse<{ token: string; user: any }>> => {
    try {
      const response = await api.post('/auth/login', { email, password });
      return response.data;
    } catch (error) {
      console.error('Login error:', error);
      throw error;
    }
  },

  register: async (username: string, email: string, password: string): Promise<ApiResponse<{ token: string; user: any }>> => {
    try {
      const response = await api.post('/auth/register', { username, email, password });
      return response.data;
    } catch (error) {
      console.error('Register error:', error);
      throw error;
    }
  },

  logout: async (): Promise<void> => {
    localStorage.removeItem('auth_token');
  },
};

export default api;