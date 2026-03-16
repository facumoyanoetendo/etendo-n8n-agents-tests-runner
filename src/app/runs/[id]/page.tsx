"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  CheckCircle2, XCircle, ArrowLeft, ChevronDown, Download, Loader2,
  StopCircle, Trash2, ChevronLeft, ChevronRight, ChevronsDownUp, ChevronsUpDown,
  Clock, AlertTriangle,
} from "lucide-react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import { AppShell } from "@/components/app-shell";
import { StatCard } from "@/components/ui";

type Check = { name?: string; severity?: string; passed?: boolean; reason?: string };
type DeterministicCheck = { name: string; passed: boolean; severity: string; reason?: string };
type Checks = {
  deterministic?: { passed?: boolean; hardFailures?: string[]; warnings?: string[]; checks?: DeterministicCheck[] };
  llm?: { passed?: boolean; score?: number; reason?: string; checks?: Check[] };
  failures?: string[];
};
type TestResult = {
  id: string;
  passed: boolean;
  score: number | null;
  inputSent: Record<string, unknown> | null;
  agentOutput: Record<string, unknown> | null;
  checks: Checks | null;
  warnings: string[] | null;
  testCase: { id: string; name: string; slug: string; description: string | null };
};
type RunDetail = {
  id: string;
  mode: string;
  status: string;
  startedAt: string | null;
  finishedAt: string | null;
  summary: Record<string, unknown> | null;
  createdAt: string;
  agent: { id: string; name: string; slug: string };
  suite: { id: string; name: string; slug: string } | null;
  testResults: TestResult[];
};
type AdjacentRun = { id: string; createdAt: string };

function MetaChip({ label, value }: { label: string; value: string }) {
  return (
    <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-panel-strong px-3 py-1.5 text-xs">
      <span className="text-muted">{label}:</span>
      <span className="font-semibold">{value}</span>
    </div>
  );
}

function CheckSummaryBar({ checks }: { checks: Checks | null }) {
  if (!checks) return null;
  const allChecks: { passed: boolean; severity: string }[] = [];
  checks.deterministic?.checks?.forEach((c) => allChecks.push({ passed: c.passed, severity: c.severity }));
  checks.llm?.checks?.forEach((c) => allChecks.push({ passed: c.passed ?? false, severity: c.severity ?? "soft" }));
  if (allChecks.length === 0) return null;
  const passed = allChecks.filter((c) => c.passed).length;
  return (
    <span className="text-xs text-muted font-mono ml-2">
      {passed}/{allChecks.length} checks
    </span>
  );
}

function CheckRow({ icon, severity, name, reason }: {
  icon: React.ReactNode;
  severity?: string;
  name: React.ReactNode;
  reason?: string;
}) {
  return (
    <div className="flex items-start gap-2">
      <div className="shrink-0 mt-0.5">{icon}</div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          {severity && (
            <span className={`rounded-full px-2 py-0.5 text-xs font-semibold shrink-0 ${severity === "hard" ? "bg-[color:var(--danger-soft,rgba(239,68,68,0.12))] text-danger" : "bg-[color:var(--warning-soft,rgba(245,158,11,0.12))] text-warning"}`}>
              {severity}
            </span>
          )}
          <span className="text-sm font-medium">{name}</span>
        </div>
        {reason && (
          <p className="mt-0.5 text-xs text-muted leading-relaxed">{reason}</p>
        )}
      </div>
    </div>
  );
}

function MarkdownContent({ content }: { content: string }) {
  return (
    <div className="prose prose-sm max-w-none text-xs leading-5 [&>*:first-child]:mt-0 [&>*:last-child]:mb-0 [&_strong]:font-semibold [&_ol]:list-decimal [&_ol]:pl-4 [&_ul]:list-disc [&_ul]:pl-4 [&_li]:my-0.5 [&_p]:my-1 [&_h1]:text-sm [&_h2]:text-sm [&_h3]:text-xs [&_code]:rounded [&_code]:bg-panel [&_code]:px-1 [&_code]:py-0.5">
      <ReactMarkdown>{content}</ReactMarkdown>
    </div>
  );
}

export default function RunDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [run, setRun] = useState<RunDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState<"all" | "passed" | "failed">("all");
  const [actionLoading, setActionLoading] = useState(false);
  const [adjacentRuns, setAdjacentRuns] = useState<{ prev: AdjacentRun | null; next: AdjacentRun | null }>({ prev: null, next: null });
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchRun = useCallback(async () => {
    const res = await fetch(`/api/runs/${id}`);
    if (res.ok) {
      const data = await res.json();
      setRun(data);
      if (data.status !== "running" && data.status !== "pending") {
        if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null; }
      }
    }
    setLoading(false);
  }, [id]);

  // Fetch adjacent runs for prev/next navigation
  const fetchAdjacent = useCallback(async (agentId: string, currentCreatedAt: string) => {
    const res = await fetch(`/api/runs?agentId=${agentId}&limit=100`);
    if (!res.ok) return;
    const data = await res.json();
    const list: (AdjacentRun & { status: string })[] = data.runs;
    const idx = list.findIndex((r) => r.id === id);
    if (idx === -1) return;
    setAdjacentRuns({
      next: idx > 0 ? list[idx - 1] : null,        // newer (lower index = more recent)
      prev: idx < list.length - 1 ? list[idx + 1] : null, // older
    });
    void currentCreatedAt;
  }, [id]);

  useEffect(() => {
    fetchRun();
    pollRef.current = setInterval(fetchRun, 5000);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [fetchRun]);

  useEffect(() => {
    if (run) fetchAdjacent(run.agent.id, run.createdAt);
  }, [run?.agent.id, run?.createdAt, fetchAdjacent]);

  if (loading) return <AppShell title="Cargando..."><p className="text-sm text-muted">Cargando run...</p></AppShell>;
  if (!run) return <AppShell title="Run no encontrado"><p className="text-sm text-muted">No se encontro el run.</p></AppShell>;

  const summary = run.summary as Record<string, unknown> | null;
  const passed = run.testResults.filter((r) => r.passed).length;
  const failed = run.testResults.length - passed;
  const total = run.testResults.length;
  const avgScore = run.testResults.filter((r) => r.score != null).reduce((s, r) => s + (r.score ?? 0), 0) / (run.testResults.filter((r) => r.score != null).length || 1);
  const duration = run.startedAt && run.finishedAt ? Math.round((new Date(run.finishedAt).getTime() - new Date(run.startedAt).getTime()) / 1000) : null;

  const filtered = run.testResults.filter((r) => {
    if (filter === "passed") return r.passed;
    if (filter === "failed") return !r.passed;
    return true;
  });

  const isRunning = run.status === "running" || run.status === "pending";

  function toggleExpanded(resultId: string) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(resultId)) next.delete(resultId);
      else next.add(resultId);
      return next;
    });
  }

  function expandAll() {
    setExpandedIds(new Set(filtered.map((r) => r.id)));
  }

  function collapseAll() {
    setExpandedIds(new Set());
  }

  async function stopRun() {
    if (!confirm("¿Marcar esta ejecución como fallida?")) return;
    setActionLoading(true);
    await fetch(`/api/runs/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: "failed" }) });
    await fetchRun();
    setActionLoading(false);
  }

  async function deleteRun() {
    setActionLoading(true);
    await fetch(`/api/runs/${id}`, { method: "DELETE" });
    router.push("/runs");
  }

  function downloadReport() {
    const html = summary?.reportHtmlFull as string | undefined;
    if (!html) return;
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `test-report-${run!.id}.html`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const passPercent = total > 0 ? (passed / total) * 100 : 0;
  const allExpanded = filtered.length > 0 && filtered.every((r) => expandedIds.has(r.id));

  return (
    <AppShell eyebrow="Resultado" title={String(summary?.runLabel || `Run ${run.id.slice(0, 8)}`)}>
      <div className="grid gap-6">

        {/* Navigation bar */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-2">
            <Link href="/runs" className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-medium text-muted hover:text-foreground hover:border-accent/30 transition">
              <ArrowLeft className="h-3.5 w-3.5" /> Volver
            </Link>
            {adjacentRuns.prev && (
              <button onClick={() => router.push(`/runs/${adjacentRuns.prev!.id}`)} className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1.5 text-xs font-medium text-muted hover:text-foreground hover:border-accent/30 transition">
                <ChevronLeft className="h-3.5 w-3.5" /> Anterior
              </button>
            )}
            {adjacentRuns.next && (
              <button onClick={() => router.push(`/runs/${adjacentRuns.next!.id}`)} className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1.5 text-xs font-medium text-muted hover:text-foreground hover:border-accent/30 transition">
                Siguiente <ChevronRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {typeof summary?.reportHtmlFull === "string" && (
              <button onClick={downloadReport} className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-medium text-muted hover:text-accent hover:border-accent/30 transition">
                <Download className="h-3.5 w-3.5" /> Descargar reporte
              </button>
            )}
            {isRunning && (
              <button onClick={stopRun} disabled={actionLoading} className="inline-flex items-center gap-1.5 rounded-full border border-warning/40 px-3 py-1.5 text-xs font-medium text-warning hover:bg-warning/10 disabled:opacity-50 transition">
                {actionLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <StopCircle className="h-3.5 w-3.5" />} Marcar como fallida
              </button>
            )}
            {/* Delete with inline confirm */}
            {!showDeleteConfirm ? (
              <button onClick={() => setShowDeleteConfirm(true)} disabled={actionLoading} className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-medium text-muted hover:text-danger hover:border-danger/30 disabled:opacity-50 transition">
                <Trash2 className="h-3.5 w-3.5" /> Eliminar
              </button>
            ) : (
              <div className="inline-flex items-center gap-1 rounded-full border border-danger/40 bg-[color:var(--danger-soft,rgba(239,68,68,0.08))] px-3 py-1.5">
                <span className="text-xs text-danger font-medium mr-1">¿Confirmar?</span>
                <button onClick={deleteRun} disabled={actionLoading} className="text-xs font-semibold text-danger hover:underline disabled:opacity-50">
                  {actionLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : "Sí, eliminar"}
                </button>
                <span className="text-muted mx-1">·</span>
                <button onClick={() => setShowDeleteConfirm(false)} className="text-xs text-muted hover:text-foreground">Cancelar</button>
              </div>
            )}
          </div>
        </div>

        {/* Meta chips */}
        <div className="flex flex-wrap gap-2 items-center">
          <MetaChip label="Agente" value={run.agent.name} />
          {run.suite && <MetaChip label="Suite" value={run.suite.name} />}
          {duration != null && <MetaChip label="Duración" value={`${duration}s`} />}
          <MetaChip label="Fecha" value={new Date(run.createdAt).toLocaleString("es")} />
          {isRunning && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1.5 text-xs font-semibold text-accent">
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Ejecutando...
            </span>
          )}
          {run.status === "failed" && typeof summary?.error === "string" && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[color:var(--danger-soft,rgba(239,68,68,0.12))] px-3 py-1.5 text-xs font-semibold text-danger">
              <AlertTriangle className="h-3.5 w-3.5" /> {summary.error.slice(0, 80)}
            </span>
          )}
        </div>

        {isRunning && (
          <section className="rounded-[24px] border border-accent/20 bg-accent-soft p-8 text-center">
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-accent" />
            <p className="mt-4 text-sm font-medium">El agente esta procesando los casos de prueba en n8n...</p>
            <p className="mt-1 text-xs text-muted">Esta pagina se actualiza automaticamente cada 5 segundos.</p>
          </section>
        )}

        {/* Stats + progress bar */}
        <div className="grid gap-4">
          <section className="grid gap-4 md:grid-cols-4">
            <StatCard label="Total" value={String(total)} />
            <StatCard label="Passed" value={String(passed)} tone="success" />
            <StatCard label="Failed" value={String(failed)} tone={failed > 0 ? "danger" : "default"} />
            <StatCard label="Score promedio" value={avgScore > 0 ? avgScore.toFixed(2) : "—"} tone="accent" />
          </section>

          {/* Progress bar */}
          {total > 0 && (
            <div className="rounded-[16px] border border-border bg-panel p-4 flex items-center gap-4">
              <div className="flex-1">
                <div className="h-3 w-full rounded-full bg-panel-strong overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${passPercent}%`,
                      background: passPercent === 100 ? "var(--success)" : passPercent >= 70 ? "var(--accent)" : "var(--danger)",
                    }}
                  />
                </div>
              </div>
              <span className="text-sm font-semibold tabular-nums shrink-0" style={{ color: passPercent === 100 ? "var(--success)" : passPercent >= 70 ? "var(--accent)" : "var(--danger)" }}>
                {Math.round(passPercent)}%
              </span>
              <span className="text-xs text-muted shrink-0">{passed}/{total} passed</span>
            </div>
          )}
        </div>

        {/* Results */}
        <section className="rounded-[24px] border border-border bg-panel p-6 shadow-[0_16px_36px_var(--shadow-color)]">
          <div className="mb-5 flex items-center justify-between flex-wrap gap-3">
            <h2 className="text-xl font-semibold tracking-tight">Resultados por caso</h2>
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex gap-2">
                {(["all", "passed", "failed"] as const).map((f) => (
                  <button key={f} onClick={() => setFilter(f)}
                    className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${filter === f ? "bg-accent text-white" : "border border-border text-muted hover:text-foreground"}`}>
                    {f === "all" ? `Todos (${total})` : f === "passed" ? `Passed (${passed})` : `Failed (${failed})`}
                  </button>
                ))}
              </div>
              <div className="h-4 w-px bg-border" />
              <button
                onClick={allExpanded ? collapseAll : expandAll}
                className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-medium text-muted hover:text-foreground transition"
              >
                {allExpanded ? <><ChevronsDownUp className="h-3.5 w-3.5" /> Colapsar todos</> : <><ChevronsUpDown className="h-3.5 w-3.5" /> Expandir todos</>}
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {filtered.map((result) => {
              const isExpanded = expandedIds.has(result.id);
              const agentText = String((result.agentOutput as Record<string, unknown> | null)?.clean || (result.agentOutput as Record<string, unknown> | null)?.raw || "");
              const inputText = String((result.inputSent as Record<string, unknown> | null)?.context || (result.inputSent ? JSON.stringify(result.inputSent, null, 2) : ""));
              // Detect score scale anomaly (score > 10 likely different scale)
              const scoreAnomalous = result.score != null && result.score > 10;

              return (
                <div key={result.id} className={`rounded-[20px] border overflow-hidden ${result.passed ? "border-success/20 bg-[color:var(--success-soft,rgba(34,197,94,0.06))]" : "border-danger/20 bg-[color:var(--danger-soft,rgba(239,68,68,0.06))]"}`}>
                  {/* Collapsed row */}
                  <div
                    className="flex items-center justify-between px-5 py-4 cursor-pointer"
                    onClick={() => toggleExpanded(result.id)}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {result.passed
                        ? <CheckCircle2 className="h-5 w-5 text-success shrink-0" />
                        : <XCircle className="h-5 w-5 text-danger shrink-0" />
                      }
                      <div className="min-w-0">
                        <div className="text-sm font-semibold">{result.testCase.name}</div>
                        {result.testCase.description && (
                          <div className="text-xs text-muted mt-0.5 truncate max-w-[480px]">{result.testCase.description}</div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 ml-4">
                      {result.score != null && (
                        <span className={`text-xs font-mono ${scoreAnomalous ? "text-warning" : "text-muted"}`}>
                          score: {result.score.toFixed(2)}
                          {scoreAnomalous && <AlertTriangle className="inline h-3 w-3 ml-1" />}
                        </span>
                      )}
                      <CheckSummaryBar checks={result.checks} />
                      <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${result.passed ? "bg-[color:var(--success-soft,rgba(34,197,94,0.15))] text-success" : "bg-[color:var(--danger-soft,rgba(239,68,68,0.15))] text-danger"}`}>
                        {result.passed ? "PASS" : "FAIL"}
                      </span>
                      <ChevronDown className={`h-4 w-4 text-muted transition-transform ${isExpanded ? "rotate-180" : ""}`} />
                    </div>
                  </div>

                  {/* Expanded detail */}
                  {isExpanded && (
                    <div className="border-t border-border/50 px-5 py-5 space-y-5">
                      {/* Hard Failures */}
                      {result.checks?.failures && result.checks.failures.length > 0 && (
                        <div>
                          <h4 className="text-xs font-semibold uppercase tracking-[0.15em] text-danger mb-2">Hard Failures</h4>
                          <ul className="space-y-1">
                            {result.checks.failures.map((f, i) => (
                              <li key={i} className="rounded-xl border border-danger/20 bg-panel px-3 py-2 text-sm">{f}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Warnings */}
                      {Array.isArray(result.warnings) && result.warnings.length > 0 && (
                        <div>
                          <h4 className="text-xs font-semibold uppercase tracking-[0.15em] text-warning mb-2">Warnings</h4>
                          <ul className="space-y-1">
                            {result.warnings.map((w, i) => (
                              <li key={i} className="rounded-xl border border-warning/20 bg-panel px-3 py-2 text-sm">{String(w)}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Deterministic checks */}
                      {result.checks?.deterministic && (
                        <div>
                          <h4 className="text-xs font-semibold uppercase tracking-[0.15em] text-muted mb-3">Checks deterministicos</h4>
                          {result.checks.deterministic.checks && result.checks.deterministic.checks.length > 0 ? (
                            <div className="space-y-2.5">
                              {result.checks.deterministic.checks.map((ch, i) => (
                                <CheckRow
                                  key={i}
                                  icon={ch.passed
                                    ? <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                                    : <XCircle className="h-3.5 w-3.5 text-danger" />
                                  }
                                  severity={ch.severity}
                                  name={ch.name}
                                  reason={ch.reason}
                                />
                              ))}
                            </div>
                          ) : (
                            <>
                              <div className="flex items-center gap-2">
                                {result.checks.deterministic.passed
                                  ? <CheckCircle2 className="h-4 w-4 text-success" />
                                  : <XCircle className="h-4 w-4 text-danger" />
                                }
                                <span className="text-sm">{result.checks.deterministic.passed ? "Todos pasaron" : "Fallos detectados"}</span>
                              </div>
                              {result.checks.deterministic.hardFailures && result.checks.deterministic.hardFailures.length > 0 && (
                                <ul className="mt-2 space-y-1 ml-6">
                                  {result.checks.deterministic.hardFailures.map((f, i) => (
                                    <li key={i} className="text-sm text-danger">{f}</li>
                                  ))}
                                </ul>
                              )}
                            </>
                          )}
                        </div>
                      )}

                      {/* LLM evaluation */}
                      {result.checks?.llm && (
                        <div>
                          <div className="flex items-center gap-2 mb-2">
                            <h4 className="text-xs font-semibold uppercase tracking-[0.15em] text-muted">Evaluacion LLM</h4>
                            <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${result.checks.llm.passed ? "bg-[color:var(--success-soft,rgba(34,197,94,0.12))] text-success" : "bg-[color:var(--danger-soft,rgba(239,68,68,0.12))] text-danger"}`}>
                              {result.checks.llm.passed
                                ? <CheckCircle2 className="h-3 w-3" />
                                : <XCircle className="h-3 w-3" />
                              }
                              {result.checks.llm.passed ? "Aprobado" : "Rechazado"}
                              {result.checks.llm.score != null && <span className="font-mono opacity-70 ml-0.5">({result.checks.llm.score})</span>}
                            </span>
                          </div>
                          {result.checks.llm.reason && (
                            <p className="text-xs text-muted leading-relaxed mb-3 pl-0.5">{result.checks.llm.reason}</p>
                          )}
                          {result.checks.llm.checks && result.checks.llm.checks.length > 0 && (
                            <div className="space-y-2.5">
                              {result.checks.llm.checks.map((ch, i) => (
                                <CheckRow
                                  key={i}
                                  icon={ch.passed
                                    ? <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                                    : <XCircle className="h-3.5 w-3.5 text-danger" />
                                  }
                                  severity={ch.severity}
                                  name={ch.name}
                                  reason={ch.reason}
                                />
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Agent response - markdown rendered */}
                      {agentText && (
                        <div>
                          <h4 className="text-xs font-semibold uppercase tracking-[0.15em] text-muted mb-2">Respuesta del agente</h4>
                          <div className="max-h-80 overflow-auto rounded-xl border border-border bg-panel-strong p-4">
                            <MarkdownContent content={agentText} />
                          </div>
                        </div>
                      )}

                      {/* Input context - markdown rendered */}
                      {inputText && (
                        <div>
                          <h4 className="text-xs font-semibold uppercase tracking-[0.15em] text-muted mb-2">Input enviado</h4>
                          <div className="max-h-48 overflow-auto rounded-xl border border-border bg-panel-strong p-4">
                            <MarkdownContent content={inputText} />
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
