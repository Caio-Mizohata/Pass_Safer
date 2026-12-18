import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AuthLayout } from "@/components/AuthLayout";
import { PasswordInput } from "@/components/PasswordInput";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { authApi, getErrorDescription, isRateLimitedError } from "@/lib/api";

type ResetStep = "request" | "confirm";

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const initialEmail = searchParams.get("email")?.trim() ?? "";

  const [step, setStep] = useState<ResetStep>(initialEmail ? "confirm" : "request");
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const navigate = useNavigate();
  const { toast } = useToast();

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const response = await authApi.forgotPassword({ email: email.trim() });
      toast({
        title: "Instruções enviadas",
        description: response.message,
      });
      setStep("confirm");
    } catch (error) {
      if (isRateLimitedError(error)) return;
      toast({
        variant: "destructive",
        title: "Erro ao enviar instruções",
        description: getErrorDescription(error),
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const trimmedEmail = email.trim();
    const cleanCode = code.trim();

    if (!trimmedEmail) {
      toast({
        variant: "destructive",
        title: "Email obrigatório",
        description: "Informe o e-mail da conta.",
      });
      return;
    }

    if (!/^\d{6}$/.test(cleanCode)) {
      toast({
        variant: "destructive",
        title: "Código inválido",
        description: "Informe o código numérico de 6 dígitos recebido no e-mail.",
      });
      return;
    }

    if (newPassword.length < 8) {
      toast({
        variant: "destructive",
        title: "Senha inválida",
        description: "A nova senha deve ter pelo menos 8 caracteres.",
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      toast({
        variant: "destructive",
        title: "Senhas diferentes",
        description: "A confirmação precisa ser igual à nova senha.",
      });
      return;
    }

    setIsLoading(true);
    try {
      const response = await authApi.resetPassword({
        email: trimmedEmail,
        code: cleanCode,
        newPassword,
      });
      toast({
        title: "Senha redefinida!",
        description: response.message,
      });
      navigate("/login");
    } catch (error) {
      if (isRateLimitedError(error)) return;
      toast({
        variant: "destructive",
        title: "Erro ao redefinir senha",
        description: getErrorDescription(error),
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Redefinir senha"
      description={
        step === "request"
          ? "Informe seu e-mail para receber o código de 6 dígitos"
          : "Digite o código de 6 dígitos enviado ao seu e-mail e escolha sua nova senha"
      }
      footer={
        <>
          Lembrou sua senha?{" "}
          <Link to="/login" className="font-medium text-foreground underline underline-offset-4 hover:text-muted-foreground transition-colors">
            Voltar para o login
          </Link>
        </>
      }
    >
      {step === "request" ? (
        <form onSubmit={handleRequestSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              placeholder="seu@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
            />
          </div>
          <Button type="submit" className="w-full" disabled={isLoading}>
            {isLoading ? "Enviando..." : "Enviar instruções"}
          </Button>
          <div className="text-center">
            <button
              type="button"
              onClick={() => setStep("confirm")}
              className="text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              Já tenho um código
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleResetSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="confirm-email">Email</Label>
            <Input
              id="confirm-email"
              type="email"
              placeholder="seu@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="code">Código de 6 dígitos</Label>
            <Input
              id="code"
              type="text"
              inputMode="numeric"
              maxLength={6}
              placeholder="000000"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              required
              autoComplete="one-time-code"
              className="font-mono text-center text-lg tracking-[0.4em]"
            />
          </div>
          <PasswordInput
            id="new-password"
            label="Nova senha"
            placeholder="••••••••"
            value={newPassword}
            onChange={setNewPassword}
            autoComplete="new-password"
          />
          <PasswordInput
            id="confirm-password"
            label="Confirmar nova senha"
            placeholder="••••••••"
            value={confirmPassword}
            onChange={setConfirmPassword}
            autoComplete="new-password"
          />
          <Button type="submit" className="w-full" disabled={isLoading}>
            {isLoading ? "Redefinindo..." : "Redefinir senha"}
          </Button>
          <div className="text-center">
            <button
              type="button"
              onClick={() => setStep("request")}
              className="text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              Solicitar novo código
            </button>
          </div>
        </form>
      )}
    </AuthLayout>
  );
}
