import { useCallback, useEffect, useState } from "react";
import { getErrorDescription, isRateLimitedError, passwordsApi } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import type { CreatePasswordRequest, PasswordSummary, UpdatePasswordRequest } from "@/types/api";

export function usePasswords() {
  const { toast } = useToast();
  const [passwords, setPasswords] = useState<PasswordSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const notifyError = useCallback(
    (title: string, error: unknown) => {
      if (isRateLimitedError(error)) return;
      toast({
        variant: "destructive",
        title,
        description: getErrorDescription(error),
      });
    },
    [toast]
  );

  const load = useCallback(
    async (showLoader = true) => {
      if (showLoader) setLoading(true);
      try {
        setPasswords(await passwordsApi.list());
      } catch (error) {
        notifyError("Erro ao carregar credenciais", error);
      } finally {
        if (showLoader) setLoading(false);
      }
    },
    [notifyError]
  );

  useEffect(() => {
    void load(true);
  }, [load]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      setPasswords(await passwordsApi.list());
    } catch (error) {
      notifyError("Erro ao sincronizar credenciais", error);
    } finally {
      setRefreshing(false);
    }
  }, [notifyError]);

  const save = useCallback(
    async (data: CreatePasswordRequest | UpdatePasswordRequest, id?: string) => {
      try {
        if (id) {
          await passwordsApi.update(id, data as UpdatePasswordRequest);
        } else {
          await passwordsApi.create(data as CreatePasswordRequest);
        }
        await load(false);
        toast({ title: id ? "Credencial atualizada!" : "Credencial criada!" });
      } catch (error) {
        notifyError("Erro ao salvar credencial", error);
        throw error;
      }
    },
    [load, notifyError, toast]
  );

  const remove = useCallback(
    async (id: string) => {
      setDeletingId(id);
      try {
        await passwordsApi.delete(id);
        setPasswords((prev) => prev.filter((pw) => pw.id !== id));
        toast({ title: "Credencial removida!" });
      } catch (error) {
        notifyError("Erro ao deletar", error);
      } finally {
        setDeletingId(null);
      }
    },
    [notifyError, toast]
  );

  const reveal = useCallback(async (id: string) => {
    const detail = await passwordsApi.getById(id);
    return detail.password;
  }, []);

  return { passwords, loading, refreshing, deletingId, refresh, save, remove, reveal };
}
