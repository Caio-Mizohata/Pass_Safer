---
name: backend-feature-style
description: Cria novos endpoints, recursos, middlewares ou refatorações no backend (`src/`) seguindo 100% o estilo de código, nomenclatura, Zod v4, Mongoose e tratamento de erros do Pass_Safer. Use sempre que for criar ou expandir funcionalidades no backend Express + TypeScript.
---

# Backend Feature Style — Pass_Safer

Use este guia passo a passo ao criar ou alterar recursos em `src/` para manter 100% de consistência com o código existente.

## Ordem de Criação de um Novo Recurso

1. **Interface** (`src/interfaces/I<Nome>.interface.ts`)
2. **Model** (`src/models/<Nome>.ts`)
3. **Schema Zod** (`src/schemas/<recurso>.schema.ts`)
4. **Service** (`src/services/<recurso>.service.ts`)
5. **Controller** (`src/controllers/<recurso>.controller.ts`)
6. **Routes** (`src/routes/<recurso>.routes.ts`) + registro em `src/app.ts`

## Templates Exatos do Projeto

### 1. Schema Zod v4 (`src/schemas/<recurso>.schema.ts`)
```ts
import { z } from 'zod';

export const RecursoSchema = z.object({
    nome: z.string({ error: "O nome é obrigatório" })
        .trim()
        .min(1, { error: "O nome é obrigatório" })
        .max(100, { error: "O nome não pode ter mais de 100 caracteres" }),
    descricao: z.string()
        .max(500, { error: "A descrição não pode ter mais de 500 caracteres" })
        .optional()
        .or(z.literal('')),
}).strict(); // Rejeita campos desconhecidos

export const updateRecursoSchema = RecursoSchema.partial().refine(
    data => Object.keys(data).length > 0,
    { message: "Ao menos um campo deve ser informado" }
);
```

### 2. Service (`src/services/<recurso>.service.ts`)
```ts
import { Types } from "mongoose";
import { Recurso } from "../models/Recurso.ts";

const httpError = (status: number, message: string) => Object.assign(new Error(message), { status });

export class RecursoService {
    static async listByUserId(userId: string) {
        if (!Types.ObjectId.isValid(userId)) throw httpError(400, 'ID do usuário inválido');

        const items = await Recurso.find({ userId: new Types.ObjectId(userId) });
        return items.map(item => ({
            id: item._id,
            nome: item.nome,
            descricao: item.descricao,
        }));
    }

    static async deleteById(id: string, userId: string): Promise<void> {
        if (!Types.ObjectId.isValid(id) || !Types.ObjectId.isValid(userId)) {
            throw httpError(400, 'ID inválido');
        }

        const result = await Recurso.deleteOne({
            _id: new Types.ObjectId(id),
            userId: new Types.ObjectId(userId),
        });
        if (result.deletedCount === 0) throw httpError(404, 'Registro não encontrado');
    }
}
```

### 3. Controller (`src/controllers/<recurso>.controller.ts`)
```ts
import type { Response, NextFunction } from 'express';
import type { AuthenticatedRequest } from '../types/authRequest.type.ts';
import { RecursoService } from '../services/recurso.service.ts';
import { RecursoSchema } from '../schemas/recurso.schema.ts';
import { z } from 'zod';

export class RecursoController {
    static async create(req: AuthenticatedRequest, res: Response, next: NextFunction) {
        try {
            const parsedData = RecursoSchema.safeParse(req.body);
            if (!parsedData.success) {
                const error: z.ZodError & { status?: number } = parsedData.error;
                error.status = 400;
                return next(error);
            }
            if (!req.user?.id) {
                res.status(401).json({ message: 'Usuário não autenticado' });
                return;
            }

            const created = await RecursoService.create(req.user.id, parsedData.data);
            res.status(201).json(created);
        } catch (error) {
            next(error);
        }
    }
}
```

### 4. Routes (`src/routes/<recurso>.routes.ts`)
```ts
import { Router } from 'express';
import { RecursoController } from '../controllers/recurso.controller.ts';
import { passwordLimiter } from '../middlewares/rateLimit.middleware.ts';

const RecursoRouter = Router();

RecursoRouter.post('/api/v1/recursos', passwordLimiter, RecursoController.create);

export default RecursoRouter;
```
Registrar em `src/app.ts` dentro de `routes()` (com `authMiddleware` se a rota for autenticada).

## Checklist Final Obrigatório
- [ ] 4 espaços de indentação, `;` no fim das linhas, imports relativos com `.ts` e tipos com `import type`.
- [ ] Schema Zod com `.strict()` e mensagens em **pt-BR**.
- [ ] Queries sempre filtram por `userId` e validam `Types.ObjectId.isValid(...)`.
- [ ] Campos sensíveis excluídos em listagens e erros delegados para `next(error)`.
- [ ] `npm.cmd run build` executado sem erros de TypeScript.
