import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="space-y-4 text-center">
        <h1 className="text-4xl font-bold text-foreground">404</h1>
        <p className="text-base text-muted-foreground">Página não encontrada.</p>
        <Button asChild variant="outline">
          <Link to="/login">Voltar para o início</Link>
        </Button>
      </div>
    </div>
  );
}
