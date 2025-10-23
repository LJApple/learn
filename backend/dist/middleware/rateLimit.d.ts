import { Request, Response, NextFunction } from 'express';
interface RateLimitConfig {
    windowMs: number;
    max: number;
    message?: string;
    keyGenerator?: (req: Request) => string;
    skipSuccessfulRequests?: boolean;
    skipFailedRequests?: boolean;
}
export declare const rateLimit: (config: RateLimitConfig) => (req: Request, res: Response, next: NextFunction) => void;
export declare const rateLimitConfigs: {
    general: (req: Request, res: Response, next: NextFunction) => void;
    auth: (req: Request, res: Response, next: NextFunction) => void;
    chat: (req: Request, res: Response, next: NextFunction) => void;
    upload: (req: Request, res: Response, next: NextFunction) => void;
    register: (req: Request, res: Response, next: NextFunction) => void;
    passwordReset: (req: Request, res: Response, next: NextFunction) => void;
};
export declare const userRateLimit: (config: Omit<RateLimitConfig, "keyGenerator">) => (req: Request, res: Response, next: NextFunction) => void;
export declare const ipRateLimit: (config: Omit<RateLimitConfig, "keyGenerator">) => (req: Request, res: Response, next: NextFunction) => void;
export {};
//# sourceMappingURL=rateLimit.d.ts.map