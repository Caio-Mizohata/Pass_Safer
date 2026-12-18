---
trigger: glob
globs:
  - "src/**/*.ts"
description: Estilo exato de código, nomenclatura e arquitetura do backend Express + TypeScript do Pass_Safer.
---

# Regras de Estilo e Arquitetura do Backend (`src/`)

Siga exatamente o estilo já adotado em `src/`:

## 1. Formatação e TypeScript
- **Indentação**: 4 espaços; sempre usar ponto e vírgula (`;`).
- **ESM `nodenext` + `verbatimModuleSyntax`**:
  - Imports relativos **sempre** com extensão `.ts` (`../services/auth.service.ts`).
  - Tipos **sempre** com `import type { ... }` (`import type { Response, NextFunction } from 'express';`).
- **Strictness (`noUncheckedIndexedAccess` e `exactOptionalPropertyTypes`)**: validar `req.params`, `req.user?.id` e opcionais antes do uso; usar spread condicional (`...(campo ? { campo } : {})`) ao montar objetos com propriedades opcionais.
- **Idioma**: mensagens de resposta/erro e comentários curtos sempre em **pt-BR**.

## 2. Convenções de Nomenclatura e Camadas
- `routes/<recurso>.routes.ts`: `const <Recurso>Router = Router(); ... export default <Recurso>Router;` com rotas em `/api/v1/...`.
- `controllers/<recurso>.controller.ts`: `export class <Recurso>Controller` com métodos **`static async`**.
- `services/<recurso>.service.ts`: `export class <Recurso>Service` com métodos **`static async`** (ou `static` síncrono para utilitários como `EncryptionService`).
- `schemas/<recurso>.schema.ts`: schemas Zod v4 (`z.object({ ... }).strict()`, `z.email({ error: "..." })`, opcionais com `.optional().or(z.literal(''))`).
- `models/<Modelo>.ts` (PascalCase): `new Schema<I<Modelo>>({ ... }, { timestamps: true })` e `export const <Modelo> = model<I<Modelo>>("<Modelo>", <Modelo>Schema)`.
- `interfaces/I<Nome>.interface.ts`: interfaces com prefixo `I` (`IUser`, `IPasswordEntry`).
- `types/<nome>.type.ts`: tipos auxiliares (`AuthenticatedRequest`).
- `middlewares/<nome>.middleware.ts`: exports nomeados (`export const <nome>Middleware = ...`).

## 3. Padrões Obrigatórios de Implementação
- **Controllers**: envolver todo handler em `try { ... } catch (error) { next(error); }`; validar `req.body` com `Schema.safeParse(req.body)` e, em caso de erro, atribuir `error.status = 400` e chamar `return next(error);`.
- **Services**: validar `Types.ObjectId.isValid(...)` antes de queries; lançar erros HTTP com `Object.assign(new Error("..."), { status })` (delegando formatação ao `errorHandler`); sempre filtrar por `userId` para evitar IDOR; nunca retornar campos sensíveis em listagens (`.select('-passwordHash')`) e mapear para DTOs limpos (`{ id: entry._id, ... }`).
- **Segurança e validação**: manter `authMiddleware`, `rateLimit.middleware.ts`, `helmet`, limite `16kb`, `csrfMiddleware` e validar alterações com `npm.cmd run build`.
