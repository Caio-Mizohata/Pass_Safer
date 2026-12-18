import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import ResetPassword from "./ResetPassword";
import { authApi } from "@/lib/api";

vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return {
    ...actual,
    authApi: {
      ...actual.authApi,
      forgotPassword: vi.fn(),
      resetPassword: vi.fn(),
    },
  };
});

function renderResetPage(initialEntry = "/reset-password") {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/login" element={<div>Tela de Login</div>} />
      </Routes>
    </MemoryRouter>
  );
}

describe("ResetPassword", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("envia solicitacao de codigo na etapa 1 e avanca para etapa 2 mantendo o email", async () => {
    vi.mocked(authApi.forgotPassword).mockResolvedValueOnce({
      error: false,
      message: "Se o email estiver cadastrado, as instruções de redefinição foram enviadas",
    });

    renderResetPage();

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "  user@example.com  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Enviar instruções" }));

    await waitFor(() => {
      expect(authApi.forgotPassword).toHaveBeenCalledWith({ email: "user@example.com" });
    });
    expect(screen.getByLabelText("Código de 6 dígitos")).toBeInTheDocument();
  });

  it("abre direto na etapa 2 quando a URL possui ?email=", () => {
    renderResetPage("/reset-password?email=user%40example.com");

    const input = screen.getByLabelText("Email") as HTMLInputElement;
    expect(input.value).toBe("user@example.com");
    expect(screen.getByLabelText("Código de 6 dígitos")).toBeInTheDocument();
  });

  it("filtra apenas digitos no codigo e impede envio com codigo/senha invalidos", () => {
    renderResetPage("/reset-password?email=user%40example.com");

    const codeInput = screen.getByLabelText("Código de 6 dígitos") as HTMLInputElement;
    fireEvent.change(codeInput, { target: { value: "12a34" } });
    expect(codeInput.value).toBe("1234");

    fireEvent.change(screen.getByLabelText("Nova senha"), { target: { value: "NovaSenha123" } });
    fireEvent.change(screen.getByLabelText("Confirmar nova senha"), { target: { value: "NovaSenha123" } });
    fireEvent.click(screen.getByRole("button", { name: "Redefinir senha" }));
    expect(authApi.resetPassword).not.toHaveBeenCalled();

    fireEvent.change(codeInput, { target: { value: "482913" } });
    fireEvent.change(screen.getByLabelText("Confirmar nova senha"), { target: { value: "OutraSenha123" } });
    fireEvent.click(screen.getByRole("button", { name: "Redefinir senha" }));
    expect(authApi.resetPassword).not.toHaveBeenCalled();
  });

  it("redefine a senha com codigo de 6 digitos valido e redireciona para /login", async () => {
    vi.mocked(authApi.resetPassword).mockResolvedValueOnce({
      error: false,
      message: "Senha redefinida com sucesso",
    });

    renderResetPage("/reset-password?email=user%40example.com");

    fireEvent.change(screen.getByLabelText("Código de 6 dígitos"), { target: { value: "482913" } });
    fireEvent.change(screen.getByLabelText("Nova senha"), { target: { value: "NovaSenha123" } });
    fireEvent.change(screen.getByLabelText("Confirmar nova senha"), { target: { value: "NovaSenha123" } });
    fireEvent.click(screen.getByRole("button", { name: "Redefinir senha" }));

    await waitFor(() => {
      expect(authApi.resetPassword).toHaveBeenCalledWith({
        email: "user@example.com",
        code: "482913",
        newPassword: "NovaSenha123",
      });
    });
    expect(await screen.findByText("Tela de Login")).toBeInTheDocument();
  });
});
