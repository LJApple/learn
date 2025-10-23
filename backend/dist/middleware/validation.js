"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validatePagination = exports.validateParams = exports.validationSchemas = exports.commonRules = exports.validate = void 0;
const errorHandler_1 = require("./errorHandler");
const validate = (schema, source = 'body') => {
    return (req, res, next) => {
        try {
            const data = req[source];
            const errors = [];
            for (const [field, rules] of Object.entries(schema)) {
                const value = data[field];
                if (rules.required && (value === undefined || value === null || value === '')) {
                    errors.push(`${field} 是必需的`);
                    continue;
                }
                if (value === undefined || value === null) {
                    continue;
                }
                if (rules.type) {
                    if (!validateType(value, rules.type)) {
                        errors.push(`${field} 类型错误，期望 ${rules.type}`);
                        continue;
                    }
                }
                if (rules.type === 'string' && typeof value === 'string') {
                    if (rules.minLength && value.length < rules.minLength) {
                        errors.push(`${field} 长度不能少于 ${rules.minLength} 个字符`);
                    }
                    if (rules.maxLength && value.length > rules.maxLength) {
                        errors.push(`${field} 长度不能超过 ${rules.maxLength} 个字符`);
                    }
                }
                if (rules.type === 'number' && typeof value === 'number') {
                    if (rules.min !== undefined && value < rules.min) {
                        errors.push(`${field} 不能小于 ${rules.min}`);
                    }
                    if (rules.max !== undefined && value > rules.max) {
                        errors.push(`${field} 不能大于 ${rules.max}`);
                    }
                }
                if (rules.pattern && typeof value === 'string') {
                    if (!rules.pattern.test(value)) {
                        errors.push(`${field} 格式不正确`);
                    }
                }
                if (rules.custom) {
                    const result = rules.custom(value);
                    if (result !== true) {
                        errors.push(typeof result === 'string' ? result : `${field} 验证失败`);
                    }
                }
            }
            if (errors.length > 0) {
                throw new errorHandler_1.AppError(errors.join(', '), 400, 'VALIDATION_ERROR');
            }
            next();
        }
        catch (error) {
            next(error);
        }
    };
};
exports.validate = validate;
const validateType = (value, type) => {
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
exports.commonRules = {
    username: {
        required: true,
        type: 'string',
        minLength: 2,
        maxLength: 30,
        pattern: /^[a-zA-Z0-9_\u4e00-\u9fa5]+$/
    },
    email: {
        required: true,
        type: 'email',
        maxLength: 100
    },
    password: {
        required: true,
        type: 'string',
        minLength: 6,
        maxLength: 100
    },
    title: {
        required: true,
        type: 'string',
        minLength: 1,
        maxLength: 200
    },
    content: {
        required: true,
        type: 'string',
        minLength: 1,
        maxLength: 50000
    },
    objectId: {
        required: true,
        type: 'string',
        pattern: /^[0-9a-fA-F]{24}$/
    },
    page: {
        type: 'number',
        min: 1
    },
    limit: {
        type: 'number',
        min: 1,
        max: 100
    }
};
exports.validationSchemas = {
    register: {
        username: exports.commonRules.username,
        email: exports.commonRules.email,
        password: exports.commonRules.password
    },
    login: {
        email: exports.commonRules.email,
        password: exports.commonRules.password
    },
    createConversation: {
        title: {
            ...exports.commonRules.title,
            required: false
        }
    },
    updateConversationTitle: {
        title: exports.commonRules.title
    },
    sendMessage: {
        content: exports.commonRules.content,
        model: {
            type: 'string',
            required: false
        },
        temperature: {
            type: 'number',
            min: 0,
            max: 2,
            required: false
        },
        stream: {
            type: 'boolean',
            required: false
        }
    },
    updateProfile: {
        username: {
            ...exports.commonRules.username,
            required: false
        },
        avatar: {
            type: 'string',
            required: false,
            maxLength: 500
        }
    },
    changePassword: {
        currentPassword: exports.commonRules.password,
        newPassword: exports.commonRules.password
    },
    deleteAccount: {
        password: exports.commonRules.password
    },
    getConversation: {
        conversationId: exports.commonRules.objectId
    },
    updateConversation: {
        conversationId: exports.commonRules.objectId,
        title: exports.commonRules.title
    },
    deleteConversation: {
        conversationId: exports.commonRules.objectId
    },
    deleteMessage: {
        conversationId: exports.commonRules.objectId,
        messageId: exports.commonRules.objectId
    },
    searchMessages: {
        query: {
            required: true,
            type: 'string',
            minLength: 1,
            maxLength: 100
        }
    },
    getUserById: {
        userId: exports.commonRules.objectId
    },
    updateUser: {
        userId: exports.commonRules.objectId,
        username: {
            ...exports.commonRules.username,
            required: false
        },
        email: {
            ...exports.commonRules.email,
            required: false
        },
        avatar: {
            type: 'string',
            required: false,
            maxLength: 500
        },
        isActive: {
            type: 'boolean',
            required: false
        }
    },
    deleteUser: {
        userId: exports.commonRules.objectId
    },
    batchDeleteUsers: {
        userIds: {
            required: true,
            type: 'array',
            custom: (value) => {
                if (!Array.isArray(value))
                    return '用户ID列表必须是数组';
                if (value.length === 0)
                    return '用户ID列表不能为空';
                if (value.length > 100)
                    return '一次最多删除100个用户';
                for (const id of value) {
                    if (typeof id !== 'string' || !/^[0-9a-fA-F]{24}$/.test(id)) {
                        return '用户ID格式无效';
                    }
                }
                return true;
            }
        }
    },
    pagination: {
        page: {
            ...exports.commonRules.page,
            required: false
        },
        limit: {
            ...exports.commonRules.limit,
            required: false
        },
        sort: {
            type: 'string',
            required: false
        }
    }
};
exports.validateParams = (0, exports.validate)({ id: exports.commonRules.objectId }, 'params');
exports.validatePagination = (0, exports.validate)(exports.validationSchemas.pagination, 'query');
//# sourceMappingURL=validation.js.map