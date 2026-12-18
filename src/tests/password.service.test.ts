import { describe, it, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import { Types } from "mongoose";
import { setupTestEnv } from "./helpers/env.ts";

setupTestEnv();

const { PasswordEntry } = await import("../models/PasswordEntry.ts");
const { EncryptionService } = await import("../services/encryption.service.ts");
const { PasswordService } = await import("../services/password.service.ts");

describe("PasswordService (CRUD + Ownership + Criptografia)", () => {
    afterEach(() => {
        mock.restoreAll();
    });

    it("getPasswordsByUserId rejeita ObjectId invalido e omite passwordHash na listagem", async () => {
        await assert.rejects(() => PasswordService.getPasswordsByUserId("id-invalido"), /ID do usuário inválido/);

        const userId = new Types.ObjectId();
        const entryId = new Types.ObjectId();
        let selectedProjection = "";

        mock.method(PasswordEntry, "find", () => ({
            select: async (proj: string) => {
                selectedProjection = proj;
                return [
                    {
                        _id: entryId,
                        serviceName: "GitHub",
                        usernameAccount: "caio",
                        notes: null,
                    },
                ];
            },
        }));

        const list = await PasswordService.getPasswordsByUserId(userId.toString());
        assert.equal(selectedProjection, "-passwordHash");
        assert.equal(list.length, 1);
        assert.equal(list[0]?.serviceName, "GitHub");
        assert.equal("passwordHash" in (list[0] ?? {}), false);
    });

    it("savePassword criptografa a senha antes de persistir e retorna resumo seguro", async () => {
        const userId = new Types.ObjectId();
        const entryId = new Types.ObjectId();
        let persistedDoc: Record<string, unknown> | null = null;

        mock.method(PasswordEntry, "create", async (doc: Record<string, unknown>) => {
            persistedDoc = doc;
            return { _id: entryId, ...doc };
        });

        const saved = await PasswordService.savePassword(
            userId.toString(),
            "Gmail",
            "MinhaSenhaSecreta!",
            "caio@gmail.com",
            "   "
        );

        assert.ok(persistedDoc);
        const encrypted = (persistedDoc as Record<string, unknown>).passwordHash as {
            iv: string;
            content: string;
            tag: string;
        };
        assert.equal(EncryptionService.decrypt(encrypted), "MinhaSenhaSecreta!");
        assert.equal(saved.serviceName, "Gmail");
        assert.equal(saved.notes, null);
        assert.equal("passwordHash" in saved, false);
    });

    it("getDecryptedPasswordById valida IDs, protege ownership (404) e descriptografa corretamente", async () => {
        const userId = new Types.ObjectId().toString();
        const entryId = new Types.ObjectId().toString();

        await assert.rejects(
            () => PasswordService.getDecryptedPasswordById("invalido", userId),
            (err: Error & { status?: number }) => err.status === 400
        );

        mock.method(PasswordEntry, "findOne", async () => null);
        await assert.rejects(
            () => PasswordService.getDecryptedPasswordById(entryId, userId),
            (err: Error & { status?: number }) => err.status === 404
        );

        const encrypted = EncryptionService.encrypt("SegredoDoCofre!");
        mock.method(PasswordEntry, "findOne", async () => ({
            _id: new Types.ObjectId(entryId),
            serviceName: "AWS",
            usernameAccount: "root",
            passwordHash: encrypted,
            notes: "prod",
        }));

        const detail = await PasswordService.getDecryptedPasswordById(entryId, userId);
        assert.equal(detail.password, "SegredoDoCofre!");
        assert.equal(detail.serviceName, "AWS");
    });

    it("updatePassword re-criptografa nova senha e deletePassword exige deletedCount > 0", async () => {
        const userId = new Types.ObjectId().toString();
        const entryId = new Types.ObjectId().toString();

        const fakeEntry = {
            serviceName: "Antigo",
            usernameAccount: "old",
            notes: "n",
            passwordHash: EncryptionService.encrypt("VelhaSenha"),
            saved: false,
            async save() {
                this.saved = true;
            },
        };
        mock.method(PasswordEntry, "findOne", async () => fakeEntry);

        await PasswordService.updatePassword(entryId, userId, {
            serviceName: "Novo",
            password: "NovaSenhaForte!",
        });

        assert.equal(fakeEntry.saved, true);
        assert.equal(fakeEntry.serviceName, "Novo");
        assert.equal(EncryptionService.decrypt(fakeEntry.passwordHash), "NovaSenhaForte!");

        mock.method(PasswordEntry, "deleteOne", async () => ({ deletedCount: 0 }));
        await assert.rejects(
            () => PasswordService.deletePassword(entryId, userId),
            (err: Error & { status?: number }) => err.status === 404
        );

        mock.method(PasswordEntry, "deleteOne", async () => ({ deletedCount: 1 }));
        await PasswordService.deletePassword(entryId, userId);
    });
});
