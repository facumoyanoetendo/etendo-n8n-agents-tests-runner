"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, Blocks, Bot, FolderKanban, FlaskConical, LogOut } from "lucide-react";
import { useRouter } from "next/navigation";

import { ThemeToggle } from "@/components/theme-toggle";

const navigation = [
  { href: "/", label: "Resumen", icon: Activity },
  { href: "/agents", label: "Agentes", icon: Bot },
  { href: "/test-cases", label: "Casos", icon: FlaskConical },
  { href: "/suites", label: "Suites", icon: FolderKanban },
  { href: "/runs", label: "Runs", icon: Blocks },
];

type AppShellProps = {
  title: string;
  eyebrow?: string;
  description?: string;
  children: React.ReactNode;
};

export function AppShell({ title, eyebrow, description, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto flex min-h-screen w-full max-w-[1440px] gap-6 px-4 py-4 sm:px-6 xl:px-8">
        <aside className="hidden w-64 shrink-0 rounded-[24px] border border-border bg-sidebar p-4 shadow-[0_16px_40px_var(--shadow-color)] backdrop-blur xl:flex xl:flex-col">
          <div className="border-b border-border px-2 pb-5">
            <div className="text-xs font-semibold uppercase tracking-[0.24em] text-accent">Agent Test UI</div>
            <p className="mt-3 text-lg font-semibold tracking-tight">Pruebas de agentes con n8n</p>
          </div>

          <nav className="mt-5 flex flex-1 flex-col gap-1.5">
            {navigation.map(({ href, label, icon: Icon }) => {
              const isActive = href === "/" ? pathname === "/" : pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  className={`flex items-center gap-3 rounded-2xl px-3 py-3 text-sm font-medium transition ${
                    isActive
                      ? "bg-accent-soft text-accent"
                      : "text-muted hover:bg-panel hover:text-foreground"
                  }`}
                >
                  <span className={`rounded-xl border p-2 ${
                    isActive
                      ? "border-accent/30 bg-accent-soft text-accent"
                      : "border-border bg-panel-strong text-muted"
                  }`}>
                    <Icon className="h-4 w-4" />
                  </span>
                  <span>{label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="mt-auto border-t border-border pt-4">
            <button
              onClick={handleLogout}
              className="flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-sm font-medium text-muted transition hover:bg-panel hover:text-foreground"
            >
              <span className="rounded-xl border border-border bg-panel-strong p-2 text-muted">
                <LogOut className="h-4 w-4" />
              </span>
              <span>Cerrar sesión</span>
            </button>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col gap-6">
          <header className="rounded-[24px] border border-border bg-panel px-5 py-4 shadow-[0_16px_40px_var(--shadow-color)] backdrop-blur">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0">
                {eyebrow ? <div className="text-xs font-semibold uppercase tracking-[0.24em] text-accent">{eyebrow}</div> : null}
                <h1 className="mt-2 text-3xl font-semibold tracking-tight">{title}</h1>
                {description ? <p className="mt-2 max-w-3xl text-sm leading-7 text-muted">{description}</p> : null}
              </div>

              <div className="flex items-center">
                <ThemeToggle />
              </div>
            </div>
          </header>

          <main className="flex-1">{children}</main>
        </div>
      </div>
    </div>
  );
}
