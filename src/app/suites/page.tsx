"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus, Pencil, Trash2, X, ChevronDown, ChevronUp, Loader2, AlertTriangle, PlayCircle } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { StatCard, SkeletonTable } from "@/components/ui";
import Link from "next/link";

type Agent = { id: string; name: string; slug: string };
type TestCase = { id: string; name: string; slug: string; description: string | null };
type SuiteCase = { id: string; testCaseId: string; order: number; testCase: TestCase };
type Suite = {
  id: string;
  agentId: string;
  name: string;
  slug: string;
  description: string | null;
  enabled: boolean;
  agent: Agent;
  _count: { suiteCases: number; testRuns: number };
};
type SuiteDetail = Suite & { suiteCases: SuiteCase[] };

export default function SuitesPage() {
  return <Suspense><SuitesPageInner /></Suspense>;
}

function SuitesPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [agents, setAgents] = useState<Agent[]>([]);
  const [selectedAgentId, setSelectedAgentId] = useState(searchParams.get("agentId") || "");
  const [suites, setSuites] = useState<Suite[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [expandedSuite, setExpandedSuite] = useState<SuiteDetail | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [availableCases, setAvailableCases] = useState<TestCase[]>([]);
  const [selectedCaseIds, setSelectedCaseIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchAgents = useCallback(async () => {
    const res = await fetch("/api/agents");
    const data = await res.json();
    setAgents(data);
    if (data.length > 0 && !selectedAgentId) {
      const fromUrl = searchParams.get("agentId");
      const initial = fromUrl && data.some((a: Agent) => a.id === fromUrl) ? fromUrl : data[0].id;
      setSelectedAgentId(initial);
    }
  }, [selectedAgentId, searchParams]);

  const fetchSuites = useCallback(async () => {
    if (!selectedAgentId) return;
    setLoading(true);
    const res = await fetch(`/api/suites?agentId=${selectedAgentId}`);
    const data = await res.json();
    setSuites(data);
    setLoading(false);
  }, [selectedAgentId]);

  useEffect(() => { fetchAgents(); }, [fetchAgents]);
  useEffect(() => {
    fetchSuites();
    if (selectedAgentId) {
      const params = new URLSearchParams(searchParams.toString());
      params.set("agentId", selectedAgentId);
      router.replace(`?${params.toString()}`, { scroll: false });
    }
  }, [fetchSuites]); // eslint-disable-line react-hooks/exhaustive-deps

  async function loadSuiteDetail(id: string) {
    if (expandedId === id) { setExpandedId(null); setExpandedSuite(null); return; }
    const res = await fetch(`/api/suites/${id}`);
    const data = await res.json();
    setExpandedSuite(data);
    setExpandedId(id);
  }

  async function loadAvailableCases() {
    const res = await fetch(`/api/test-cases?agentId=${selectedAgentId}`);
    setAvailableCases(await res.json());
  }

  function autoSlug(n: string) { return n.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""); }

  function openCreate() {
    setEditingId(null);
    setName(""); setSlug(""); setDescription("");
    setSelectedCaseIds([]);
    setShowForm(true);
    setError(null);
    loadAvailableCases();
  }

  async function openEdit(suite: Suite) {
    setEditingId(suite.id);
    setName(suite.name);
    setSlug(suite.slug);
    setDescription(suite.description || "");
    setError(null);
    await loadAvailableCases();
    const res = await fetch(`/api/suites/${suite.id}`);
    const detail: SuiteDetail = await res.json();
    setSelectedCaseIds(detail.suiteCases.sort((a, b) => a.order - b.order).map((sc) => sc.testCaseId));
    setShowForm(true);
  }

  function toggleCase(id: string) {
    setSelectedCaseIds((prev) => prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]);
  }

  function moveCaseUp(idx: number) {
    if (idx === 0) return;
    const ids = [...selectedCaseIds];
    [ids[idx - 1], ids[idx]] = [ids[idx], ids[idx - 1]];
    setSelectedCaseIds(ids);
  }

  function moveCaseDown(idx: number) {
    if (idx === selectedCaseIds.length - 1) return;
    const ids = [...selectedCaseIds];
    [ids[idx], ids[idx + 1]] = [ids[idx + 1], ids[idx]];
    setSelectedCaseIds(ids);
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    const url = editingId ? `/api/suites/${editingId}` : "/api/suites";
    const method = editingId ? "PUT" : "POST";
    const payload = editingId
      ? { name, slug, description: description || null }
      : { agentId: selectedAgentId, name, slug, description: description || null };
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const data = await res.json();
    if (!res.ok) { setSaving(false); setError(data.error || "Error al guardar."); return; }
    const suiteId = editingId || data.id;
    if (selectedCaseIds.length > 0) {
      await fetch(`/api/suites/${suiteId}/cases`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cases: selectedCaseIds.map((id, order) => ({ testCaseId: id, order })) }),
      });
    }
    setSaving(false);
    setShowForm(false);
    fetchSuites();
  }

  async function handleDelete(id: string) {
    await fetch(`/api/suites/${id}`, { method: "DELETE" });
    setDeleteConfirmId(null);
    fetchSuites();
  }

  return (
    <AppShell eyebrow="Catalogo" title="Suites" description="Agrupa casos en secuencias ejecutables para smoke, regresion o validacion.">
      <div className="grid gap-6">
        <section className="grid gap-4 md:grid-cols-3">
          <StatCard label="Suites" value={String(suites.length)} />
          <StatCard label="Casos asociados" value={String(suites.reduce((s, su) => s + su._count.suiteCases, 0))} tone="accent" />
          <StatCard label="Ejecuciones" value={String(suites.reduce((s, su) => s + su._count.testRuns, 0))} tone="success" />
        </section>

        <section className="rounded-[24px] border border-border bg-panel p-6 shadow-[0_16px_36px_var(--shadow-color)]">
          <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <label className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">Agente</label>
              <div className="relative">
                <select value={selectedAgentId} onChange={(e) => setSelectedAgentId(e.target.value)}
                  className="appearance-none rounded-2xl border border-border bg-panel-strong py-2.5 pl-4 pr-10 text-sm font-medium outline-none focus:border-accent/50">
                  {agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              </div>
            </div>
            <button onClick={openCreate} disabled={!selectedAgentId}
              className="inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-60">
              <Plus className="h-4 w-4" /> Nueva suite
            </button>
          </div>

          {loading ? (
            <SkeletonTable rows={3} cols={3} />
          ) : suites.length === 0 ? (
            <div className="rounded-[20px] border border-dashed border-border bg-panel-strong px-6 py-10">
              <p className="text-lg font-semibold">No hay suites para este agente</p>
              <p className="mt-3 max-w-2xl text-sm leading-7 text-muted">Crea casos primero, luego agrupa en suites.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {suites.map((suite) => (
                <div key={suite.id} className="rounded-[20px] border border-border bg-panel-strong overflow-hidden">
                  <div className="flex items-center justify-between px-5 py-4 cursor-pointer" onClick={() => loadSuiteDetail(suite.id)}>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold">{suite.name}</span>
                        <span className="font-mono text-xs text-muted">{suite.slug}</span>
                        <span className="rounded-full bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent">{suite._count.suiteCases} casos</span>
                        {suite._count.testRuns > 0 && (
                          <span className="rounded-full border border-border px-2 py-0.5 text-xs text-muted">{suite._count.testRuns} runs</span>
                        )}
                      </div>
                      {suite.description && <p className="mt-1 text-xs text-muted">{suite.description}</p>}
                    </div>
                    <div className="flex items-center gap-2 shrink-0 ml-4">
                      <Link href={`/runs?agentId=${suite.agentId}&suiteId=${suite.id}`}
                        className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1.5 text-xs font-semibold text-white transition hover:brightness-110"
                        onClick={(e) => e.stopPropagation()}>
                        <PlayCircle className="h-3.5 w-3.5" /> Ejecutar
                      </Link>
                      {deleteConfirmId === suite.id ? (
                        <>
                          <AlertTriangle className="h-3.5 w-3.5 text-danger shrink-0" />
                          <button onClick={(e) => { e.stopPropagation(); handleDelete(suite.id); }} className="rounded-lg bg-[color:var(--danger-soft,rgba(239,68,68,0.12))] px-2.5 py-1 text-xs font-semibold text-danger hover:brightness-110 transition">
                            Eliminar
                          </button>
                          <button onClick={(e) => { e.stopPropagation(); setDeleteConfirmId(null); }} className="rounded-lg border border-border px-2.5 py-1 text-xs text-muted hover:text-foreground transition">
                            Cancelar
                          </button>
                        </>
                      ) : (
                        <>
                          <button onClick={(e) => { e.stopPropagation(); openEdit(suite); }} className="rounded-xl border border-border p-2 text-muted transition hover:border-accent/30 hover:text-accent">
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button onClick={(e) => { e.stopPropagation(); setDeleteConfirmId(suite.id); }} className="rounded-xl border border-border p-2 text-muted transition hover:border-danger/30 hover:text-danger">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                      <ChevronDown className={`h-4 w-4 text-muted transition ${expandedId === suite.id ? "rotate-180" : ""}`} />
                    </div>
                  </div>
                  {expandedId === suite.id && expandedSuite && (
                    <div className="border-t border-border px-5 py-4">
                      {expandedSuite.suiteCases.length === 0 ? (
                        <p className="text-sm text-muted">Sin casos asignados.</p>
                      ) : (
                        <div className="space-y-2">
                          {expandedSuite.suiteCases.map((sc, idx) => (
                            <div key={sc.id} className="flex items-start gap-3 rounded-xl border border-border bg-panel px-4 py-3">
                              <span className="text-xs font-mono text-muted w-5 shrink-0 mt-0.5">{idx + 1}</span>
                              <div className="min-w-0 flex-1">
                                <div className="text-sm font-medium">{sc.testCase.name}</div>
                                {sc.testCase.description && <div className="mt-0.5 text-xs text-muted">{sc.testCase.description}</div>}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {showForm && (
          <section className="rounded-[24px] border border-accent/20 bg-panel p-6 shadow-[0_16px_36px_var(--shadow-color)]">
            <div className="mb-5 flex items-start justify-between">
              <h2 className="text-xl font-semibold tracking-tight">{editingId ? "Editar suite" : "Nueva suite"}</h2>
              <button onClick={() => setShowForm(false)} className="rounded-xl border border-border p-2 text-muted transition hover:text-foreground"><X className="h-4 w-4" /></button>
            </div>
            {error && <p className="mb-4 rounded-[16px] border border-danger/30 bg-[color:var(--danger-soft,rgba(239,68,68,0.12))] px-4 py-3 text-sm">{error}</p>}
            <div className="grid gap-4 md:grid-cols-2">
              <label className="block">
                <span className="text-xs font-semibold text-muted">Nombre *</span>
                <input value={name} onChange={(e) => { setName(e.target.value); if (!editingId) setSlug(autoSlug(e.target.value)); }}
                  className="mt-1 w-full rounded-2xl border border-border bg-panel-strong px-4 py-3 text-sm outline-none focus:border-accent/50" />
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-muted">Slug *</span>
                <input value={slug} onChange={(e) => setSlug(e.target.value)}
                  className="mt-1 w-full rounded-2xl border border-border bg-panel-strong px-4 py-3 font-mono text-sm outline-none focus:border-accent/50" />
              </label>
              <label className="block md:col-span-2">
                <span className="text-xs font-semibold text-muted">Descripcion</span>
                <input value={description} onChange={(e) => setDescription(e.target.value)}
                  className="mt-1 w-full rounded-2xl border border-border bg-panel-strong px-4 py-3 text-sm outline-none focus:border-accent/50" />
              </label>
            </div>
            <div className="mt-5">
              <span className="text-xs font-semibold uppercase tracking-[0.15em] text-muted">Seleccionar casos</span>
              {availableCases.length === 0 ? (
                <p className="mt-2 text-sm text-muted">No hay casos disponibles para este agente.</p>
              ) : (
                <div className="mt-2 space-y-2">
                  {availableCases.map((tc) => (
                    <label key={tc.id} className={`flex items-start gap-3 rounded-xl border px-4 py-3 cursor-pointer transition ${selectedCaseIds.includes(tc.id) ? "border-accent/30 bg-accent-soft" : "border-border bg-panel-strong hover:border-accent/20"}`}>
                      <input type="checkbox" checked={selectedCaseIds.includes(tc.id)} onChange={() => toggleCase(tc.id)} className="h-4 w-4 accent-accent mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-medium">{tc.name}</div>
                        {tc.description && <div className="mt-0.5 text-xs text-muted">{tc.description}</div>}
                        <span className="mt-0.5 font-mono text-xs text-muted/60">{tc.slug}</span>
                      </div>
                    </label>
                  ))}
                </div>
              )}
              {selectedCaseIds.length > 1 && (
                <div className="mt-3">
                  <span className="text-xs font-semibold text-muted">Orden de ejecucion</span>
                  <div className="mt-2 space-y-1">
                    {selectedCaseIds.map((id, idx) => {
                      const tc = availableCases.find((c) => c.id === id);
                      return (
                        <div key={id} className="flex items-center gap-2 rounded-xl border border-border bg-panel px-3 py-2">
                          <div className="flex flex-col gap-0.5">
                            <button
                              type="button"
                              onClick={() => moveCaseUp(idx)}
                              disabled={idx === 0}
                              className="text-muted hover:text-foreground disabled:opacity-30 transition"
                              title="Subir"
                            >
                              <ChevronUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveCaseDown(idx)}
                              disabled={idx === selectedCaseIds.length - 1}
                              className="text-muted hover:text-foreground disabled:opacity-30 transition"
                              title="Bajar"
                            >
                              <ChevronDown className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <span className="text-xs font-mono text-muted w-5">{idx + 1}</span>
                          <span className="text-sm">{tc?.name || id}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
            <div className="mt-6 flex gap-3">
              <button onClick={handleSave} disabled={saving || !name || !slug}
                className="inline-flex items-center gap-2 rounded-full bg-accent px-5 py-3 text-sm font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60">
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {saving ? "Guardando..." : editingId ? "Guardar cambios" : "Crear suite"}
              </button>
              <button onClick={() => setShowForm(false)} className="rounded-full border border-border bg-panel-strong px-5 py-3 text-sm font-medium transition hover:border-accent/35">Cancelar</button>
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
