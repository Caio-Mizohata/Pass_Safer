import type { ReactNode } from "react";
import { Shield } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ThemeToggle } from "@/components/ThemeToggle";

interface AuthLayoutProps {
  title: string;
  description: string;
  footer: ReactNode;
  children: ReactNode;
}

export function AuthLayout({ title, description, footer, children }: AuthLayoutProps) {
  return (
    <div className="relative flex min-h-screen items-center justify-center bg-background px-4 py-8 sm:py-12">
      <ThemeToggle className="absolute right-4 top-4" />
      <div className="w-full max-w-md space-y-6 sm:space-y-8">
        <div className="flex flex-col items-center gap-2.5 text-center">
          <div className="flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-2xl bg-primary">
            <Shield className="h-6 w-6 sm:h-7 sm:w-7 text-primary-foreground" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Pass<span className="text-emerald-500">Safer</span>
          </h1>
          <p className="text-sm text-muted-foreground">Suas senhas, protegidas.</p>
        </div>

        <Card className="border-border/60 bg-card/90 shadow-lg shadow-primary/10 backdrop-blur-sm">
          <CardHeader className="pb-4">
            <CardTitle className="text-xl">{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </CardHeader>
          <CardContent>{children}</CardContent>
        </Card>

        <p className="text-center text-sm text-muted-foreground">{footer}</p>
      </div>
    </div>
  );
}
