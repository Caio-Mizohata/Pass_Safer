import type { Request, Response, NextFunction } from 'express';
import { AuthService } from '../services/auth.service.ts';
import type { AuthenticatedRequest } from '../types/authRequest.type.ts';
import {
    AUTH_COOKIE_NAME,
    AUTH_COOKIE_OPTIONS,
    CLEAR_AUTH_COOKIE_OPTIONS,
    extractAuthToken,
} from '../middlewares/auth.middleware.ts';
import { RegisterSchema, LoginSchema, ForgotPasswordSchema, ResetPasswordSchema } from '../schemas/auth.schema.ts';
import { z } from 'zod';

export class AuthController {
    static async register(req: Request, res: Response, next: NextFunction) {
        try {
            const parsedData = RegisterSchema.safeParse(req.body);
            if (!parsedData.success) {
                const error: z.ZodError & { status?: number } = parsedData.error;
                error.status = 400;
                return next(error);
            }
            const { username, email, password } = parsedData.data;
            await AuthService.register({ email, passwordHash: password, ...(username ? { username } : {}) });
            res.status(201).json({ error: false, message: 'Usuário registrado com sucesso' });
        } catch (error) {
            next(error);
        }
    }

    static async login(req: Request, res: Response, next: NextFunction) {
        try {
            const parsedData = LoginSchema.safeParse(req.body);
            if (!parsedData.success) {
                const error = parsedData.error as z.ZodError & { status?: number };
                error.status = 400;
                return next(error);
            }
            const { email, password } = parsedData.data;
            const { usuario, token } = await AuthService.login(email, password);
            res.cookie(AUTH_COOKIE_NAME, token, AUTH_COOKIE_OPTIONS);
            res.json({
                error: false,
                message: 'Login bem-sucedido',
                usuario: { id: usuario.id, username: usuario.username ?? null },
            });
        } catch (error) {
            next(error);
        }
    }

    static async me(req: AuthenticatedRequest, res: Response, next: NextFunction) {
        try {
            if (!req.user) {
                res.status(401).json({ error: true, message: 'Autenticação necessária' });
                return;
            }
            res.status(200).json({
                error: false,
                usuario: { id: req.user.id, username: req.user.username ?? null },
            });
        } catch (error) {
            next(error);
        }
    }

    static async logout(req: AuthenticatedRequest, res: Response, next: NextFunction) {
        try {
            const token = extractAuthToken(req);
            if (!token || !req.user) {
                res.clearCookie(AUTH_COOKIE_NAME, CLEAR_AUTH_COOKIE_OPTIONS);
                res.status(401).json({ error: true, message: 'Autenticação necessária' });
                return;
            }
            await AuthService.logout(token, req.user.id);
            res.clearCookie(AUTH_COOKIE_NAME, CLEAR_AUTH_COOKIE_OPTIONS);
            res.json({ error: false, message: 'Logout realizado com sucesso' });
        } catch (error) {
            next(error);
        }
    }

    static async forgotPassword(req: Request, res: Response, next: NextFunction) {
        try {
            const parsedData = ForgotPasswordSchema.safeParse(req.body);
            if (!parsedData.success) {
                const error = parsedData.error as z.ZodError & { status?: number };
                error.status = 400;
                return next(error);
            }
            await AuthService.requestPasswordReset(parsedData.data.email);
            res.status(200).json({
                error: false,
                message: 'Se o email estiver cadastrado, as instruções de redefinição foram enviadas',
            });
        } catch (error) {
            next(error);
        }
    }

    static async resetPassword(req: Request, res: Response, next: NextFunction) {
        try {
            const parsedData = ResetPasswordSchema.safeParse(req.body);
            if (!parsedData.success) {
                const error = parsedData.error as z.ZodError & { status?: number };
                error.status = 400;
                return next(error);
            }
            await AuthService.resetPassword(
                parsedData.data.email,
                parsedData.data.code,
                parsedData.data.newPassword
            );
            res.status(200).json({ error: false, message: 'Senha redefinida com sucesso' });
        } catch (error) {
            next(error);
        }
    }
}
