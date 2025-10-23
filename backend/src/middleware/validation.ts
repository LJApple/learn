import { Request, Response, NextFunction } from 'express';
import { AppError } from './errorHandler';

// 验证规则类型
interface ValidationRule {
  required?: boolean;
  type?: 'string' | 'number' | 'boolean' | 'email' | 'array' | 'object';
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  pattern?: RegExp;
  custom?: (value: any) => boolean | string;
}

interface ValidationSchema {
  [key: string]: ValidationRule;
}

// 验证中间件工厂函数
export const validate = (schema: ValidationSchema, source: 'body' | 'query' | 'params' = 'body') => {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const data = req[source];
      const errors: string[] = [];

      // 遍历验证规则
      for (const [field, rules] of Object.entries(schema)) {
        const value = data[field];

        // 检查必填字段
        if (rules.required && (value === undefined || value === null || value === '')) {
          errors.push(`${field} 是必需的`);
          continue;
        }

        // 如果字段不存在且不是必填，跳过验证
        if (value === undefined || value === null) {
          continue;
        }

        // 类型验证
        if (rules.type) {
          if (!validateType(value, rules.type)) {
            errors.push(`${field} 类型错误，期望 ${rules.type}`);
            continue;
          }
        }

        // 字符串长度验证
        if (rules.type === 'string' && typeof value === 'string') {
          if (rules.minLength && value.length < rules.minLength) {
            errors.push(`${field} 长度不能少于 ${rules.minLength} 个字符`);
          }
          if (rules.maxLength && value.length > rules.maxLength) {
            errors.push(`${field} 长度不能超过 ${rules.maxLength} 个字符`);
          }
        }

        // 数值范围验证
        if (rules.type === 'number' && typeof value === 'number') {
          if (rules.min !== undefined && value < rules.min) {
            errors.push(`${field} 不能小于 ${rules.min}`);
          }
          if (rules.max !== undefined && value > rules.max) {
            errors.push(`${field} 不能大于 ${rules.max}`);
          }
        }

        // 正则表达式验证
        if (rules.pattern && typeof value === 'string') {
          if (!rules.pattern.test(value)) {
            errors.push(`${field} 格式不正确`);
          }
        }

        // 自定义验证
        if (rules.custom) {
          const result = rules.custom(value);
          if (result !== true) {
            errors.push(typeof result === 'string' ? result : `${field} 验证失败`);
          }
        }
      }

      if (errors.length > 0) {
        throw new AppError(errors.join(', '), 400, 'VALIDATION_ERROR');
      }

      next();
    } catch (error) {
      next(error);
    }
  };
};

// 类型验证函数
const validateType = (value: any, type: string): boolean => {
  switch (type) {
    case 'string':
      return typeof value === 'string';
    case 'number':
      return typeof value === 'number' && !isNaN(value);
    case 'boolean':
      return typeof value === 'boolean';
    case 'email':
      return typeof value === 'string' && /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/.test(value);
    case 'array':
      return Array.isArray(value);
    case 'object':
      return typeof value === 'object' && value !== null && !Array.isArray(value);
    default:
      return true;
  }
};

// 常用验证规则
export const commonRules = {
  // 用户名验证
  username: {
    required: true,
    type: 'string' as const,
    minLength: 2,
    maxLength: 30,
    pattern: /^[a-zA-Z0-9_\u4e00-\u9fa5]+$/
  },
  
  // 邮箱验证
  email: {
    required: true,
    type: 'email' as const,
    maxLength: 100
  },
  
  // 密码验证
  password: {
    required: true,
    type: 'string' as const,
    minLength: 6,
    maxLength: 100
  },
  
  // 对话标题验证
  title: {
    required: true,
    type: 'string' as const,
    minLength: 1,
    maxLength: 200
  },
  
  // 消息内容验证
  content: {
    required: true,
    type: 'string' as const,
    minLength: 1,
    maxLength: 50000
  },
  
  // MongoDB ObjectId验证
  objectId: {
    required: true,
    type: 'string' as const,
    pattern: /^[0-9a-fA-F]{24}$/
  },
  
  // 分页参数验证
  page: {
    type: 'number' as const,
    min: 1
  },
  
  limit: {
    type: 'number' as const,
    min: 1,
    max: 100
  }
};

// 预定义验证模式
export const validationSchemas = {
  // 用户注册
  register: {
    username: commonRules.username,
    email: commonRules.email,
    password: commonRules.password
  },
  
  // 用户登录
  login: {
    email: commonRules.email,
    password: commonRules.password
  },
  
  // 创建对话
  createConversation: {
    title: {
      ...commonRules.title,
      required: false // 可以自动生成标题
    }
  },
  
  // 更新对话标题
  updateConversationTitle: {
    title: commonRules.title
  },
  
  // 发送消息
  sendMessage: {
    content: commonRules.content,
    model: {
      type: 'string' as const,
      required: false
    },
    temperature: {
      type: 'number' as const,
      min: 0,
      max: 2,
      required: false
    },
    stream: {
      type: 'boolean' as const,
      required: false
    }
  },

  // 更新用户信息
  updateProfile: {
    username: {
      ...commonRules.username,
      required: false
    },
    avatar: {
      type: 'string' as const,
      required: false,
      maxLength: 500
    }
  },

  // 修改密码
  changePassword: {
    currentPassword: commonRules.password,
    newPassword: commonRules.password
  },

  // 删除账户
  deleteAccount: {
    password: commonRules.password
  },

  // 获取对话
  getConversation: {
    conversationId: commonRules.objectId
  },

  // 更新对话
  updateConversation: {
    conversationId: commonRules.objectId,
    title: commonRules.title
  },

  // 删除对话
  deleteConversation: {
    conversationId: commonRules.objectId
  },

  // 删除消息
  deleteMessage: {
    conversationId: commonRules.objectId,
    messageId: commonRules.objectId
  },

  // 搜索消息
  searchMessages: {
    query: {
      required: true,
      type: 'string' as const,
      minLength: 1,
      maxLength: 100
    }
  },

  // 获取用户详情
  getUserById: {
    userId: commonRules.objectId
  },

  // 更新用户（管理员）
  updateUser: {
    userId: commonRules.objectId,
    username: {
      ...commonRules.username,
      required: false
    },
    email: {
      ...commonRules.email,
      required: false
    },
    avatar: {
      type: 'string' as const,
      required: false,
      maxLength: 500
    },
    isActive: {
      type: 'boolean' as const,
      required: false
    }
  },

  // 删除用户（管理员）
  deleteUser: {
    userId: commonRules.objectId
  },

  // 批量删除用户
  batchDeleteUsers: {
    userIds: {
      required: true,
      type: 'array' as const,
      custom: (value: any) => {
        if (!Array.isArray(value)) return '用户ID列表必须是数组';
        if (value.length === 0) return '用户ID列表不能为空';
        if (value.length > 100) return '一次最多删除100个用户';
        for (const id of value) {
          if (typeof id !== 'string' || !/^[0-9a-fA-F]{24}$/.test(id)) {
            return '用户ID格式无效';
          }
        }
        return true;
      }
    }
  },
  
  // 分页查询
  pagination: {
    page: {
      ...commonRules.page,
      required: false
    },
    limit: {
      ...commonRules.limit,
      required: false
    },
    sort: {
      type: 'string' as const,
      required: false
    }
  }
};

// 参数验证中间件
export const validateParams = validate(
  { id: commonRules.objectId },
  'params'
);

// 分页验证中间件
export const validatePagination = validate(
  validationSchemas.pagination,
  'query'
);