---
trigger: glob
globs:
  - "frontend/src/**/*.{ts,tsx}"
  - "desktop/src/**/*.ts"
description: Convenções de UI, reutilização, responsividade e Electron para frontend e desktop.
---

# Regras do Frontend (`frontend/`) e Desktop (`desktop/`)

1. **Reutilização (evitar duplicação)**:
   - Telas de autenticação usam `components/AuthLayout.tsx`.
   - Campos de senha com toggle usam `components/PasswordInput.tsx`.
   - Estado/CRUD do cofre fica em `hooks/usePasswords.ts`.
   - Tratamento de erros de API usa `isRateLimitedError` e `getErrorDescription` (`lib/api.ts`).
2. **Enxugamento**: não adicionar componentes `shadcn/ui` ou dependências sem uso real; manter apenas os 8 componentes em `frontend/src/components/ui/`.
3. **Responsividade e acessibilidade**: todo botão só com ícone precisa de `aria-label` e área de toque mínima (`h-8 w-8`); modais devem ter `max-h-[90vh] overflow-y-auto`; textos voltados ao usuário em **pt-BR**.
4. **Desktop (`desktop/src/`)**: manter lógica pura e testável em `security.ts` (com testes `node --test` em `security.test.ts`), `preload.ts` mínimo e autocontido, e proxy `/api/*` via `app://pass-safer` (`session.defaultSession.fetch`).
5. **Validação**: rodar `npm.cmd --prefix frontend run lint`, `test` e `build` para mudanças no frontend, e `npm.cmd --prefix desktop test` para mudanças no desktop.
