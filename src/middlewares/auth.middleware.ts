import type { Request, Response, NextFunction, CookieOptions } from 'express';
import type { AuthenticatedRequest } from '../types/authRequest.type.ts';
import type { IDecodedToken } from '../interfaces/IDecodedToken.interface.ts';
import jwt from 'jsonwebtoken';
import { ENV } from '../config/env.ts';
import { TokenBlacklist } from '../models/TokenBlacklist.ts';
import { User } from '../models/User.ts';
import { Types } from 'mongoose';

const isProd = ENV.NODE_ENV === 'production';

export const SESSION_MAX_AGE_MS = 5 * 60 * 1000;
export const AUTH_COOKIE_NAME = isProd ? '__Host-pass_safer-session' : 'pass_safer-session';

export const CLEAR_AUTH_COOKIE_OPTIONS: CookieOptions = {
    httpOnly: true,
    sameSite: 'strict',
    secure: isProd,
    path: '/',
};

export const AUTH_COOKIE_OPTIONS: CookieOptions = {
    ...CLEAR_AUTH_COOKIE_OPTIONS,
    maxAge: SESSION_MAX_AGE_MS,
};

export function extractAuthToken(req: Pick<Request, 'cookies' | 'headers'>): string | null {
    const cookieToken = req.cookies?.[AUTH_COOKIE_NAME];
    if (typeof cookieToken === 'string' && cookieToken.trim()) {
        return cookieToken.trim();
    }

    const authHeader = req.headers.authorization;
    if (authHeader?.startsWith('Bearer ')) {
        const bearerToken = authHeader.slice(7).trim();
        if (bearerToken) return bearerToken;
    }

    return null;
}

export const authMiddleware = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    const token = extractAuthToken(req);

    if (!token) {
        res.status(401).json({ error: true, message: 'Autenticação necessária' });
        return;
    }

    try {
        if (await TokenBlacklist.exists({ token })) {
            res.status(401).json({ error: true, message: 'Credenciais expiradas' });
            return;
        }

        const decoded = jwt.verify(token, ENV.JWT_SECRET, { algorithms: ['HS256'] }) as IDecodedToken;

        if (typeof decoded !== 'object' || !decoded || !('id' in decoded) || !Types.ObjectId.isValid(decoded.id)) {
            res.status(401).json({ error: true, message: 'Credenciais malformadas ou inválidas' });
            return;
        }

        const user = await User.findById(decoded.id).select('tokenVersion username').lean();
        if (!user || (decoded.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) {
            res.status(401).json({ error: true, message: 'Credenciais expiradas' });
            return;
        }

        req.user = user.username ? { ...decoded, username: user.username } : decoded;
        next();
    } catch {
        res.status(401).json({ error: true, message: 'Credenciais inválidas' });
    }
};
