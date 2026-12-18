import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { setupTestEnv } from "./helpers/env.ts";

setupTestEnv();

const {
    AUTH_COOKIE_NAME,
    AUTH_COOKIE_OPTIONS,
    SESSION_MAX_AGE_MS,
    extractAuthToken,
} = await import("../middlewares/auth.middleware.ts");

describe("Sessao via cookie httpOnly (5 minutos)", () => {
    it("configura cookie httpOnly, sameSite strict e expiracao de 5 minutos", () => {
        assert.equal(SESSION_MAX_AGE_MS, 5 * 60 * 1000);
        assert.equal(AUTH_COOKIE_OPTIONS.httpOnly, true);
        assert.equal(AUTH_COOKIE_OPTIONS.sameSite, "strict");
        assert.equal(AUTH_COOKIE_OPTIONS.maxAge, 300_000);
        assert.equal(AUTH_COOKIE_OPTIONS.path, "/");
    });

    it("prioriza o cookie httpOnly e faz fallback para Authorization Bearer", () => {
        assert.equal(
            extractAuthToken({
                cookies: { [AUTH_COOKIE_NAME]: "cookie-jwt" },
                headers: { authorization: "Bearer header-jwt" },
            }),
            "cookie-jwt"
        );

        assert.equal(
            extractAuthToken({
                cookies: {},
                headers: { authorization: "Bearer header-jwt" },
            }),
            "header-jwt"
        );

        assert.equal(
            extractAuthToken({
                cookies: {},
                headers: {},
            }),
            null
        );
    });
});
