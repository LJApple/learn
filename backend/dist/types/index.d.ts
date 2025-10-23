import { Request } from 'express';
import { JwtPayload } from 'jsonwebtoken';
declare global {
    namespace Express {
        interface Request {
            id?: string;
            startTime?: number;
            user?: {
                id: string;
                username: string;
                email: string;
            };
        }
    }
}
export interface IUser {
    _id: string;
    username: string;
    email: string;
    password: string;
    avatar?: string;
    createdAt: Date;
    updatedAt: Date;
}
export interface IUserInput {
    username: string;
    email: string;
    password: string;
    avatar?: string;
}
export interface IUserResponse {
    _id: string;
    username: string;
    email: string;
    avatar?: string;
    createdAt: Date;
    updatedAt: Date;
}
export interface IConversation {
    _id: string;
    userId: string;
    title: string;
    messages: string[];
    createdAt: Date;
    updatedAt: Date;
}
export interface IConversationInput {
    title: string;
    userId: string;
}
export interface IConversationResponse {
    _id: string;
    userId: string;
    title: string;
    messageCount: number;
    lastMessage?: IMessageResponse;
    createdAt: Date;
    updatedAt: Date;
}
export interface IMessage {
    _id: string;
    conversationId: string;
    role: 'user' | 'assistant';
    content: string;
    metadata?: {
        model?: string;
        tokens?: number;
        timestamp?: Date;
    };
    createdAt: Date;
    updatedAt: Date;
}
export interface IMessageInput {
    conversationId: string;
    role: 'user' | 'assistant';
    content: string;
    metadata?: {
        model?: string;
        tokens?: number;
    };
}
export interface IMessageResponse {
    _id: string;
    conversationId: string;
    role: 'user' | 'assistant';
    content: string;
    metadata?: {
        model?: string;
        tokens?: number;
        timestamp?: Date;
    };
    createdAt: Date;
    updatedAt: Date;
}
export interface IAuthPayload extends JwtPayload {
    id: string;
    userId: string;
    username: string;
    email: string;
}
export interface AuthenticatedRequest extends Request {
    user?: IAuthPayload;
}
export interface ILoginInput {
    email: string;
    password: string;
}
export interface IRegisterInput {
    username: string;
    email: string;
    password: string;
}
export interface IAuthResponse {
    user: IUserResponse;
    token: string;
    expiresIn: string;
}
export interface IAIMessage {
    role: 'user' | 'assistant' | 'system';
    content: string;
}
export interface IAIRequest {
    messages: IAIMessage[];
    model?: string;
    temperature?: number;
    max_tokens?: number;
    stream?: boolean;
}
export interface IAIResponse {
    id: string;
    object: string;
    created: number;
    model: string;
    choices: {
        index: number;
        message: {
            role: string;
            content: string;
        };
        finish_reason: string;
    }[];
    usage: {
        prompt_tokens: number;
        completion_tokens: number;
        total_tokens: number;
    };
}
export interface IAIStreamChunk {
    id: string;
    object: string;
    created: number;
    model: string;
    choices: {
        index: number;
        delta: {
            role?: string;
            content?: string;
        };
        finish_reason?: string;
    }[];
}
export interface IApiResponse<T = any> {
    success: boolean;
    data?: T;
    message?: string;
    error?: string;
}
export interface IApiError {
    message: string;
    status: number;
    code?: string;
}
export interface IPaginationQuery {
    page?: number;
    limit?: number;
    sort?: string;
    order?: 'asc' | 'desc';
}
export interface IPaginationResponse<T> {
    data: T[];
    pagination: {
        page: number;
        limit: number;
        total: number;
        pages: number;
        hasNext: boolean;
        hasPrev: boolean;
    };
}
export interface IChatRequest {
    message: string;
    conversationId?: string;
    model?: string;
    temperature?: number;
    stream?: boolean;
}
export interface IChatResponse {
    message: IMessageResponse;
    conversation: IConversationResponse;
}
export interface IFileUpload {
    fieldname: string;
    originalname: string;
    encoding: string;
    mimetype: string;
    size: number;
    destination: string;
    filename: string;
    path: string;
}
export interface IEnvConfig {
    PORT: number;
    NODE_ENV: string;
    MONGODB_URI: string;
    JWT_SECRET: string;
    JWT_EXPIRES_IN: string;
    DEEPSEEK_API_KEY: string;
    DEEPSEEK_API_URL: string;
    FRONTEND_URL: string;
    MAX_FILE_SIZE: number;
    UPLOAD_PATH: string;
}
//# sourceMappingURL=index.d.ts.map