"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import {
  Play, ChevronDown, ExternalLink, Clock, CheckCircle2, XCircle,
  Loader2, StopCircle, ChevronUp, Filter, AlertTriangle,
} from "lucide-react";
import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { StatCard } from "@/components/ui";

type Agent = { id: string; name: string; slug: string };
type Suite = { id: string; name: string; slug: string; _count: { suiteCases: number } };
type TestCase = { id: string; name: string; slug: string; description: string | null };
type Run = {
  id: string;
  agentId: string;
  suiteId: string | null;
  mode: string;
  status: string;
  startedAt: string | null;
  finishedAt: string | null;
  summary: Record<string, unknown> | null;
  createdAt: string;
  agent: { id: string; name: string; slug: string };
  suite: { id: string; name: string; slug: string } | null;
  _count: { testResults: number };
};
type RunList = {
  runs: Run[];
  total: number;
  page: number;
  totalPages: number;
  statusCounts: Record<string, number>;
};

type ConfirmState = {
  agentName: string;
  modeName: string;
  caseCount: number;
  label: string;
};

const statusConfig: Record<string, { icon: typeof Clock; color: string; label: string }> = {
  pending: { icon: Clock, color: "text-muted", label: "Pendiente" },
  running: { icon: Loader2, color: "text-accent", label: "Corriendo" },
  completed: { icon: CheckCircle2, color: "text-success", label: "Completado" },
  failed: { icon: XCircle, color: "text-danger", label: "Fallido" },
  stopped: { icon: StopCircle, color: "text-warning", label: "Detenida" },
};

const STATUS_FILTER_OPTIONS = [
  { value: "", label: "Todos" },
  { value: "completed", label: "Completados" },
  { value: "failed", label: "Fallidos" },
  { value: "running", label: "Corriendo" },
  { value: "pending", label: "Pendiente" },
];

export default function RunsPage() {
  return <Suspense><RunsPageInner /></Suspense>;
}

function RunsPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const preAgentId = searchParams.get("agentId") || "";
  const preSuiteId = searchParams.get("suiteId") || "";

  const [agents, setAgents] = useState<Agent[]>([]);
  const [suites, setSuites] = useState<Suite[]>([]);
  const [cases, setCases] = useState<TestCase[]>([]);
  const [selectedAgentId, setSelectedAgentId] = useState(preAgentId);
  const [selectedSuiteId, setSelectedSuiteId] = useState(preSuiteId);
  const [selectedCaseIds, setSelectedCaseIds] = useState<string[]>([]);
  const [runLabel, setRunLabel] = useState("");
  const [mode, setMode] = useState<"suite" | "cases">(preSuiteId ? "suite" : "cases");
  const [formCollapsed, setFormCollapsed] = useState(false);

  const [executing, setExecuting] = useState(false);
  const [execError, setExecError] = useState<string | null>(null);
  const [confirmPending, setConfirmPending] = useState<ConfirmState | null>(null);

  const [runs, setRuns] = useState<Run[]>([]);
  const [runsTotal, setRunsTotal] = useState(0);
  const [runsTotalPages, setRunsTotalPages] = useState(1);
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({});
  const [runsPage, setRunsPage] = useState(1);
  const [loadingRuns, setLoadingRuns] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");

  const fetchAgents = useCallback(async () => {
    const res = await fetch("/api/agents");
    const data = await res.json();
    setAgents(data);
    if (data.length > 0 && !selectedAgentId) setSelectedAgentId(data[0].id);
  }, [selectedAgentId]);

  const fetchSuitesAndCases = useCallback(async () => {
    if (!selectedAgentId) return;
    const [sRes, cRes] = await Promise.all([
      fetch(`/api/suites?agentId=${selectedAgentId}`),
      fetch(`/api/test-cases?agentId=${selectedAgentId}`),
    ]);
    setSuites(await sRes.json());
    setCases(await cRes.json());
  }, [selectedAgentId]);

  const fetchRuns = useCallback(async () => {
    setLoadingRuns(true);
    const params = new URLSearchParams({ page: String(runsPage), limit: "10" });
    if (selectedAgentId) params.set("agentId", selectedAgentId);
    if (statusFilter) params.set("status", statusFilter);
    const res = await fetch(`/api/runs?${params}`);
    const data: RunList = await res.json();
    setRuns(data.runs);
    setRunsTotal(data.total);
    setRunsTotalPages(data.totalPages);
    setStatusCounts(data.statusCounts ?? {});
    setLoadingRuns(false);
  }, [selectedAgentId, runsPage, statusFilter]);

  useEffect(() => { fetchAgents(); }, [fetchAgents]);
  useEffect(() => {
    fetchSuitesAndCases();
    // Sync agentId to URL
    if (selectedAgentId) {
      const params = new URLSearchParams(searchParams.toString());
      params.set("agentId", selectedAgentId);
      router.replace(`?${params.toString()}`, { scroll: false });
    }
  }, [fetchSuitesAndCases]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { fetchRuns(); }, [fetchRuns]);

  function toggleCase(id: string) {
    setSelectedCaseIds((prev) => prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]);
  }

  function handleExecuteClick() {
    setExecError(null);
    if (mode === "suite" && !selectedSuiteId) {
      setExecError("Selecciona una suite.");
      return;
    }
    if (mode === "cases" && !selectedCaseIds.length) {
      setExecError("Selecciona al menos un caso.");
      return;
    }
    const agentName = agents.find((a) => a.id === selectedAgentId)?.name ?? selectedAgentId;
    let caseCount = 0;
    let modeName = "";
    if (mode === "suite") {
      const suite = suites.find((s) => s.id === selectedSuiteId);
      caseCount = suite?._count.suiteCases ?? 0;
      modeName = `Suite: ${suite?.name ?? selectedSuiteId}`;
    } else {
      caseCount = selectedCaseIds.length;
      modeName = "Casos individuales";
    }
    setConfirmPending({ agentName, modeName, caseCount, label: runLabel });
  }

  async function doExecute() {
    setExecuting(true);
    setExecError(null);
    setConfirmPending(null);
    const payload: Record<string, unknown> = {
      agentId: selectedAgentId,
      runLabel: runLabel || undefined,
      mode: "real",
    };
    if (mode === "suite" && selectedSuiteId) {
      payload.suiteId = selectedSuiteId;
    } else {
      payload.testCaseIds = selectedCaseIds;
    }

    try {
      const res = await fetch("/api/runs/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setExecError(data.error || "Error al ejecutar.");
        setExecuting(false);
        return;
      }
      router.push(`/runs/${data.id}`);
    } catch (err) {
      setExecError(err instanceof Error ? err.message : "Error de conexion.");
      setExecuting(false);
    }
  }

  const totalRunning = (statusCounts.running ?? 0) + (statusCounts.pending ?? 0);
  const totalCompleted = statusCounts.completed ?? 0;
  const totalFailed = statusCounts.failed ?? 0;

  const hasAnyLabel = runs.some((r) => {
    const s = r.summary as Record<string, unknown> | null;
    return s?.runLabel && s.runLabel !== "";
  });

  return (
    <AppShell eyebrow="Ejecucion" title="Runs" description="Ejecuta pruebas contra el agente y revisa los resultados.">
      <div className="grid gap-6">
        {/* Stats */}
        <section className="grid gap-4 md:grid-cols-4">
          <StatCard label="Total runs" value={String(runsTotal)} />
          <StatCard label="Corriendo" value={String(totalRunning)} tone="accent" />
          <StatCard label="Completados" value={String(totalCompleted)} tone="success" />
          <StatCard label="Con fallos" value={String(totalFailed)} tone="danger" />
        </section>

        {/* Execution form */}
        <section className="rounded-[24px] border border-border bg-panel shadow-[0_16px_36px_var(--shadow-color)]">
          <button
            onClick={() => setFormCollapsed((v) => !v)}
            className="w-full flex items-center justify-between px-6 py-5 text-left"
          >
            <div>
              <h2 className="text-xl font-semibold tracking-tight">Ejecutar prueba</h2>
              {formCollapsed && (
                <p className="text-sm text-muted mt-0.5">Selecciona un agente y elige una suite o casos individuales.</p>
              )}
            </div>
            {formCollapsed ? (
              <ChevronDown className="h-5 w-5 text-muted" />
            ) : (
              <ChevronUp className="h-5 w-5 text-muted" />
            )}
          </button>

          {!formCollapsed && (
            <div className="px-6 pb-6">
              <p className="text-sm text-muted mb-5 -mt-1">Selecciona un agente y elige una suite o casos individuales.</p>

              <div className="grid gap-4 md:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">Agente</span>
                  <div className="relative mt-1">
                    <select
                      value={selectedAgentId}
                      onChange={(e) => { setSelectedAgentId(e.target.value); setSelectedSuiteId(""); setSelectedCaseIds([]); }}
                      className="w-full appearance-none rounded-2xl border border-border bg-panel-strong py-3 pl-4 pr-10 text-sm font-medium outline-none focus:border-accent/50"
                    >
                      {agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                  </div>
                </label>
                <label className="block">
                  <span className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">Run Label</span>
                  <input
                    value={runLabel}
                    onChange={(e) => setRunLabel(e.target.value)}
                    placeholder="Smoke test v2"
                    className="mt-1 w-full rounded-2xl border border-border bg-panel-strong px-4 py-3 text-sm outline-none focus:border-accent/50"
                  />
                </label>
              </div>

              <div className="mt-4 flex gap-3">
                <button
                  onClick={() => setMode("suite")}
                  className={`rounded-full px-4 py-2 text-sm font-medium transition ${mode === "suite" ? "bg-accent text-white" : "border border-border bg-panel-strong text-muted hover:text-foreground"}`}
                >
                  Por suite
                </button>
                <button
                  onClick={() => setMode("cases")}
                  className={`rounded-full px-4 py-2 text-sm font-medium transition ${mode === "cases" ? "bg-accent text-white" : "border border-border bg-panel-strong text-muted hover:text-foreground"}`}
                >
                  Casos individuales
                </button>
              </div>

              {mode === "suite" ? (
                <div className="mt-4">
                  {suites.length === 0 ? (
                    <p className="text-sm text-muted">No hay suites para este agente. <Link href="/suites" className="text-accent hover:underline">Crear una</Link></p>
                  ) : (
                    <div className="space-y-2">
                      {suites.map((s) => (
                        <label key={s.id} className={`flex items-center gap-3 rounded-xl border px-4 py-3 cursor-pointer transition ${selectedSuiteId === s.id ? "border-accent/30 bg-accent-soft" : "border-border bg-panel-strong hover:border-accent/20"}`}>
                          <input type="radio" name="suite" checked={selectedSuiteId === s.id} onChange={() => setSelectedSuiteId(s.id)} className="accent-accent" />
                          <div>
                            <span className="text-sm font-medium">{s.name}</span>
                            <span className="ml-2 text-xs text-muted">{s._count.suiteCases} casos</span>
                          </div>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="mt-4">
                  {cases.length === 0 ? (
                    <p className="text-sm text-muted">No hay casos para este agente. <Link href="/test-cases" className="text-accent hover:underline">Crear uno</Link></p>
                  ) : (
                    <div className="space-y-2 max-h-60 overflow-y-auto">
                      {cases.map((tc) => (
                        <label key={tc.id} className={`flex items-center gap-3 rounded-xl border px-4 py-3 cursor-pointer transition ${selectedCaseIds.includes(tc.id) ? "border-accent/30 bg-accent-soft" : "border-border bg-panel-strong hover:border-accent/20"}`}>
                          <input type="checkbox" checked={selectedCaseIds.includes(tc.id)} onChange={() => toggleCase(tc.id)} className="h-4 w-4 accent-accent" />
                          <div className="min-w-0">
                            <span className="text-sm font-medium">{tc.name}</span>
                            {tc.description && <span className="ml-2 text-xs text-muted truncate">{tc.description}</span>}
                          </div>
                        </label>
                      ))}
                    </div>
                  )}
                  {cases.length > 0 && (
                    <label className="mt-3 flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedCaseIds.length === cases.length}
                        onChange={() => setSelectedCaseIds(selectedCaseIds.length === cases.length ? [] : cases.map((c) => c.id))}
                        className="h-4 w-4 accent-accent"
                      />
                      <span className="text-xs font-medium text-muted">{selectedCaseIds.length === cases.length ? "Deseleccionar todos" : "Seleccionar todos"}</span>
                    </label>
                  )}
                </div>
              )}

              <div className="mt-5">
                <button
                  onClick={handleExecuteClick}
                  disabled={executing}
                  className="inline-flex items-center gap-2 rounded-full bg-accent px-5 py-3 text-sm font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {executing ? <><Loader2 className="h-4 w-4 animate-spin" /> Ejecutando...</> : <><Play className="h-4 w-4" /> Ejecutar</>}
                </button>
              </div>

              {execError && <p className="mt-4 rounded-[16px] border border-danger/30 bg-[color:var(--danger-soft,rgba(239,68,68,0.12))] px-4 py-3 text-sm">{execError}</p>}

              {/* Confirmation panel */}
              {confirmPending && (
                <div className="mt-4 rounded-[20px] border border-warning/30 bg-[color:var(--warning-soft,rgba(245,158,11,0.10))] px-5 py-4">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="h-4 w-4 text-warning shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-foreground">Confirmar ejecución</p>
                      <div className="mt-2 grid gap-1 text-xs text-muted">
                        <div><span className="font-medium text-foreground">Agente:</span> {confirmPending.agentName}</div>
                        <div><span className="font-medium text-foreground">Modo:</span> {confirmPending.modeName}</div>
                        <div><span className="font-medium text-foreground">Casos:</span> {confirmPending.caseCount}</div>
                        {confirmPending.label && <div><span className="font-medium text-foreground">Label:</span> {confirmPending.label}</div>}
                      </div>
                      <div className="mt-3 flex gap-2">
                        <button
                          onClick={doExecute}
                          className="inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2 text-xs font-semibold text-white transition hover:brightness-110"
                        >
                          <Play className="h-3.5 w-3.5" /> Confirmar
                        </button>
                        <button
                          onClick={() => setConfirmPending(null)}
                          className="rounded-full border border-border bg-panel px-4 py-2 text-xs font-medium text-muted transition hover:text-foreground"
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Run history */}
        <section className="rounded-[24px] border border-border bg-panel p-6 shadow-[0_16px_36px_var(--shadow-color)]">
          <div className="mb-5 flex items-center justify-between flex-wrap gap-3">
            <h2 className="text-xl font-semibold tracking-tight">Historial de ejecuciones</h2>
            <div className="flex items-center gap-2">
              <Filter className="h-3.5 w-3.5 text-muted" />
              <div className="flex gap-1">
                {STATUS_FILTER_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => { setStatusFilter(opt.value); setRunsPage(1); }}
                    className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${statusFilter === opt.value ? "bg-accent text-white" : "border border-border text-muted hover:text-foreground"}`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {loadingRuns ? (
            <div className="flex items-center gap-2 text-sm text-muted py-4">
              <Loader2 className="h-4 w-4 animate-spin" /> Cargando...
            </div>
          ) : runs.length === 0 ? (
            <p className="text-sm text-muted">No hay ejecuciones registradas.</p>
          ) : (
            <>
              <div className="overflow-hidden rounded-[20px] border border-border bg-panel-strong">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-border bg-panel">
                      <th className="px-4 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-muted">Estado</th>
                      {hasAnyLabel && <th className="px-4 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-muted">Label</th>}
                      <th className="px-4 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-muted">Agente</th>
                      <th className="px-4 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-muted">Suite</th>
                      <th className="px-4 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-muted">Resultado</th>
                      <th className="px-4 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-muted">Fecha</th>
                      <th className="px-4 py-3"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {runs.map((run, idx) => {
                      const cfg = statusConfig[run.status] || statusConfig.pending;
                      const StatusIcon = cfg.icon;
                      const summary = run.summary as Record<string, unknown> | null;
                      const passed = Number(summary?.passed ?? 0);
                      const failed = Number(summary?.failed ?? 0);
                      const total = Number(summary?.total ?? run._count.testResults);
                      const isFirst = idx === 0 && runsPage === 1;
                      return (
                        <tr
                          key={run.id}
                          onClick={() => router.push(`/runs/${run.id}`)}
                          className={`border-b border-border last:border-b-0 cursor-pointer transition hover:bg-accent/5 ${isFirst ? "bg-accent/3" : ""}`}
                        >
                          <td className="px-4 py-4">
                            <span className={`inline-flex items-center gap-1.5 text-sm font-medium ${cfg.color}`}>
                              <StatusIcon className={`h-4 w-4 ${run.status === "running" ? "animate-spin" : ""}`} />
                              {cfg.label}
                            </span>
                          </td>
                          {hasAnyLabel && (
                            <td className="px-4 py-4 text-sm text-muted">
                              {String(summary?.runLabel || "—")}
                            </td>
                          )}
                          <td className="px-4 py-4 text-sm">{run.agent.name}</td>
                          <td className="px-4 py-4 text-sm">{run.suite?.name || <span className="text-muted">—</span>}</td>
                          <td className="px-4 py-4 text-sm">
                            {run.status === "completed" ? (
                              <div>
                                <div className="flex items-center gap-1 mb-1">
                                  <span className="text-success font-semibold">{passed}</span>
                                  {failed > 0 && <><span className="text-muted">/</span><span className="text-danger font-semibold">{failed}</span></>}
                                  <span className="text-muted text-xs">de {total}</span>
                                </div>
                                {total > 0 && (
                                  <div className="h-1.5 w-24 rounded-full bg-panel overflow-hidden">
                                    <div
                                      className="h-full rounded-full bg-success transition-all"
                                      style={{ width: `${(passed / total) * 100}%` }}
                                    />
                                  </div>
                                )}
                              </div>
                            ) : <span className="text-muted">—</span>}
                          </td>
                          <td className="px-4 py-4 text-xs text-muted">{new Date(run.createdAt).toLocaleString("es")}</td>
                          <td className="px-4 py-4" onClick={(e) => e.stopPropagation()}>
                            <Link href={`/runs/${run.id}`} className="text-sm text-accent hover:underline inline-flex items-center gap-1">
                              Ver <ExternalLink className="h-3 w-3" />
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {runsTotalPages > 1 && (
                <div className="mt-4 flex items-center justify-center gap-2">
                  <button
                    onClick={() => setRunsPage((p) => Math.max(1, p - 1))}
                    disabled={runsPage <= 1}
                    className="rounded-full border border-border px-3 py-1.5 text-xs font-medium disabled:opacity-40 hover:border-accent/30 transition"
                  >
                    Anterior
                  </button>
                  <span className="text-xs text-muted">Página {runsPage} de {runsTotalPages}</span>
                  <button
                    onClick={() => setRunsPage((p) => p + 1)}
                    disabled={runsPage >= runsTotalPages}
                    className="rounded-full border border-border px-3 py-1.5 text-xs font-medium disabled:opacity-40 hover:border-accent/30 transition"
                  >
                    Siguiente
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </AppShell>
  );
}
