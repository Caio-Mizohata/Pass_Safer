import { describe, it, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { Types } from "mongoose";
import { z } from "zod";
import type { Request, Response } from "express";
import type { AuthenticatedRequest } from "../types/authRequest.type.ts";
import { setupTestEnv } from "./helpers/env.ts";

setupTestEnv();

const { ENV } = await import("../config/env.ts");
const { User } = await import("../models/User.ts");
const { TokenBlacklist } = await import("../models/TokenBlacklist.ts");
const { AUTH_COOKIE_NAME, authMiddleware } = await import("../middlewares/auth.middleware.ts");
const { errorHandler } = await import("../middlewares/error.middleware.ts");
const { corsOptions } = await import("../middlewares/cors.middleware.ts");

function createMockRes() {
    let statusCode = 200;
    let body: unknown = null;
    const res = {
        status(code: number) {
            statusCode = code;
            return res;
        },
        json(payload: unknown) {
            body = payload;
            return res;
        },
    } as unknown as Response;

    return {
        res,
        getStatus: () => statusCode,
        getBody: () => body as Record<string, unknown>,
    };
}

describe("authMiddleware", () => {
    afterEach(() => {
        mock.restoreAll();
    });

    it("retorna 401 quando nao ha cookie nem header Authorization", async () => {
        const req = { cookies: {}, headers: {} } as unknown as AuthenticatedRequest;
        const { res, getStatus } = createMockRes();
        let nextCalled = false;

        await authMiddleware(req, res, () => {
            nextCalled = true;
        });

        assert.equal(getStatus(), 401);
        assert.equal(nextCalled, false);
    });

    it("retorna 401 quando token esta na TokenBlacklist", async () => {
        const userId = new Types.ObjectId().toString();
        const token = jwt.sign({ id: userId, email: "a@b.com", tokenVersion: 0 }, ENV.JWT_SECRET, {
            algorithm: "HS256",
            expiresIn: "5m",
        });

        mock.method(TokenBlacklist, "exists", async () => ({ _id: new Types.ObjectId() }));

        const req = { cookies: { [AUTH_COOKIE_NAME]: token }, headers: {} } as unknown as AuthenticatedRequest;
        const { res, getStatus, getBody } = createMockRes();
        let nextCalled = false;

        await authMiddleware(req, res, () => {
            nextCalled = true;
        });

        assert.equal(getStatus(), 401);
        assert.equal(getBody().message, "Credenciais expiradas");
        assert.equal(nextCalled, false);
    });

    it("rejeita JWT com tokenVersion desatualizado e aceita cookie httpOnly valido", async () => {
        const userId = new Types.ObjectId().toString();
        const staleToken = jwt.sign({ id: userId, email: "a@b.com", tokenVersion: 0 }, ENV.JWT_SECRET, {
            algorithm: "HS256",
            expiresIn: "5m",
        });

        mock.method(TokenBlacklist, "exists", async () => null);
        mock.method(User, "findById", () => ({
            select: () => ({
                lean: async () => ({ tokenVersion: 1, username: "Caio" }),
            }),
        }));

        const staleReq = { cookies: { [AUTH_COOKIE_NAME]: staleToken }, headers: {} } as unknown as AuthenticatedRequest;
        const staleRes = createMockRes();
        await authMiddleware(staleReq, staleRes.res, () => {
            assert.fail("nao deveria chamar next para tokenVersion antigo");
        });
        assert.equal(staleRes.getStatus(), 401);

        const freshToken = jwt.sign({ id: userId, email: "a@b.com", tokenVersion: 1 }, ENV.JWT_SECRET, {
            algorithm: "HS256",
            expiresIn: "5m",
        });
        const freshReq = { cookies: { [AUTH_COOKIE_NAME]: freshToken }, headers: {} } as unknown as AuthenticatedRequest;
        const freshRes = createMockRes();
        let nextCalled = false;

        await authMiddleware(freshReq, freshRes.res, () => {
            nextCalled = true;
        });

        assert.equal(nextCalled, true);
        assert.equal(freshReq.user?.id, userId);
        assert.equal(freshReq.user?.username, "Caio");
    });
});

describe("errorHandler", () => {
    afterEach(() => {
        mock.restoreAll();
    });

    it("mapeia EBADCSRFTOKEN para 403, ZodError para 400 e mascara erros 500", () => {
        mock.method(console, "error", () => undefined);
        const req = {} as Request;
        const noop = () => undefined;

        const csrfRes = createMockRes();
        errorHandler({ code: "EBADCSRFTOKEN" }, req, csrfRes.res, noop);
        assert.equal(csrfRes.getStatus(), 403);

        const parsed = z.object({ email: z.string({ error: "Campo obrigatorio" }) }).safeParse({});
        assert.equal(parsed.success, false);
        const zodRes = createMockRes();
        errorHandler(parsed.error, req, zodRes.res, noop);
        assert.equal(zodRes.getStatus(), 400);
        assert.match(String(zodRes.getBody().message), /Campo obrigatorio/);

        const clientRes = createMockRes();
        errorHandler(Object.assign(new Error("Conflito"), { status: 409 }), req, clientRes.res, noop);
        assert.equal(clientRes.getStatus(), 409);
        assert.equal(clientRes.getBody().message, "Conflito");

        const serverRes = createMockRes();
        errorHandler(new Error("detalhe sensivel do banco"), req, serverRes.res, noop);
        assert.equal(serverRes.getStatus(), 500);
        assert.equal(serverRes.getBody().message, "Erro interno do servidor");
    });
});

describe("corsOptions", () => {
    it("permite origem configurada e bloqueia origem desconhecida com 403", () => {
        const originFn = corsOptions.origin as (
            origin: string | undefined,
            cb: (err: (Error & { status?: number }) | null, allow?: boolean) => void
        ) => void;

        originFn("http://localhost:8080", (err, allow) => {
            assert.equal(err, null);
            assert.equal(allow, true);
        });

        originFn("https://evil.example", (err, allow) => {
            assert.ok(err);
            assert.equal(err.status, 403);
            assert.equal(allow, false);
        });
    });
});
