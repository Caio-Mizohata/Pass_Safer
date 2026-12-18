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

const REGISTER_ERROR_OVERRIDES: Partial<Record<number, string>> = {
  409: "Este e-mail já está em uso.",
};

const registerFormCache = { username: "", email: "" };

export default function Register() {
  const [username, setUsername] = useState(registerFormCache.username);
  const [email, setEmail] = useState(registerFormCache.email);
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (password.length < 8) {
      toast({
        variant: "destructive",
        title: "Senha inválida",
        description: "A senha deve ter pelo menos 8 caracteres.",
      });
      return;
    }

    setIsLoading(true);
    try {
      const message = await register({
        username: username.trim() || undefined,
        email,
        password,
      });
      registerFormCache.username = "";
      registerFormCache.email = "";
      toast({ title: "Conta criada!", description: message });
      navigate("/login");
    } catch (error) {
      if (isRateLimitedError(error)) return;
      toast({
        variant: "destructive",
        title: "Erro ao registrar",
        description: getErrorDescription(error, REGISTER_ERROR_OVERRIDES),
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Criar conta"
      description="Preencha os dados para criar sua conta"
      footer={
        <>
          Já tem conta?{" "}
          <Link to="/login" className="font-medium text-foreground underline underline-offset-4 hover:text-muted-foreground transition-colors">
            Entrar
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="username">Nome de usuário (opcional)</Label>
          <Input
            id="username"
            type="text"
            placeholder="Seu nome"
            value={username}
            onChange={(e) => {
              registerFormCache.username = e.target.value;
              setUsername(e.target.value);
            }}
            autoComplete="username"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            placeholder="seu@email.com"
            value={email}
            onChange={(e) => {
              registerFormCache.email = e.target.value;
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
          autoComplete="new-password"
        />
        <Button type="submit" className="w-full" disabled={isLoading}>
          {isLoading ? "Criando conta..." : "Criar conta"}
        </Button>
      </form>
    </AuthLayout>
  );
}
