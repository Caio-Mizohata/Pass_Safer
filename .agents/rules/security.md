---
trigger: always_on
description: Invariantes obrigatórios de segurança do gerenciador de senhas Pass_Safer.
---

# Regras de Segurança — Pass_Safer

1. **Nunca expor segredos**: jamais commitar `.env`, chaves, tokens JWT, senhas reais ou credenciais em logs/erros. Use `.env.example` com placeholders.
2. **Criptografia e hashing**:
   - Senhas de usuário: `argon2id` (`src/models/User.ts`).
   - Senhas do cofre: `AES-256-GCM` com IV aleatório de 12 bytes + `authTag` (`src/services/encryption.service.ts`).
   - Nunca retornar `passwordHash` em listagens; descriptografar apenas sob demanda por ID autenticado.
3. **Sessão no cliente**: manter JWT exclusivamente em **cookie `httpOnly`** (`sameSite: "strict"`, `secure: true` em produção, validade de 5 minutos em `src/middlewares/auth.middleware.ts`). Nunca persistir tokens em `localStorage`, `sessionStorage` ou cookies acessíveis por JS.
4. **CSRF e CORS**: preservar Double-Submit Cookie `httpOnly` (`csrf-csrf`) + header `x-csrf-token` e lista explícita em `CORS_ALLOWED_ORIGINS`. Não enfraquecer `sameSite: "strict"` ou `secure: true` em produção.
5. **Electron (`desktop/`)**: manter `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webSecurity: true`, `setContentProtection(true)`, bloqueio de `setWindowOpenHandler`/`will-navigate` e exigência de HTTPS para API remota em build empacotado.
