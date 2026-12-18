import { useState, useCallback, useEffect, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { authApi, setApiErrorHandlers } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { AuthContext } from "@/contexts/auth-context";
import type { LoginRequest, RegisterRequest } from "@/types/api";

export function AuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();

  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userName, setUserName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const clearAuthState = useCallback(() => {
    setIsAuthenticated(false);
    setUserId(null);
    setUserEmail(null);
    setUserName(null);
  }, []);

  useEffect(() => {
    setApiErrorHandlers({
      onUnauthorized: () => {
        clearAuthState();
        if (
          location.pathname !== "/login" &&
          location.pathname !== "/register" &&
          location.pathname !== "/reset-password"
        ) {
          navigate("/login", { replace: true });
        }
      },
      onRateLimited: (error) => {
        const retryHint = error.retryAfter ? ` Aguarde ${error.retryAfter}s antes de tentar novamente.` : "";
        toast({
          variant: "destructive",
          title: "Limite de requisições atingido",
          description: `${error.message}${retryHint}`,
        });
      },
      onServerError: (error) => {
        toast({
          variant: "destructive",
          title: "Erro no servidor",
          description: error.message,
        });
      },
    });

    return () => setApiErrorHandlers(null);
  }, [clearAuthState, location.pathname, navigate, toast]);

  useEffect(() => {
    let active = true;

    Promise.allSettled([authApi.bootstrapCsrf(), authApi.me()])
      .then(([, meResult]) => {
        if (!active) return;
        if (meResult.status === "fulfilled") {
          const user = meResult.value.user ?? meResult.value.usuario;
          if (user?.id) {
            setIsAuthenticated(true);
            setUserId(user.id);
            setUserEmail(user.email ?? null);
            setUserName(user.username ?? null);
          }
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!loading && isAuthenticated && (location.pathname === "/login" || location.pathname === "/register")) {
      navigate("/dashboard", { replace: true });
    }
  }, [isAuthenticated, loading, location.pathname, navigate]);

  const login = useCallback(async (data: LoginRequest) => {
    await authApi.bootstrapCsrf();
    const response = await authApi.login(data);

    const user = response.user ?? response.usuario;
    setIsAuthenticated(true);
    setUserId(user?.id ?? null);
    setUserEmail(user?.email ?? data.email);
    setUserName(user?.username ?? null);
  }, []);

  const register = useCallback(async (data: RegisterRequest) => {
    await authApi.bootstrapCsrf();
    const response = await authApi.register(data);
    return response.message;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Mesmo se o backend falhar, limpa a sessão localmente.
    }
    clearAuthState();
    navigate("/login", { replace: true });
  }, [clearAuthState, navigate]);

  useEffect(() => {
    if (!window.passSaferDesktop?.onVaultLock) return;
    return window.passSaferDesktop.onVaultLock(() => {
      if (isAuthenticated) {
        void logout();
      } else {
        clearAuthState();
      }
    });
  }, [clearAuthState, isAuthenticated, logout]);

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        userId,
        userEmail,
        userName,
        login,
        register,
        logout,
        loading,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
