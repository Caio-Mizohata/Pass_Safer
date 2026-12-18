import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ForgotPasswordSchema, ResetPasswordSchema } from "../schemas/auth.schema.ts";
import { setupTestEnv } from "./helpers/env.ts";

setupTestEnv();

const { generateResetCode, hashResetCode } = await import("../services/auth.service.ts");
const { buildPasswordResetEmail } = await import("../services/mail.service.ts");

describe("ForgotPasswordSchema", () => {
    it("aceita e normaliza email valido", () => {
        const res = ForgotPasswordSchema.safeParse({ email: "  User@Example.COM  " });
        assert.equal(res.success, true);
        if (res.success) assert.equal(res.data.email, "user@example.com");
    });

    it("rejeita email invalido e campos extras", () => {
        assert.equal(ForgotPasswordSchema.safeParse({ email: "invalido" }).success, false);
        assert.equal(
            ForgotPasswordSchema.safeParse({ email: "a@b.com", extra: "x" }).success,
            false
        );
    });
});

describe("ResetPasswordSchema", () => {
    it("aceita email, codigo numerico de 6 digitos e nova senha valida", () => {
        const res = ResetPasswordSchema.safeParse({
            email: "  User@Example.COM ",
            code: " 042819 ",
            newPassword: "NovaSenha123",
        });
        assert.equal(res.success, true);
        if (res.success) {
            assert.equal(res.data.email, "user@example.com");
            assert.equal(res.data.code, "042819");
        }
    });

    it("rejeita codigo invalido, senha curta e campos extras", () => {
        assert.equal(
            ResetPasswordSchema.safeParse({ email: "a@b.com", code: "12345", newPassword: "NovaSenha123" }).success,
            false
        );
        assert.equal(
            ResetPasswordSchema.safeParse({ email: "a@b.com", code: "12345a", newPassword: "NovaSenha123" }).success,
            false
        );
        assert.equal(
            ResetPasswordSchema.safeParse({ email: "a@b.com", code: "123456", newPassword: "123" }).success,
            false
        );
        assert.equal(
            ResetPasswordSchema.safeParse({
                email: "a@b.com",
                code: "123456",
                newPassword: "NovaSenha123",
                role: "admin",
            }).success,
            false
        );
    });
});

describe("Codigo de redefinicao (crypto)", () => {
    it("gera codigos numericos de 6 digitos", () => {
        for (let i = 0; i < 20; i++) {
            assert.match(generateResetCode(), /^\d{6}$/);
        }
    });

    it("gera hash SHA-256 deterministico e diferente do codigo bruto", () => {
        const code = generateResetCode();
        const h1 = hashResetCode(code);
        const h2 = hashResetCode(code);
        assert.match(h1, /^[a-f0-9]{64}$/);
        assert.equal(h1, h2);
        assert.notEqual(h1, code);
    });
});

describe("Email de redefinicao (template)", () => {
    it("inclui codigo de 6 digitos selecionavel no card escuro sem botao de redirecionamento", () => {
        const mail = buildPasswordResetEmail("482913", "http://localhost:8080/", "user@example.com");
        assert.ok(mail.text.includes("482913"));
        assert.ok(mail.text.includes("http://localhost:8080/reset-password?email=user%40example.com"));
        assert.ok(mail.html.includes("482913"));
        assert.ok(mail.html.includes("user-select: all"));
        assert.ok(mail.html.includes("#141414"));
        assert.ok(mail.html.includes("#10b981"));
        assert.equal(mail.html.includes("<a href="), false);
    });

    it("omite link no texto puro quando FRONTEND_URL nao esta definido", () => {
        const mail = buildPasswordResetEmail("009182");
        assert.ok(mail.text.includes("009182"));
        assert.equal(mail.text.includes("/reset-password"), false);
    });
});
