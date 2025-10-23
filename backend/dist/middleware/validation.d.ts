import { Request, Response, NextFunction } from 'express';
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
export declare const validate: (schema: ValidationSchema, source?: "body" | "query" | "params") => (req: Request, res: Response, next: NextFunction) => void;
export declare const commonRules: {
    username: {
        required: boolean;
        type: "string";
        minLength: number;
        maxLength: number;
        pattern: RegExp;
    };
    email: {
        required: boolean;
        type: "email";
        maxLength: number;
    };
    password: {
        required: boolean;
        type: "string";
        minLength: number;
        maxLength: number;
    };
    title: {
        required: boolean;
        type: "string";
        minLength: number;
        maxLength: number;
    };
    content: {
        required: boolean;
        type: "string";
        minLength: number;
        maxLength: number;
    };
    objectId: {
        required: boolean;
        type: "string";
        pattern: RegExp;
    };
    page: {
        type: "number";
        min: number;
    };
    limit: {
        type: "number";
        min: number;
        max: number;
    };
};
export declare const validationSchemas: {
    register: {
        username: {
            required: boolean;
            type: "string";
            minLength: number;
            maxLength: number;
            pattern: RegExp;
        };
        email: {
            required: boolean;
            type: "email";
            maxLength: number;
        };
        password: {
            required: boolean;
            type: "string";
            minLength: number;
            maxLength: number;
        };
    };
    login: {
        email: {
            required: boolean;
            type: "email";
            maxLength: number;
        };
        password: {
            required: boolean;
            type: "string";
            minLength: number;
            maxLength: number;
        };
    };
    createConversation: {
        title: {
            required: boolean;
            type: "string";
            minLength: number;
            maxLength: number;
        };
    };
    updateConversationTitle: {
        title: {
            required: boolean;
            type: "string";
            minLength: number;
            maxLength: number;
        };
    };
    sendMessage: {
        content: {
            required: boolean;
            type: "string";
            minLength: number;
            maxLength: number;
        };
        model: {
            type: "string";
            required: boolean;
        };
        temperature: {
            type: "number";
            min: number;
            max: number;
            required: boolean;
        };
        stream: {
            type: "boolean";
            required: boolean;
        };
    };
    updateProfile: {
        username: {
            required: boolean;
            type: "string";
            minLength: number;
            maxLength: number;
            pattern: RegExp;
        };
        avatar: {
            type: "string";
            required: boolean;
            maxLength: number;
        };
    };
    changePassword: {
        currentPassword: {
            required: boolean;
            type: "string";
            minLength: number;
            maxLength: number;
        };
        newPassword: {
            required: boolean;
            type: "string";
            minLength: number;
            maxLength: number;
        };
    };
    deleteAccount: {
        password: {
            required: boolean;
            type: "string";
            minLength: number;
            maxLength: number;
        };
    };
    getConversation: {
        conversationId: {
            required: boolean;
            type: "string";
            pattern: RegExp;
        };
    };
    updateConversation: {
        conversationId: {
            required: boolean;
            type: "string";
            pattern: RegExp;
        };
        title: {
            required: boolean;
            type: "string";
            minLength: number;
            maxLength: number;
        };
    };
    deleteConversation: {
        conversationId: {
            required: boolean;
            type: "string";
            pattern: RegExp;
        };
    };
    deleteMessage: {
        conversationId: {
            required: boolean;
            type: "string";
            pattern: RegExp;
        };
        messageId: {
            required: boolean;
            type: "string";
            pattern: RegExp;
        };
    };
    searchMessages: {
        query: {
            required: boolean;
            type: "string";
            minLength: number;
            maxLength: number;
        };
    };
    getUserById: {
        userId: {
            required: boolean;
            type: "string";
            pattern: RegExp;
        };
    };
    updateUser: {
        userId: {
            required: boolean;
            type: "string";
            pattern: RegExp;
        };
        username: {
            required: boolean;
            type: "string";
            minLength: number;
            maxLength: number;
            pattern: RegExp;
        };
        email: {
            required: boolean;
            type: "email";
            maxLength: number;
        };
        avatar: {
            type: "string";
            required: boolean;
            maxLength: number;
        };
        isActive: {
            type: "boolean";
            required: boolean;
        };
    };
    deleteUser: {
        userId: {
            required: boolean;
            type: "string";
            pattern: RegExp;
        };
    };
    batchDeleteUsers: {
        userIds: {
            required: boolean;
            type: "array";
            custom: (value: any) => true | "用户ID列表不能为空" | "用户ID列表必须是数组" | "一次最多删除100个用户" | "用户ID格式无效";
        };
    };
    pagination: {
        page: {
            required: boolean;
            type: "number";
            min: number;
        };
        limit: {
            required: boolean;
            type: "number";
            min: number;
            max: number;
        };
        sort: {
            type: "string";
            required: boolean;
        };
    };
};
export declare const validateParams: (req: Request, res: Response, next: NextFunction) => void;
export declare const validatePagination: (req: Request, res: Response, next: NextFunction) => void;
export {};
//# sourceMappingURL=validation.d.ts.map