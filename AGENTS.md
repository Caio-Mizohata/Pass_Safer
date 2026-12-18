# Pass_Safer — Guia para Agentes

Gerenciador de senhas composto por três partes no mesmo repositório:

- **Backend (`src/`)**: API REST em Node.js + Express 4 + TypeScript (ESM `nodenext`) + Mongoose 9 + MongoDB 8.2.6 (`docker-compose.yml`).
- **Frontend (`frontend/`)**: SPA em React 18 + Vite 7 + TypeScript + Tailwind CSS + shadcn/ui (somente os 8 componentes `ui/` em uso).
- **Desktop (`desktop/`)**: Cliente ElectronJS (CommonJS) que serve `frontend/dist` via protocolo `app://pass-safer` e faz proxy de `/api/*` para a API via `session.defaultSession.fetch`.

> **Mapa de leitura mínima:** consulte `.agents/rules/project-map.md` antes de explorar arquivos para ir direto ao que a tarefa exige.

## Comandos Essenciais

No Windows com PowerShell restrito, use `npm.cmd` no lugar de `npm`.

```powershell
# Backend (raiz)
npm run dev
npm run test
npm run build

# Frontend
npm --prefix frontend run dev
npm --prefix frontend run lint
npm --prefix frontend run test
npm --prefix frontend run build

# Desktop (Electron)
npm --prefix desktop test
npm --prefix desktop run dev
npm --prefix desktop run dist:win
```

## Invariantes de Segurança (não violar)

1. **Criptografia e hashing**: senhas de conta usam `argon2id` (`src/models/User.ts`); credenciais do cofre usam `AES-256-GCM` com IV aleatório (`src/services/encryption.service.ts`).
2. **Sessão no cliente**: o JWT fica exclusivamente em **cookie `httpOnly`** (`sameSite: "strict"`, `secure: true` em produção, expiração de 5 minutos, restaurado via `GET /api/v1/auth/me`). Não salvar token em `localStorage`, `sessionStorage` ou cookies acessíveis por JS.
3. **CSRF**: o backend usa Double-Submit Cookie `httpOnly` (`csrf-csrf`) + header `x-csrf-token`. Em `NODE_ENV=production`, o cookie usa prefixo `__Host-` + `secure: true`, exigindo HTTPS na API.
4. **Electron**: manter `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webSecurity: true`, `setContentProtection(true)` e bloqueio de navegação externa (`desktop/src/main.ts`). API remota em build empacotado exige HTTPS (`desktop/src/security.ts`).
5. **Segredos**: nunca commitar `.env`, chaves, tokens ou credenciais reais. Sempre usar `.env.example` como referência.

## Convenções do Projeto

- **Backend (`src/`)**: imports relativos usam extensão `.ts` (`rewriteRelativeImportExtensions` no `tsconfig.json`). Camadas: `routes -> controllers -> services -> models`, com validação Zod em `schemas/`.
- **Frontend (`frontend/src/`)**:
  - Telas de autenticação reutilizam `components/AuthLayout.tsx`.
  - Campos de senha reutilizam `components/PasswordInput.tsx`.
  - Estado/CRUD do cofre fica em `hooks/usePasswords.ts`; erros de API usam `isRateLimitedError` e `getErrorDescription` de `lib/api.ts`.
  - Evitar adicionar componentes `shadcn/ui` ou dependências sem uso real.
- **Desktop (`desktop/src/`)**: lógica pura e testável fica em `security.ts` (coberta por `node --test` em `security.test.ts`), mantendo `preload.ts` mínimo e autocontido.
- **Idioma**: textos de UI e mensagens de erro voltadas ao usuário são em **pt-BR**.
