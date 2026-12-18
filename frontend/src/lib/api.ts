import type {
  CreatePasswordRequest,
  ForgotPasswordRequest,
  LoginRequest,
  LoginResponse,
  MessageResponse,
  PasswordDetail,
  PasswordSummary,
  RegisterRequest,
  RegisterResponse,
  ResetPasswordRequest,
  UpdatePasswordRequest,
} from "@/types/api";

const API_BASE_URL = "/api";
const REQUEST_TIMEOUT_MS = 15_000;
const CSRF_HEADER_NAME = import.meta.env.VITE_CSRF_HEADER_NAME ?? "X-CSRF-Token";
const CSRF_BOOTSTRAP_ENDPOINT = import.meta.env.VITE_CSRF_ENDPOINT ?? "/csrf-token";
const UNSAFE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

const STATUS_MESSAGES: Record<number, string> = {
  400: "Dados inválidos.",
  401: "Sessão expirada. Faça login novamente.",
  403: "Você não tem permissão para executar esta ação.",
  404: "Recurso não encontrado.",
  409: "Conflito de dados.",
  429: "Muitas requisições. Tente novamente em instantes.",
};

let inMemoryCsrfToken: string | null = null;
let csrfBootstrapPromise: Promise<void> | null = null;

type ApiErrorHandlers = {
  onUnauthorized?: (error: ApiError) => void;
  onRateLimited?: (error: ApiError) => void;
  onServerError?: (error: ApiError) => void;
};

let apiErrorHandlers: ApiErrorHandlers = {};

export function setApiErrorHandlers(handlers: ApiErrorHandlers | null) {
  apiErrorHandlers = handlers ?? {};
}

export class ApiError extends Error {
  status: number;
  retryAfter?: number;
  payload: unknown;

  constructor({
    status,
    message,
    retryAfter,
    payload,
  }: {
    status: number;
    message: string;
    retryAfter?: number;
    payload: unknown;
  }) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.retryAfter = retryAfter;
    this.payload = payload;
  }
}

export function isRateLimitedError(error: unknown): boolean {
  return error instanceof ApiError && error.status === 429;
}

export function getErrorDescription(
  error: unknown,
  statusOverrides?: Partial<Record<number, string>>,
  fallback = "Erro inesperado"
): string {
  if (error instanceof ApiError) {
    return statusOverrides?.[error.status] ?? error.message;
  }
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }
  return fallback;
}

function asObject(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
}

function extractErrorMessage(payload: unknown, status: number): string {
  const data = asObject(payload);
  if (data) {
    if (typeof data.message === "string" && data.message.trim()) {
      return data.message;
    }

    if (Array.isArray(data.issues)) {
      const formatted = data.issues
        .map((issue) => {
          const obj = asObject(issue);
          if (!obj) return "";
          const field = Array.isArray(obj.path) ? obj.path.join(".") : "dados";
          const msg = typeof obj.message === "string" ? obj.message : "";
          return msg ? `${field}: ${msg}` : "";
        })
        .filter(Boolean)
        .join("; ");
      if (formatted) return formatted;
    }
  }

  return STATUS_MESSAGES[status] ?? (status >= 500 ? "Erro interno no servidor. Tente novamente." : "Erro inesperado");
}

function isLikelyCsrfError(status: number, payload: unknown): boolean {
  if (status !== 403) return false;
  const msg = extractErrorMessage(payload, status).toLowerCase();
  return msg.includes("csrf") || msg.includes("invalid token") || msg.includes("forbidden");
}

async function parseJsonSafe(response: Response): Promise<unknown> {
  if (response.status === 204) return null;
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function triggerGlobalErrorHandlers(error: ApiError, skip: boolean) {
  if (skip) return;
  if (error.status === 401) apiErrorHandlers.onUnauthorized?.(error);
  if (error.status === 429) apiErrorHandlers.onRateLimited?.(error);
  if (error.status >= 500) apiErrorHandlers.onServerError?.(error);
}

function normalizePasswordSummary(payload: unknown): PasswordSummary {
  const data = asObject(payload);
  const rawId = data?.id ?? data?._id;
  const serviceName = typeof data?.serviceName === "string" ? data.serviceName : "";

  if (!data || typeof rawId !== "string" || !rawId.trim() || !serviceName.trim()) {
    throw new Error("Resposta inválida da API para credencial.");
  }

  return {
    id: rawId,
    serviceName,
    usernameAccount: typeof data.usernameAccount === "string" ? data.usernameAccount : null,
    notes: typeof data.notes === "string" ? data.notes : null,
    createdAt: typeof data.createdAt === "string" ? data.createdAt : undefined,
    updatedAt: typeof data.updatedAt === "string" ? data.updatedAt : undefined,
  };
}

function normalizePasswordDetail(payload: unknown): PasswordDetail {
  const summary = normalizePasswordSummary(payload);
  const data = asObject(payload);
  return {
    ...summary,
    password: typeof data?.password === "string" ? data.password : "",
  };
}

export async function bootstrapCsrfToken(forceRefresh = false): Promise<void> {
  if (!forceRefresh && inMemoryCsrfToken) return;

  if (!forceRefresh && csrfBootstrapPromise) {
    await csrfBootstrapPromise;
    return;
  }

  csrfBootstrapPromise = request<unknown>(
    CSRF_BOOTSTRAP_ENDPOINT,
    { method: "GET" },
    { skipGlobalErrorHandler: true }
  )
    .then(() => undefined)
    .finally(() => {
      csrfBootstrapPromise = null;
    });

  await csrfBootstrapPromise;
}

async function request<T>(
  endpoint: string,
  options: RequestInit = {},
  config: { skipGlobalErrorHandler?: boolean; csrfRetryAttempted?: boolean } = {}
): Promise<T> {
  const { skipGlobalErrorHandler = false, csrfRetryAttempted = false } = config;
  const method = options.method?.toUpperCase() ?? "GET";
  const unsafeMethod = UNSAFE_METHODS.has(method);

  if (unsafeMethod && !inMemoryCsrfToken) {
    await bootstrapCsrfToken();
  }

  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };

  if (options.body !== undefined && options.body !== null && !(options.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }

  if (unsafeMethod && inMemoryCsrfToken) {
    headers[CSRF_HEADER_NAME] = inMemoryCsrfToken;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      credentials: "include",
      headers,
      signal: controller.signal,
    });

    const headerCsrf = response.headers.get(CSRF_HEADER_NAME)?.trim();
    if (headerCsrf) {
      inMemoryCsrfToken = headerCsrf;
    }

    const data = await parseJsonSafe(response);

    if (!response.ok) {
      if (unsafeMethod && !csrfRetryAttempted && isLikelyCsrfError(response.status, data)) {
        await bootstrapCsrfToken(true);
        if (inMemoryCsrfToken) {
          return request<T>(endpoint, options, {
            skipGlobalErrorHandler,
            csrfRetryAttempted: true,
          });
        }
      }

      const retryAfterHeader = response.headers.get("Retry-After");
      const retryAfter = retryAfterHeader ? Number.parseInt(retryAfterHeader, 10) : undefined;

      const apiError = new ApiError({
        status: response.status,
        message: extractErrorMessage(data, response.status),
        retryAfter: Number.isNaN(retryAfter) ? undefined : retryAfter,
        payload: data,
      });

      triggerGlobalErrorHandlers(apiError, skipGlobalErrorHandler);
      throw apiError;
    }

    return (data ?? {}) as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;

    const isTimeout = error instanceof DOMException && error.name === "AbortError";
    const wrappedError = new ApiError({
      status: isTimeout ? 408 : 0,
      message: isTimeout
        ? "A requisição demorou demais. Tente novamente."
        : "Falha de conexão com a API.",
      payload: null,
    });

    triggerGlobalErrorHandlers(wrappedError, skipGlobalErrorHandler);
    throw wrappedError;
  } finally {
    clearTimeout(timeoutId);
  }
}

export const authApi = {
  bootstrapCsrf: () => bootstrapCsrfToken(),

  register: (data: RegisterRequest) =>
    request<RegisterResponse>("/v1/register", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  login: (data: LoginRequest) =>
    request<LoginResponse>("/v1/login", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  me: () =>
    request<LoginResponse>("/v1/auth/me", { method: "GET" }, { skipGlobalErrorHandler: true }),

  logout: () =>
    request<MessageResponse>("/v1/logout", {
      method: "POST",
    }),

  forgotPassword: (data: ForgotPasswordRequest) =>
    request<MessageResponse>("/v1/forgot-password", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  resetPassword: (data: ResetPasswordRequest) =>
    request<MessageResponse>("/v1/reset-password", {
      method: "POST",
      body: JSON.stringify(data),
    }),
};

export const passwordsApi = {
  list: async (): Promise<PasswordSummary[]> => {
    const data = await request<unknown[]>("/v1/passwordslist", { method: "GET" });
    return data.map(normalizePasswordSummary);
  },

  create: async (data: CreatePasswordRequest): Promise<PasswordSummary> => {
    const created = await request<unknown>("/v1/passwords", {
      method: "POST",
      body: JSON.stringify(data),
    });
    return normalizePasswordSummary(created);
  },

  getById: async (id: string): Promise<PasswordDetail> => {
    const data = await request<unknown>(`/v1/passwordslist/${id}`);
    return normalizePasswordDetail(data);
  },

  update: (id: string, data: UpdatePasswordRequest) =>
    request<MessageResponse>(`/v1/passwordslist/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  delete: (id: string) =>
    request<MessageResponse>(`/v1/passwordslist/${id}`, {
      method: "DELETE",
    }),
};
