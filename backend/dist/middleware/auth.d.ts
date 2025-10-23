import { Response, NextFunction } from 'express';
import { AuthenticatedRequest, IAuthPayload } from '../types';
export declare const authenticate: (req: AuthenticatedRequest, res: Response, next: NextFunction) => Promise<void>;
export declare const optionalAuth: (req: AuthenticatedRequest, res: Response, next: NextFunction) => Promise<void>;
export declare const generateToken: (payload: {
    userId: string;
    username: string;
    email: string;
}) => string;
export declare const verifyToken: (token: string) => IAuthPayload;
export declare const refreshToken: (req: AuthenticatedRequest, res: Response, next: NextFunction) => Promise<void>;
//# sourceMappingURL=auth.d.ts.map