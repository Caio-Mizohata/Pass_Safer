import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Copy, Eye, EyeOff, Loader2, Pencil, Trash2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { getErrorDescription } from "@/lib/api";
import type { PasswordSummary } from "@/types/api";

const REVEAL_TIMEOUT_MS = 60_000;
const CONFIRM_DELETE_TIMEOUT_MS = 4_000;

interface PasswordCardProps {
  password: PasswordSummary;
  onReveal: (id: string) => Promise<string>;
  onEdit: (pw: PasswordSummary) => void;
  onDelete: (id: string) => void;
  deleting: boolean;
}

export default function PasswordCard({ password, onReveal, onEdit, onDelete, deleting }: PasswordCardProps) {
  const [revealedPassword, setRevealedPassword] = useState<string | null>(null);
  const [revealLoading, setRevealLoading] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const deleteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { toast } = useToast();

  const clearTimers = useCallback(() => {
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    if (deleteTimerRef.current) {
      clearTimeout(deleteTimerRef.current);
      deleteTimerRef.current = null;
    }
  }, []);

  const hidePassword = useCallback(() => {
    setRevealedPassword(null);
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  useEffect(() => {
    hidePassword();
    setConfirmingDelete(false);
  }, [hidePassword, password.id]);

  const handleToggleReveal = async () => {
    if (revealedPassword !== null) {
      hidePassword();
      return;
    }

    setRevealLoading(true);
    try {
      const value = await onReveal(password.id);
      setRevealedPassword(value);
      hideTimerRef.current = setTimeout(hidePassword, REVEAL_TIMEOUT_MS);
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Não foi possível revelar a senha",
        description: getErrorDescription(error),
      });
    } finally {
      setRevealLoading(false);
    }
  };

  const handleCopyPassword = async () => {
    if (revealedPassword === null) {
      toast({
        title: "Revele a senha primeiro",
        description: "Clique no ícone de olho para visualizar a senha antes de copiar.",
      });
      return;
    }

    try {
      if (window.passSaferDesktop?.copySecret) {
        await window.passSaferDesktop.copySecret(revealedPassword, 30_000);
        toast({ title: "Senha copiada! (limpa em 30s)" });
        return;
      }
      await navigator.clipboard.writeText(revealedPassword);
      toast({ title: "Senha copiada!" });
    } catch {
      toast({ variant: "destructive", title: "Erro ao copiar" });
    }
  };

  const handleDeleteClick = () => {
    if (!confirmingDelete) {
      setConfirmingDelete(true);
      deleteTimerRef.current = setTimeout(() => setConfirmingDelete(false), CONFIRM_DELETE_TIMEOUT_MS);
      return;
    }
    setConfirmingDelete(false);
    onDelete(password.id);
  };

  const isRevealed = revealedPassword !== null;

  return (
    <Card className="border-border bg-card shadow-none transition-colors hover:border-foreground/25">
      <CardContent className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1 space-y-3">
            <div className="min-w-0">
              <h3 className="font-semibold text-foreground truncate">{password.serviceName}</h3>
              {password.usernameAccount && (
                <p className="text-xs text-muted-foreground truncate">{password.usernameAccount}</p>
              )}
            </div>

            <div className="flex items-center gap-1 min-w-0">
              <code className="min-w-0 flex-1 rounded bg-muted px-2.5 py-1.5 text-sm font-mono truncate">
                {isRevealed ? revealedPassword : "••••••••••••"}
              </code>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0 text-muted-foreground hover:text-foreground"
                onClick={handleToggleReveal}
                disabled={revealLoading}
                aria-label={isRevealed ? "Ocultar senha" : "Revelar senha"}
              >
                {revealLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : isRevealed ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0 text-muted-foreground hover:text-foreground"
                onClick={handleCopyPassword}
                aria-label="Copiar senha"
              >
                <Copy className="h-4 w-4" />
              </Button>
            </div>

            {password.notes && (
              <p className="text-xs text-muted-foreground line-clamp-2">{password.notes}</p>
            )}
          </div>

          <div className="flex flex-col gap-1 shrink-0">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => onEdit(password)}
              aria-label={`Editar ${password.serviceName}`}
            >
              <Pencil className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant={confirmingDelete ? "destructive" : "ghost"}
              size="icon"
              className={confirmingDelete ? "h-8 w-8" : "h-8 w-8 text-destructive hover:text-destructive"}
              onClick={handleDeleteClick}
              disabled={deleting}
              aria-label={
                confirmingDelete
                  ? `Confirmar exclusão de ${password.serviceName}`
                  : `Excluir ${password.serviceName}`
              }
              title={confirmingDelete ? "Clique novamente para confirmar" : "Excluir"}
            >
              {deleting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : confirmingDelete ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Trash2 className="h-3.5 w-3.5" />
              )}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
