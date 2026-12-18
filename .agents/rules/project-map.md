---
trigger: always_on
description: Mapa estratégico do Pass_Safer para direcionar agentes diretamente aos arquivos necessários sem varrer o repositório.
---

# Mapa Estratégico do Projeto (Leitura Mínima)

**Regra de economia de tokens:** não faça varreduras amplas (`find`/`grep` no repo todo) antes de consultar este mapa. Abra **somente** os arquivos da linha correspondente à tarefa.
**Ignorar sempre (salvo pedido explícito):** `node_modules/`, `dist/`, `desktop/release/`, `*package-lock.json`, `frontend/src/components/ui/*`.

## Roteamento por Tarefa → Arquivos Exatos

| Se a tarefa envolver... | Leia apenas estes arquivos |
| :--- | :--- |
| **Auth / Login / Registro / Logout / JWT (Backend)** | `src/routes/auth.routes.ts`, `src/controllers/auth.controller.ts`, `src/services/auth.service.ts`, `src/schemas/auth.schema.ts`, `src/models/User.ts`, `src/models/TokenBlacklist.ts`, `src/middlewares/auth.middleware.ts` |
| **CRUD de senhas / Criptografia AES-256-GCM (Backend)** | `src/routes/password.routes.ts`, `src/controllers/password.controller.ts`, `src/services/password.service.ts`, `src/services/encryption.service.ts`, `src/schemas/password.schema.ts`, `src/models/PasswordEntry.ts` |
| **CORS / CSRF / Rate Limit / Erros / Pipeline Express** | `src/app.ts`, `src/middlewares/cors.middleware.ts`, `src/middlewares/csrf.middleware.ts`, `src/middlewares/rateLimit.middleware.ts`, `src/middlewares/error.middleware.ts` |
| **Boot do servidor / MongoDB / Env vars / Docker** | `src/server.ts`, `src/config/env.ts`, `src/config/Database.ts`, `docker-compose.yml`, `.env.example` |
| **Telas de Login / Registro / Sessão (Frontend)** | `frontend/src/pages/Login.tsx`, `frontend/src/pages/Register.tsx`, `frontend/src/components/AuthLayout.tsx`, `frontend/src/components/PasswordInput.tsx`, `frontend/src/contexts/AuthContext.tsx` |
| **Cofre / Dashboard / Cards / Modal / Busca (Frontend)** | `frontend/src/pages/Dashboard.tsx`, `frontend/src/hooks/usePasswords.ts`, `frontend/src/components/PasswordCard.tsx`, `frontend/src/components/PasswordFormDialog.tsx` |
| **Cliente HTTP / CSRF / Erros / Tipos (Frontend)** | `frontend/src/lib/api.ts`, `frontend/src/types/api.ts` |
| **Rotas SPA / Proteção de rota / 404 (Frontend)** | `frontend/src/App.tsx`, `frontend/src/components/ProtectedRoute.tsx`, `frontend/src/pages/NotFound.tsx` |
| **Tema / CSS / Scrollbar / Tailwind / Vite / Proxy dev** | `frontend/src/index.css`, `frontend/tailwind.config.ts`, `frontend/vite.config.ts` |
| **Desktop Electron / Proxy `app://` / Clipboard / Build Win** | `desktop/src/main.ts`, `desktop/src/preload.ts`, `desktop/src/security.ts`, `desktop/src/security.test.ts`, `desktop/electron-builder.yml` |

## Referência Rápida de Interfaces e Auxiliares

- **Backend interfaces/tipos:** `src/interfaces/` (`IUser`, `IPasswordEntry`, `IEncryption`, `IDecodedToken`, `ITokenBlackList`, `IUpdateData`) e `src/types/authRequest.type.ts` (`AuthenticatedRequest`).
- **Frontend auxiliares:** `frontend/src/contexts/auth-context.ts` + `useAuth.ts`, `frontend/src/hooks/use-toast.ts`, `frontend/src/lib/utils.ts` (`cn`), `frontend/src/vite-env.d.ts` (bridge `window.passSaferDesktop`).
- **Frontend UI base (`frontend/src/components/ui/`):** apenas 8 componentes ativos — `button`, `card`, `dialog`, `input`, `label`, `textarea`, `toast`, `toaster`.
