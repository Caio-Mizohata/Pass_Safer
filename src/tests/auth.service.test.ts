import { describe, it, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { Types } from "mongoose";
import { setupTestEnv } from "./helpers/env.ts";

setupTestEnv();

const { ENV } = await import("../config/env.ts");
const { User } = await import("../models/User.ts");
const { TokenBlacklist } = await import("../models/TokenBlacklist.ts");
const { PasswordResetToken } = await import("../models/PasswordResetToken.ts");
const { AuthService, hashResetCode } = await import("../services/auth.service.ts");

describe("AuthService", () => {
    afterEach(() => {
        mock.restoreAll();
    });

    it("register cria usuario novo e lanca 409 quando email ja existe", async () => {
        mock.method(User, "exists", async () => ({ _id: new Types.ObjectId() }));
        await assert.rejects(
            () => AuthService.register({ email: "dup@example.com", passwordHash: "Password123" }),
            (err: Error & { status?: number }) => err.status === 409
        );

        mock.restoreAll();
        mock.method(User, "exists", async () => null);
        const createMock = mock.method(User, "create", async (data: unknown) => data);
        await AuthService.register({ email: "new@example.com", passwordHash: "Password123", username: "Caio" });
        assert.equal(createMock.mock.callCount(), 1);
    });

    it("login emite JWT HS256 com expiracao de 5 minutos e tokenVersion", async () => {
        const userId = new Types.ObjectId();
        mock.method(User, "findOne", async () => ({
            _id: userId,
            email: "user@example.com",
            username: "Caio",
            tokenVersion: 2,
            verifyPassword: async (pwd: string) => pwd === "SenhaCerta123",
        }));

        const { token } = await AuthService.login("user@example.com", "SenhaCerta123");
        const decoded = jwt.verify(token, ENV.JWT_SECRET, { algorithms: ["HS256"] }) as {
            id: string;
            tokenVersion: number;
            iat: number;
            exp: number;
        };

        assert.equal(decoded.id, userId.toString());
        assert.equal(decoded.tokenVersion, 2);
        assert.equal(decoded.exp - decoded.iat, 300);

        await assert.rejects(
            () => AuthService.login("user@example.com", "SenhaErrada"),
            (err: Error & { status?: number }) => err.status === 401
        );
    });

    it("logout registra JWT valido na TokenBlacklist", async () => {
        const userId = new Types.ObjectId().toString();
        const token = jwt.sign({ id: userId, email: "a@b.com" }, ENV.JWT_SECRET, {
            algorithm: "HS256",
            expiresIn: "5m",
        });

        const createMock = mock.method(TokenBlacklist, "create", async (doc: unknown) => doc);
        const result = await AuthService.logout(token, userId);

        assert.equal(result.message, "Logout realizado com sucesso");
        assert.equal(createMock.mock.callCount(), 1);
    });

    it("requestPasswordReset retorna silenciosamente quando email nao existe (anti-enumeracao)", async () => {
        mock.method(User, "findOne", async () => null);
        const createMock = mock.method(PasswordResetToken, "create", async (doc: unknown) => doc);

        await AuthService.requestPasswordReset("naoexiste@example.com");
        assert.equal(createMock.mock.callCount(), 0);
    });

    it("resetPassword incrementa attempts no erro, deleta na 5a tentativa e consome no acerto", async () => {
        const userId = new Types.ObjectId();
        const resetId = new Types.ObjectId();
        const validCode = "482913";
        const validHash = hashResetCode(validCode);

        let savedPassword = "";
        let currentTokenVersion = 1;
        mock.method(User, "findOne", async () => ({
            _id: userId,
            email: "user@example.com",
            tokenVersion: currentTokenVersion,
            set passwordHash(v: string) {
                savedPassword = v;
            },
            set tokenVersion(v: number) {
                currentTokenVersion = v;
            },
            get tokenVersion() {
                return currentTokenVersion;
            },
            save: async () => undefined,
        }));

        // 1a tentativa incorreta -> incrementa attempts
        mock.method(PasswordResetToken, "findOne", async () => ({
            _id: resetId,
            userId,
            tokenHash: validHash,
            attempts: 0,
        }));
        const updateMock = mock.method(PasswordResetToken, "updateOne", async () => ({ modifiedCount: 1 }));
        await assert.rejects(
            () => AuthService.resetPassword("user@example.com", "000000", "NovaSenha123"),
            (err: Error & { status?: number }) => err.status === 400
        );
        assert.equal(updateMock.mock.callCount(), 1);

        // 5a tentativa incorreta -> deleta o documento de reset
        mock.method(PasswordResetToken, "findOne", async () => ({
            _id: resetId,
            userId,
            tokenHash: validHash,
            attempts: 4,
        }));
        const deleteMock = mock.method(PasswordResetToken, "deleteOne", async () => ({ deletedCount: 1 }));
        await assert.rejects(
            () => AuthService.resetPassword("user@example.com", "999999", "NovaSenha123"),
            (err: Error & { status?: number }) => err.status === 400
        );
        assert.equal(deleteMock.mock.callCount(), 1);

        // Codigo correto -> consome atomicamente, troca senha e incrementa tokenVersion
        mock.method(PasswordResetToken, "findOne", async () => ({
            _id: resetId,
            userId,
            tokenHash: validHash,
            attempts: 0,
        }));
        const consumeMock = mock.method(PasswordResetToken, "findOneAndDelete", async () => ({ _id: resetId }));

        await AuthService.resetPassword("user@example.com", validCode, "NovaSenha123");
        assert.equal(consumeMock.mock.callCount(), 1);
        assert.equal(savedPassword, "NovaSenha123");
        assert.equal(currentTokenVersion, 2);
    });
});
