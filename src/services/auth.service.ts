import crypto from "node:crypto";
import { ENV } from "../config/env.ts";
import jwt from "jsonwebtoken";
import { Types } from "mongoose";
import { User } from "../models/User.ts";
import { TokenBlacklist } from "../models/TokenBlacklist.ts";
import { PasswordResetToken } from "../models/PasswordResetToken.ts";
import { sendPasswordResetEmail } from "./mail.service.ts";
import type { IDecodedToken } from "../interfaces/IDecodedToken.interface.ts";

const RESET_TOKEN_TTL_MS = 15 * 60 * 1000;
const MAX_RESET_ATTEMPTS = 5;

export const generateResetCode = (): string => crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");
export const hashResetCode = (code: string): string => crypto.createHash("sha256").update(code).digest("hex");

const safeHashEqual = (a: string, b: string): boolean => {
    const bufA = Buffer.from(a, "hex");
    const bufB = Buffer.from(b, "hex");
    return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
};

export class AuthService {
    static async register(userData: { email: string; passwordHash: string; username?: string}) {
        if (await User.exists({ email: userData.email })) {
            throw Object.assign(new Error("Este email já foi cadastrado"), { status: 409 });
        }
        return await User.create(userData);
    }

    static async login(email: string, password: string) {
        const usuario = await User.findOne({ email });
        if (!usuario) throw Object.assign(new Error("Email ou senha inválidos"), { status: 401 });

        if (!(await usuario.verifyPassword(password))) {
            throw Object.assign(new Error("Email ou senha inválidos"), { status: 401 });
        }

        const token = jwt.sign(
            {
                id: usuario._id.toString(),
                email: usuario.email,
                username: usuario.username,
                tokenVersion: usuario.tokenVersion ?? 0,
            },
            ENV.JWT_SECRET,
            { algorithm: "HS256", expiresIn: "5m" }
        );
        return { usuario, token };
    }

    static async logout(token: string, userId: string) {
        const decoded = jwt.verify(token, ENV.JWT_SECRET, { algorithms: ['HS256'] }) as IDecodedToken;
        if (!decoded.exp) throw new Error("Autorização inválida");

        await TokenBlacklist.create({
            token,
            userId: new Types.ObjectId(userId),
            expiresAt: new Date(decoded.exp * 1000),
        });

        return { message: "Logout realizado com sucesso" };
    }

    static async isTokenBlacklisted(token: string): Promise<boolean> {
        return !!(await TokenBlacklist.exists({ token }));
    }

    static async requestPasswordReset(email: string): Promise<void> {
        const usuario = await User.findOne({ email });
        if (!usuario) return;

        await PasswordResetToken.deleteMany({ userId: usuario._id });

        const code = generateResetCode();
        await PasswordResetToken.create({
            tokenHash: hashResetCode(code),
            userId: usuario._id,
            expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS),
        });

        await sendPasswordResetEmail(usuario.email, code);
    }

    static async resetPassword(email: string, code: string, newPassword: string): Promise<void> {
        const usuario = await User.findOne({ email });
        if (!usuario) {
            throw Object.assign(new Error("Código inválido ou expirado"), { status: 400 });
        }

        const resetDoc = await PasswordResetToken.findOne({
            userId: usuario._id,
            expiresAt: { $gt: new Date() },
        });
        if (!resetDoc) {
            throw Object.assign(new Error("Código inválido ou expirado"), { status: 400 });
        }

        const expectedHash = hashResetCode(code);
        if (!safeHashEqual(resetDoc.tokenHash, expectedHash)) {
            const nextAttempts = (resetDoc.attempts ?? 0) + 1;
            if (nextAttempts >= MAX_RESET_ATTEMPTS) {
                await PasswordResetToken.deleteOne({ _id: resetDoc._id });
            } else {
                await PasswordResetToken.updateOne({ _id: resetDoc._id }, { $inc: { attempts: 1 } });
            }
            throw Object.assign(new Error("Código inválido ou expirado"), { status: 400 });
        }

        const consumed = await PasswordResetToken.findOneAndDelete({
            _id: resetDoc._id,
            tokenHash: expectedHash,
            expiresAt: { $gt: new Date() },
        });
        if (!consumed) {
            throw Object.assign(new Error("Código inválido ou expirado"), { status: 400 });
        }

        usuario.passwordHash = newPassword;
        usuario.tokenVersion = (usuario.tokenVersion ?? 0) + 1;
        await usuario.save();
    }
}
