import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { setupTestEnv } from "./helpers/env.ts";

setupTestEnv();

const { EncryptionService } = await import("../services/encryption.service.ts");

describe("EncryptionService (AES-256-GCM)", () => {
    it("criptografa e descriptografa corretamente textos ASCII, Unicode e simbolos", () => {
        const samples = [
            "SenhaSimples123",
            "S3nh@!#$%^&*()_+-=[]{}|;:',.<>?/`~",
            "çãõéíóú — 🔑🛡️ PassSafer",
            "x".repeat(200),
        ];

        for (const plain of samples) {
            const encrypted = EncryptionService.encrypt(plain);
            assert.match(encrypted.iv, /^[a-f0-9]{24}$/);
            assert.match(encrypted.tag, /^[a-f0-9]{32}$/);
            assert.notEqual(encrypted.content, plain);
            assert.equal(EncryptionService.decrypt(encrypted), plain);
        }
    });

    it("gera IV aleatorio diferente a cada chamada para o mesmo texto", () => {
        const a = EncryptionService.encrypt("mesma-senha");
        const b = EncryptionService.encrypt("mesma-senha");
        assert.notEqual(a.iv, b.iv);
        assert.notEqual(a.content, b.content);
    });

    it("rejeita payload com ciphertext, authTag ou IV adulterados", () => {
        const encrypted = EncryptionService.encrypt("segredo-critico");
        const flipFirstHex = (hex: string) => (hex[0] === "0" ? "1" : "0") + hex.slice(1);

        assert.throws(
            () => EncryptionService.decrypt({ ...encrypted, content: flipFirstHex(encrypted.content) }),
            /Falha ao descriptografar/
        );
        assert.throws(
            () => EncryptionService.decrypt({ ...encrypted, tag: flipFirstHex(encrypted.tag) }),
            /Falha ao descriptografar/
        );
        assert.throws(
            () => EncryptionService.decrypt({ ...encrypted, iv: flipFirstHex(encrypted.iv) }),
            /Falha ao descriptografar/
        );
    });
});
