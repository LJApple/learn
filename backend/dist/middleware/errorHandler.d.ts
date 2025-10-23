import { Request, Response, NextFunction } from 'express';
export declare class AppError extends Error {
    statusCode: number;
    code?: string;
    isOperational: boolean;
    constructor(message: string, statusCode: number, code?: string);
}
export declare const notFound: (req: Request, res: Response, next: NextFunction) => void;
export declare const errorHandler: (error: Error | AppError, req: Request, res: Response, next: NextFunction) => void;
export declare const asyncHandler: (fn: Function) => (req: Request, res: Response, next: NextFunction) => void;
export declare const createError: {
    badRequest: (message?: string, code?: string) => AppError;
    unauthorized: (message?: string, code?: string) => AppError;
    forbidden: (message?: string, code?: string) => AppError;
    notFound: (message?: string, code?: string) => AppError;
    conflict: (message?: string, code?: string) => AppError;
    tooManyRequests: (message?: string, code?: string) => AppError;
    internal: (message?: string, code?: string) => AppError;
};
//# sourceMappingURL=errorHandler.d.ts.map