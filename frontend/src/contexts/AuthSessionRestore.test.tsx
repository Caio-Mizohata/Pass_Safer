import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./AuthContext";
import ProtectedRoute from "@/components/ProtectedRoute";
import { useAuth } from "./useAuth";
import { authApi } from "@/lib/api";

vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return {
    ...actual,
    authApi: {
      ...actual.authApi,
      bootstrapCsrf: vi.fn().mockResolvedValue(undefined),
      me: vi.fn(),
    },
  };
});

function FakeDashboard() {
  const { userName } = useAuth();
  return <div>Dashboard ativo: {userName}</div>;
}

function renderApp(initialEntry = "/dashboard") {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<div>Tela de Login</div>} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <FakeDashboard />
              </ProtectedRoute>
            }
          />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

describe("Restauracao de sessao via cookie httpOnly", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("mantem usuario no /dashboard ao recarregar quando /v1/auth/me confirma sessao ativa", async () => {
    vi.mocked(authApi.me).mockResolvedValueOnce({
      error: false,
      message: "ok",
      usuario: { id: "user-1", username: "Caio" },
    });

    renderApp("/dashboard");

    expect(await screen.findByText("Dashboard ativo: Caio")).toBeInTheDocument();
  });

  it("redireciona para /login quando a sessao expirou (401 em /v1/auth/me)", async () => {
    vi.mocked(authApi.me).mockRejectedValueOnce(new Error("Sessão expirada"));

    renderApp("/dashboard");

    expect(await screen.findByText("Tela de Login")).toBeInTheDocument();
  });
});
