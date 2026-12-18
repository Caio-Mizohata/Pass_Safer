import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  APP_ORIGIN,
  createSecretClipboard,
  isAllowedNavigation,
  resolveStaticFilePath,
  validateApiBaseUrl,
} from "./security";

test("validateApiBaseUrl aceita HTTPS remoto e HTTP local, bloqueia HTTP remoto em produção", () => {
  assert.equal(validateApiBaseUrl("https://api.passsafer.com", true).origin, "https://api.passsafer.com");
  assert.equal(validateApiBaseUrl("http://localhost:3001", true).origin, "http://localhost:3001");
  assert.equal(validateApiBaseUrl("http://127.0.0.1:3001", true).origin, "http://127.0.0.1:3001");
  assert.throws(() => validateApiBaseUrl("http://api.passsafer.com", true), /HTTPS/);
  assert.throws(() => validateApiBaseUrl("https://user:pass@api.passsafer.com", false), /credenciais/);
  assert.throws(() => validateApiBaseUrl("file:///etc/passwd", false), /Protocolo/);
});

test("resolveStaticFilePath bloqueia path traversal e faz fallback para index.html", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "pass-safer-test-"));
  try {
    fs.writeFileSync(path.join(tmpDir, "index.html"), "<html></html>");
    fs.mkdirSync(path.join(tmpDir, "assets"));
    fs.writeFileSync(path.join(tmpDir, "assets", "app.js"), "console.log(1);");

    assert.equal(
      resolveStaticFilePath(tmpDir, "/assets/app.js"),
      path.join(tmpDir, "assets", "app.js")
    );
    assert.equal(
      resolveStaticFilePath(tmpDir, "/dashboard"),
      path.join(tmpDir, "index.html")
    );
    assert.equal(
      resolveStaticFilePath(tmpDir, "/../../etc/passwd"),
      path.join(tmpDir, "index.html")
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("isAllowedNavigation restringe navegação ao app:// e devOrigin opcional", () => {
  assert.equal(isAllowedNavigation(`${APP_ORIGIN}/dashboard`, null), true);
  assert.equal(isAllowedNavigation("https://evil.example", null), false);
  assert.equal(isAllowedNavigation("http://localhost:8080/login", "http://localhost:8080"), true);
  assert.equal(isAllowedNavigation("http://localhost:8080/login", null), false);
});

test("createSecretClipboard limpa somente se o conteúdo não tiver sido sobrescrito", async () => {
  let content = "";
  const clip = createSecretClipboard({
    writeText: (t) => {
      content = t;
    },
    readText: () => content,
    clear: () => {
      content = "";
    },
  });

  clip.copySecret("segredo-1", 1000);
  assert.equal(content, "segredo-1");

  // Simula usuário copiando outra coisa antes do dispose
  content = "outro-texto";
  clip.dispose();
  assert.equal(content, "outro-texto");

  // Quando não foi alterado, dispose limpa imediatamente
  clip.copySecret("segredo-2", 1000);
  assert.equal(content, "segredo-2");
  clip.dispose();
  assert.equal(content, "");
});
