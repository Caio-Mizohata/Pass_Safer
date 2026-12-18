# Pass_Safer

Gerenciador de senhas fullstack (**API REST + Web SPA + App Desktop Electron**) focado em armazenamento criptografado de credenciais, autenticação segura via cookie `httpOnly` e recuperação de conta por código de 6 dígitos.

<p align="left">
  <img src="https://img.shields.io/badge/Node.js-339933?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Express-000000?style=flat-square&logo=express&logoColor=white" alt="Express" />
  <img src="https://img.shields.io/badge/MongoDB-47A248?style=flat-square&logo=mongodb&logoColor=white" alt="MongoDB" />
  <img src="https://img.shields.io/badge/Mongoose-880000?style=flat-square&logo=mongoose&logoColor=white" alt="Mongoose" />
  <img src="https://img.shields.io/badge/Zod-3E67B1?style=flat-square&logo=zod&logoColor=white" alt="Zod" />
  <img src="https://img.shields.io/badge/React-20232A?style=flat-square&logo=react&logoColor=61DAFB" alt="React" />
  <img src="https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Electron-47848F?style=flat-square&logo=electron&logoColor=white" alt="Electron" />
  <img src="https://img.shields.io/badge/Docker-2496ED?style=flat-square&logo=docker&logoColor=white" alt="Docker" />
  <img src="https://img.shields.io/badge/Vitest-6E9F18?style=flat-square&logo=vitest&logoColor=white" alt="Vitest" />
</p>

## Arquitetura do Repositório

| Camada | Diretório | Descrição |
| :--- | :--- | :--- |
| **Backend** | `src/` | API REST em Node.js + Express 4 + TypeScript (ESM `nodenext`) + Mongoose 9 + Zod v4 + Nodemailer |
| **Frontend** | `frontend/` | SPA em React 18 + Vite 7 + TypeScript + Tailwind CSS + shadcn/ui + `next-themes` |
| **Desktop** | `desktop/` | Cliente Electron (CommonJS) servindo `frontend/dist` via `app://pass-safer` com proxy `/api/*` e clipboard temporário |
| **Banco de Dados** | `docker-compose.yml` | MongoDB `8.2.6` containerizado com restrições de privilégio, healthcheck e volume persistente |

## Funcionalidades

- **Cofre criptografado**: criação, listagem (sem expor hashes), revelação sob demanda, edição e exclusão de credenciais com busca instantânea.
- **Sessão segura de 5 minutos**: autenticação via cookie `httpOnly` (`sameSite: "strict"`) com restauração automática ao recarregar o Dashboard (`GET /api/v1/auth/me`) e revogação via `TokenBlacklist`.
- **Redefinição de senha**: código numérico aleatório de 6 dígitos enviado por SMTP (com limite de 5 tentativas, expiração de 15 min, consumo atômico e invalidação de sessões anteriores via `tokenVersion`).
- **Interface adaptável**: alternância entre tema claro e escuro persistida localmente, cache em memória dos inputs de login/registro ao alternar de página e botão de sincronização rápida no Dashboard/Electron.

## Pré-requisitos

- **Node.js** `>= 22` (com suporte nativo a `--experimental-strip-types` para os testes do backend)
- **npm** (no Windows com PowerShell restrito, use `npm.cmd`)
- **Docker** (opcional, recomendado para subir o MongoDB via `docker-compose.yml`) ou instância local do MongoDB

## Instalação

```powershell
# 1. Dependências do backend (raiz)
npm install

# 2. Dependências do frontend
npm --prefix frontend install

# 3. Dependências do app desktop (Electron)
npm --prefix desktop install
```

## Variáveis de Ambiente

Copie `.env.example` para `.env` na raiz do projeto e preencha os valores:

| Grupo | Variáveis | Observações |
| :--- | :--- | :--- |
| **Servidor** | `PORT`, `NODE_ENV`, `TRUST_PROXY_HOPS` | `development` ou `production`; `TRUST_PROXY_HOPS=0` por padrão |
| **MongoDB** | `MONGO_HOST`, `MONGO_PORT`, `MONGO_INITDB_ROOT_USERNAME`, `MONGO_INITDB_ROOT_PASSWORD`, `MONGO_INITDB_DATABASE`, `MONGO_AUTH_SOURCE` | Usadas pelo backend e pelo `docker-compose.yml` |
| **Segurança** | `SALT`, `JWT_SECRET`, `ENCRYPTION_KEY`, `SESSION_SECRET` | Em produção, exige no mínimo 16 chars em `SALT` e 32 chars nos demais segredos |
| **CORS** | `CORS_ALLOWED_ORIGINS`, `CORS_ALLOW_NO_ORIGIN` | Origens separadas por vírgula (ex.: `http://localhost:8080`) |
| **SMTP (opcional em dev)** | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `FRONTEND_URL` | Para Gmail pessoal, use `smtp.gmail.com`, porta `465` e uma **Senha de app** de 16 caracteres |

> **Nota:** em desenvolvimento (`NODE_ENV !== "production"`), se as variáveis `SMTP_*` não estiverem configuradas, o código de 6 dígitos de redefinição de senha é exibido no console do backend como fallback.

### Configurando o Nodemailer (SMTP com Gmail)

Para enviar o código de redefinição de senha por e-mail usando uma conta Gmail pessoal:

1. Ative a **verificação em duas etapas (2FA)** na sua conta Google.
2. Acesse [Senhas de app do Google](https://myaccount.google.com/apppasswords), crie uma senha para o app (ex.: `PassSafer`) e copie o código de 16 caracteres gerado.
3. Adicione as variáveis abaixo ao arquivo `.env` na raiz do projeto:

```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=seu_email@gmail.com
SMTP_PASS=xxxx_xxxx_xxxx_xxxx
SMTP_FROM="PassSafer <seu_email@gmail.com>"
FRONTEND_URL=http://localhost:8080
```

4. Reinicie o backend (`npm run dev`). Para outros provedores SMTP (Brevo, Mailtrap, Outlook), basta ajustar `SMTP_HOST` e `SMTP_PORT` (`465` usa SSL direto; `587` usa STARTTLS obrigatório).

> **Atenção:** nunca altere `ENCRYPTION_KEY` ou `SALT` depois que houver credenciais salvas no banco sem antes realizar uma migração — isso impede a descriptografia dos registros existentes.

## Executando o Projeto

```powershell
# Subir o MongoDB (Docker)
docker compose up -d

# Backend (raiz)
npm run dev

# Frontend (abre em http://localhost:8080)
npm --prefix frontend run dev

# Desktop Electron (requer frontend compilado em frontend/dist)
npm --prefix frontend run build
npm --prefix desktop run dev
```

Para gerar o instalador Windows do app desktop:

```powershell
npm --prefix desktop run dist:win
```

## Endpoints Principais

| Método | Rota | Acesso | Descrição |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/csrf-token` | Público | Emite cookie + header `x-csrf-token` |
| `GET` | `/api/v1/auth/health` | Público | Healthcheck da API |
| `POST` | `/api/v1/register` | Público | Cadastro de conta (`argon2id`) |
| `POST` | `/api/v1/login` | Público | Autenticação e emissão do cookie `httpOnly` (5 min) |
| `GET` | `/api/v1/auth/me` | Autenticado | Valida e retorna a sessão ativa |
| `POST` | `/api/v1/logout` | Autenticado | Revoga JWT na blacklist e limpa o cookie |
| `POST` | `/api/v1/forgot-password` | Público | Gera e envia código de 6 dígitos por e-mail |
| `POST` | `/api/v1/reset-password` | Público | Valida `email + code`, altera senha e incrementa `tokenVersion` |
| `GET` / `POST` | `/api/v1/passwordslist`, `/api/v1/passwords` | Autenticado | Listagem (sem `passwordHash`) e criação de credenciais |
| `GET` / `PUT` / `DELETE` | `/api/v1/passwordslist/:id` | Autenticado | Revelação descriptografada, edição e exclusão com checagem de ownership |

## Testes e Build

```powershell
# Backend (31 testes unitários em src/tests/ + build TypeScript)
npm test
npm run build

# Frontend (lint, 11 testes Vitest + build de produção)
npm --prefix frontend run lint
npm --prefix frontend run test
npm --prefix frontend run build

# Desktop Electron (4 testes de segurança)
npm --prefix desktop test
```

## Segurança

- **Hashing e criptografia**: senhas de conta usam `argon2id`; credenciais do cofre usam `AES-256-GCM` com IV aleatório de 12 bytes e `authTag`.
- **Sessão e revogação**: JWT `HS256` em cookie `httpOnly` (`sameSite: "strict"`, `secure: true` e prefixo `__Host-` em produção), expiração de 5 minutos, `TokenBlacklist` com TTL e `tokenVersion` para invalidar sessões após troca de senha.
- **Proteções de API**: Helmet com CSP, CORS com allowlist explícita, Double-Submit Cookie CSRF (`csrf-csrf`), rate limiting global e por rota sensível, payload limitado a `16kb`, validação Zod `.strict()` e escopo por `{ _id, userId }` contra BOLA/IDOR.
- **Desktop Electron**: `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webSecurity: true`, `setContentProtection(true)`, bloqueio de navegação externa e exigência de HTTPS para API remota em builds empacotados.

> **Importante:** em `NODE_ENV=production`, os cookies de sessão e CSRF utilizam o prefixo `__Host-` com `secure: true`, exigindo que a API opere sobre HTTPS.
