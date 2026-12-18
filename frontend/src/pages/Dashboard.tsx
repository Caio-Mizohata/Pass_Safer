import { useMemo, useState } from "react";
import { Shield, Plus, LogOut, Search, Loader2, RefreshCw } from "lucide-react";
import { useAuth } from "@/contexts/useAuth";
import { usePasswords } from "@/hooks/usePasswords";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import PasswordCard from "@/components/PasswordCard";
import PasswordFormDialog from "@/components/PasswordFormDialog";
import { ThemeToggle } from "@/components/ThemeToggle";
import type { PasswordSummary } from "@/types/api";

export default function Dashboard() {
  const { logout, userName } = useAuth();
  const { passwords, loading, refreshing, deletingId, refresh, save, remove, reveal } = usePasswords();

  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<PasswordSummary | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const filteredPasswords = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return passwords;
    return passwords.filter(
      (pw) =>
        pw.serviceName.toLowerCase().includes(query) ||
        pw.usernameAccount?.toLowerCase().includes(query) ||
        pw.notes?.toLowerCase().includes(query)
    );
  }, [passwords, search]);

  const handleCreate = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  const handleEdit = (pw: PasswordSummary) => {
    setEditing(pw);
    setDialogOpen(true);
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b border-border bg-background">
        <div className="mx-auto flex max-w-screen-2xl items-center justify-between gap-2 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 min-w-0">
            <Shield className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-500" />
            <span className="text-lg font-bold text-foreground truncate">
              Pass<span className="text-emerald-600 dark:text-emerald-500">Safer</span>
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            {userName && (
              <span className="hidden sm:inline max-w-[220px] truncate text-sm text-muted-foreground">
                {userName}
              </span>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => void refresh()}
              disabled={loading || refreshing}
              aria-label="Sincronizar credenciais"
              title="Sincronizar credenciais"
            >
              <RefreshCw className={refreshing ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
            </Button>
            <ThemeToggle />
            <Button
              variant="ghost"
              size="sm"
              onClick={handleLogout}
              disabled={loggingOut}
              aria-label="Sair"
              className="gap-1.5 px-2.5"
            >
              <LogOut className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">{loggingOut ? "Saindo..." : "Sair"}</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-screen-2xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <div className="mb-6 flex flex-col gap-3 sm:mb-8 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Seu Cofre</h1>
            <p className="text-sm text-muted-foreground">
              {passwords.length} {passwords.length === 1 ? "credencial" : "credenciais"} armazenada
              {passwords.length === 1 ? "" : "s"}
            </p>
          </div>
          <Button onClick={handleCreate} className="w-full sm:w-auto">
            <Plus className="mr-1.5 h-4 w-4" />
            Nova credencial
          </Button>
        </div>

        {passwords.length > 0 && (
          <div className="relative mb-6 max-w-xl">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Buscar por serviço, usuário ou nota..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>
        )}

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <Loader2 className="mb-3 h-6 w-6 animate-spin text-muted-foreground" />
            <p className="text-sm text-muted-foreground">Carregando credenciais...</p>
          </div>
        ) : passwords.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-14 px-4 text-center">
            <h2 className="mb-1 text-base font-semibold text-foreground">Nenhuma credencial cadastrada</h2>
            <p className="mb-5 text-sm text-muted-foreground">
              Adicione sua primeira credencial para começar.
            </p>
            <Button onClick={handleCreate}>
              <Plus className="mr-1.5 h-4 w-4" />
              Adicionar credencial
            </Button>
          </div>
        ) : filteredPasswords.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-muted-foreground">Nenhum resultado para &ldquo;{search}&rdquo;</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {filteredPasswords.map((pw) => (
              <PasswordCard
                key={pw.id}
                password={pw}
                onReveal={reveal}
                onEdit={handleEdit}
                onDelete={remove}
                deleting={deletingId === pw.id}
              />
            ))}
          </div>
        )}
      </main>

      <PasswordFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        editing={editing}
        onSubmit={save}
      />
    </div>
  );
}
