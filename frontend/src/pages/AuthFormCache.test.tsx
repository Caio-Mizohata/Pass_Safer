import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import Login from "./Login";
import Register from "./Register";
import Dashboard from "./Dashboard";
import { AuthContext } from "@/contexts/auth-context";

const mockRefresh = vi.fn();

vi.mock("@/hooks/usePasswords", () => ({
  usePasswords: () => ({
    passwords: [],
    loading: false,
    refreshing: false,
    deletingId: null,
    refresh: mockRefresh,
    save: vi.fn(),
    remove: vi.fn(),
    reveal: vi.fn(),
  }),
}));

const mockAuthBase = {
  isAuthenticated: false,
  userId: null,
  userEmail: null,
  userName: null,
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
  loading: false,
};

function renderAuthRoutes(initialEntry = "/login") {
  return render(
    <AuthContext.Provider value={mockAuthBase}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  );
}

describe("Cache de inputs em Login e Registro", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("preserva email no Login e nome+email no Registro ao navegar entre as telas, sem cachear senha", () => {
    renderAuthRoutes("/login");

    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "caio@pass.com" } });
    fireEvent.change(screen.getByLabelText("Senha"), { target: { value: "Segredo123" } });

    fireEvent.click(screen.getByRole("link", { name: "Criar conta" }));

    fireEvent.change(screen.getByLabelText("Nome de usuário (opcional)"), { target: { value: "Caio" } });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "novo@pass.com" } });
    fireEvent.change(screen.getByLabelText("Senha"), { target: { value: "OutraSenha123" } });

    fireEvent.click(screen.getByRole("link", { name: "Entrar" }));

    expect((screen.getByLabelText("Email") as HTMLInputElement).value).toBe("caio@pass.com");
    expect((screen.getByLabelText("Senha") as HTMLInputElement).value).toBe("");

    fireEvent.click(screen.getByRole("link", { name: "Criar conta" }));

    expect((screen.getByLabelText("Nome de usuário (opcional)") as HTMLInputElement).value).toBe("Caio");
    expect((screen.getByLabelText("Email") as HTMLInputElement).value).toBe("novo@pass.com");
    expect((screen.getByLabelText("Senha") as HTMLInputElement).value).toBe("");
  });
});

describe("Header do Dashboard", () => {
  it("exibe o nome de usuario e nao expoe o email ao lado do botao Sair", () => {
    const { rerender } = render(
      <AuthContext.Provider
        value={{
          ...mockAuthBase,
          isAuthenticated: true,
          userId: "1",
          userName: "Caio Mizohata",
          userEmail: "caio@secret.com",
        }}
      >
        <MemoryRouter>
          <Dashboard />
        </MemoryRouter>
      </AuthContext.Provider>
    );

    expect(screen.getByText("Caio Mizohata")).toBeInTheDocument();
    expect(screen.queryByText("caio@secret.com")).not.toBeInTheDocument();

    rerender(
      <AuthContext.Provider
        value={{
          ...mockAuthBase,
          isAuthenticated: true,
          userId: "1",
          userName: null,
          userEmail: "caio@secret.com",
        }}
      >
        <MemoryRouter>
          <Dashboard />
        </MemoryRouter>
      </AuthContext.Provider>
    );

    expect(screen.queryByText("caio@secret.com")).not.toBeInTheDocument();
  });

  it("aciona refresh ao clicar no botao de sincronizar credenciais", () => {
    mockRefresh.mockClear();
    render(
      <AuthContext.Provider
        value={{
          ...mockAuthBase,
          isAuthenticated: true,
          userId: "1",
          userName: "Caio",
          userEmail: "caio@secret.com",
        }}
      >
        <MemoryRouter>
          <Dashboard />
        </MemoryRouter>
      </AuthContext.Provider>
    );

    fireEvent.click(screen.getByRole("button", { name: "Sincronizar credenciais" }));
    expect(mockRefresh).toHaveBeenCalledTimes(1);
  });
});
