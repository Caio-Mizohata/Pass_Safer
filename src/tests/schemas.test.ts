import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { RegisterSchema, LoginSchema } from "../schemas/auth.schema.ts";
import { PasswordEntrySchema, updatePasswordSchema } from "../schemas/password.schema.ts";

describe("Auth Schemas (Zod v4)", () => {
    it("RegisterSchema valida dados completos, opcionais e rejeita campos desconhecidos", () => {
        const ok = RegisterSchema.safeParse({
            username: "  Caio  ",
            email: "User@Example.COM",
            password: "Password123",
        });
        assert.equal(ok.success, true);
        if (ok.success) {
            assert.equal(ok.data.username, "Caio");
            assert.equal(ok.data.email, "user@example.com");
        }

        assert.equal(
            RegisterSchema.safeParse({ email: "a@b.com", password: "Password123" }).success,
            true
        );
        assert.equal(
            RegisterSchema.safeParse({ email: "a@b.com", password: "123" }).success,
            false
        );
        assert.equal(
            RegisterSchema.safeParse({ email: "a@b.com", password: "Password123", role: "admin" }).success,
            false
        );
    });

    it("LoginSchema exige email valido, senha nao vazia e bloqueia campos extras", () => {
        assert.equal(
            LoginSchema.safeParse({ email: "user@example.com", password: "abc" }).success,
            true
        );
        assert.equal(
            LoginSchema.safeParse({ email: "invalido", password: "abc" }).success,
            false
        );
        assert.equal(
            LoginSchema.safeParse({ email: "user@example.com", password: "" }).success,
            false
        );
        assert.equal(
            LoginSchema.safeParse({ email: "user@example.com", password: "abc", extra: true }).success,
            false
        );
    });
});

describe("Password Schemas (Zod v4)", () => {
    it("PasswordEntrySchema valida obrigatorios, limite de notas e .strict()", () => {
        const ok = PasswordEntrySchema.safeParse({
            serviceName: "  GitHub  ",
            usernameAccount: "caio@dev.com",
            password: "secret",
            notes: "conta pessoal",
        });
        assert.equal(ok.success, true);
        if (ok.success) assert.equal(ok.data.serviceName, "GitHub");

        assert.equal(
            PasswordEntrySchema.safeParse({ serviceName: "", password: "secret" }).success,
            false
        );
        assert.equal(
            PasswordEntrySchema.safeParse({ serviceName: "GitHub", password: "" }).success,
            false
        );
        assert.equal(
            PasswordEntrySchema.safeParse({ serviceName: "GitHub", password: "x", notes: "a".repeat(501) }).success,
            false
        );
        assert.equal(
            PasswordEntrySchema.safeParse({ serviceName: "GitHub", password: "x", userId: "hack" }).success,
            false
        );
    });

    it("updatePasswordSchema exige ao menos um campo valido e rejeita payload vazio", () => {
        assert.equal(updatePasswordSchema.safeParse({}).success, false);
        assert.equal(updatePasswordSchema.safeParse({ serviceName: "GitLab" }).success, true);
        assert.equal(updatePasswordSchema.safeParse({ notes: "" }).success, true);
        assert.equal(updatePasswordSchema.safeParse({ unknown: "x" }).success, false);
    });
});
