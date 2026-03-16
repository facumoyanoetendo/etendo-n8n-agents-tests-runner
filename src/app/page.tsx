"use client";

import { useEffect, useState } from "react";
import { PlayCircle, CheckCircle2, XCircle, Clock, Loader2, Bot, FlaskConical, LayoutList, ChevronRight } from "lucide-react";
import Link from "next/link";
import { AppShell } from "@/components/app-shell";

type Run = {
  id: string;
  status: string;
  summary: Record<string, unknown> | null;
  createdAt: string;
  agent: { name: string };
  suite: { name: string } | null;
};

const statusIcon: Record<string, typeof Clock> = { pending: Clock, running: Loader2, completed: CheckCircle2, failed: XCircle };
const statusColor: Record<string, string> = { pending: "text-muted", running: "text-accent", completed: "text-success", failed: "text-danger" };
const statusLabel: Record<string, string> = { pending: "Pendiente", running: "Corriendo", completed: "Completado", failed: "Fallido" };
const statusChip: Record<string, string> = {
  pending: "bg-panel text-muted border border-border",
  running: "bg-accent-soft text-accent",
  completed: "bg-[color:var(--success-soft,rgba(34,197,94,0.12))] text-success",
  failed: "bg-[color:var(--danger-soft,rgba(239,68,68,0.12))] text-danger",
};

function SkeletonCard() {
  return (
    <div className="rounded-[24px] border border-border bg-panel p-6 shadow-[0_16px_36px_var(--shadow-color)] animate-pulse">
      <div className="h-3 w-20 rounded-full bg-border mb-3" />
      <div className="h-8 w-12 rounded-lg bg-border" />
    </div>
  );
}

export default function Home() {
  const [stats, setStats] = useState({ agents: 0, cases: 0, suites: 0, runs: 0 });
  const [recentRuns, setRecentRuns] = useState<Run[]>([]);
  const [loading, setLoading] = useState(true);
  const [passRate, setPassRate] = useState<number | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/agents").then((r) => r.json()),
      fetch("/api/test-cases").then((r) => r.json()),
      fetch("/api/suites").then((r) => r.json()),
      fetch("/api/runs?limit=5").then((r) => r.json()),
    ]).then(([agents, cases, suites, runsData]) => {
      setStats({
        agents: agents.length,
        cases: cases.length,
        suites: suites.length,
        runs: runsData.total,
      });
      setRecentRuns(runsData.runs);
      // Compute pass rate from status counts
      const sc = runsData.statusCounts as Record<string, number> | undefined;
      if (sc) {
        const completed = sc.completed || 0;
        const total = Object.values(sc).reduce((a: number, b) => a + (b as number), 0);
        if (total > 0) setPassRate(Math.round((completed / total) * 100));
      }
      setLoading(false);
    });
  }, []);

  const quickLinks = [
    { href: "/agents", label: "Agentes", desc: "Registra y configura webhooks", icon: Bot, color: "text-accent" },
    { href: "/test-cases", label: "Casos", desc: "Define inputs y checks", icon: FlaskConical, color: "text-success" },
    { href: "/suites", label: "Suites", desc: "Agrupa casos en secuencias", icon: LayoutList, color: "text-warning" },
  ];

  return (
    <AppShell eyebrow="Resumen" title="Consola de pruebas de agentes" description="Define casos reutilizables, arma suites y ejecuta pruebas contra agentes de n8n.">
      <div className="grid gap-6">
        {/* Stats */}
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {loading ? (
            <>
              <SkeletonCard /><SkeletonCard /><SkeletonCard /><SkeletonCard />
            </>
          ) : (
            <>
              <div className="rounded-[24px] border border-border bg-panel p-6 shadow-[0_16px_36px_var(--shadow-color)]">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">Agentes</p>
                <p className="mt-2 text-4xl font-bold tracking-tight">{stats.agents}</p>
              </div>
              <div className="rounded-[24px] border border-border bg-panel p-6 shadow-[0_16px_36px_var(--shadow-color)] [background:color-mix(in_srgb,var(--accent)_6%,var(--panel))]">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">Casos</p>
                <p className="mt-2 text-4xl font-bold tracking-tight">{stats.cases}</p>
              </div>
              <div className="rounded-[24px] border border-border bg-panel p-6 shadow-[0_16px_36px_var(--shadow-color)] [background:color-mix(in_srgb,var(--success)_6%,var(--panel))]">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">Suites</p>
                <p className="mt-2 text-4xl font-bold tracking-tight">{stats.suites}</p>
              </div>
              <div className="rounded-[24px] border border-border bg-panel p-6 shadow-[0_16px_36px_var(--shadow-color)] [background:color-mix(in_srgb,var(--warning)_6%,var(--panel))]">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">Runs</p>
                <p className="mt-2 text-4xl font-bold tracking-tight">{stats.runs}</p>
                {passRate !== null && (
                  <p className="mt-1 text-xs text-muted">{passRate}% completados</p>
                )}
              </div>
            </>
          )}
        </section>

        <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
          {/* Quick actions */}
          <section className="rounded-[24px] border border-border bg-panel p-6 shadow-[0_16px_36px_var(--shadow-color)]">
            <h2 className="text-xl font-semibold tracking-tight mb-1">Ejecutar pruebas</h2>
            <p className="text-sm text-muted mb-5">Selecciona un agente y suite, ejecuta y revisa resultados.</p>
            <Link href="/runs"
              className="inline-flex items-center gap-2 rounded-full bg-accent px-5 py-3 text-sm font-semibold text-white transition hover:brightness-110">
              <PlayCircle className="h-4 w-4" /> Ir a ejecutar
            </Link>
            <div className="mt-6 space-y-2">
              {quickLinks.map(({ href, label, desc, icon: Icon, color }) => (
                <Link key={href} href={href}
                  className="flex items-center gap-3 rounded-[16px] border border-border bg-panel-strong px-4 py-3 transition hover:border-accent/20 group">
                  <Icon className={`h-4 w-4 shrink-0 ${color}`} />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium">{label}</div>
                    <div className="text-xs text-muted">{desc}</div>
                  </div>
                  <ChevronRight className="h-3.5 w-3.5 text-muted opacity-0 group-hover:opacity-100 transition" />
                </Link>
              ))}
            </div>
          </section>

          {/* Recent runs */}
          <section className="rounded-[24px] border border-border bg-panel p-6 shadow-[0_16px_36px_var(--shadow-color)]">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-semibold tracking-tight">Ultimas ejecuciones</h2>
              <Link href="/runs" className="text-xs font-medium text-accent hover:underline">Ver todas</Link>
            </div>
            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex items-center gap-3 rounded-[16px] border border-border bg-panel-strong px-4 py-3 animate-pulse">
                    <div className="h-4 w-4 rounded-full bg-border shrink-0" />
                    <div className="flex-1 space-y-1.5">
                      <div className="h-3 w-32 rounded bg-border" />
                      <div className="h-2.5 w-24 rounded bg-border" />
                    </div>
                  </div>
                ))}
              </div>
            ) : recentRuns.length === 0 ? (
              <p className="text-sm text-muted">No hay ejecuciones registradas.</p>
            ) : (
              <div className="space-y-2">
                {recentRuns.map((run) => {
                  const Icon = statusIcon[run.status] || Clock;
                  const color = statusColor[run.status] || "text-muted";
                  const summary = run.summary as Record<string, unknown> | null;
                  const label = String(summary?.runLabel || run.agent.name);
                  return (
                    <Link key={run.id} href={`/runs/${run.id}`}
                      className="flex items-center gap-3 rounded-[16px] border border-border bg-panel-strong px-4 py-3 transition hover:border-accent/20">
                      <Icon className={`h-4 w-4 shrink-0 ${color} ${run.status === "running" ? "animate-spin" : ""}`} />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium truncate">{label}</div>
                        <div className="text-xs text-muted">{new Date(run.createdAt).toLocaleString("es")}</div>
                      </div>
                      {run.status === "completed" && summary ? (
                        <span className="text-xs font-mono shrink-0">
                          <span className="text-success">{String(summary.passed || 0)}</span>
                          <span className="text-muted">/</span>
                          <span className="text-danger">{String(summary.failed || 0)}</span>
                        </span>
                      ) : (
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${statusChip[run.status] || statusChip.pending}`}>
                          {statusLabel[run.status] || run.status}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </AppShell>
  );
}
