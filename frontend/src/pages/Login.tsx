import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/useAuth";
import { AuthLayout } from "@/components/AuthLayout";
import { PasswordInput } from "@/components/PasswordInput";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { getErrorDescription, isRateLimitedError } from "@/lib/api";

const LOGIN_ERROR_OVERRIDES: Partial<Record<number, string>> = {
  401: "Credenciais inválidas.",
  404: "Conta não encontrada.",
};

let cachedLoginEmail = "";

export default function Login() {
  const [email, setEmail] = useState(cachedLoginEmail);
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      await login({ email, password });
      cachedLoginEmail = "";
      navigate("/dashboard");
    } catch (error) {
      if (isRateLimitedError(error)) return;
      toast({
        variant: "destructive",
        title: "Erro ao entrar",
        description: getErrorDescription(error, LOGIN_ERROR_OVERRIDES),
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Entrar"
      description="Acesse sua conta para gerenciar suas senhas"
      footer={
        <>
          Não tem conta?{" "}
          <Link to="/register" className="font-medium text-emerald-500 hover:text-emerald-400 transition-colors">
            Criar conta
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            placeholder="seu@email.com"
            value={email}
            onChange={(e) => {
              cachedLoginEmail = e.target.value;
              setEmail(e.target.value);
            }}
            required
            autoComplete="email"
          />
        </div>
        <PasswordInput
          id="password"
          label="Senha"
          placeholder="••••••••"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
        />
        <div className="flex justify-end">
          <Link
            to="/reset-password"
            className="text-xs font-medium text-emerald-500 hover:text-emerald-400 transition-colors"
          >
            Esqueci minha senha
          </Link>
        </div>
        <Button type="submit" className="w-full" disabled={isLoading}>
          {isLoading ? "Entrando..." : "Entrar"}
        </Button>
      </form>
    </AuthLayout>
  );
}
