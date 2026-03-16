"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Pencil, Trash2, X, ChevronDown, Tag, Loader2, AlertTriangle } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { StatCard } from "@/components/ui";

type Agent = { id: string; name: string; slug: string };
type TestCase = {
  id: string;
  agentId: string;
  name: string;
  slug: string;
  description: string | null;
  inputPayload: Record<string, unknown>;
  evaluationChecks: Record<string, unknown>;
  tags: string[];
  enabled: boolean;
  agent: Agent;
};

type EvalCheck = { name: string; severity: string; description: string };

const emptyInput = { context: "", issueKey: "", issueId: "", summary: "", latestCustomerMessage: "" };
const emptyEval = {
  expectedEscalation: null as boolean | null,
  expectedContainsAll: [] as string[],
  expectedContainsAny: [] as string[],
  expectedNotContains: [] as string[],
  expectedMaxLength: null as number | null,
  checks: [] as EvalCheck[],
};

export default function TestCasesPage() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [selectedAgentId, setSelectedAgentId] = useState<string>("");
  const [cases, setCases] = useState<TestCase[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [activeTagFilter, setActiveTagFilter] = useState<string | null>(null);

  // Form state
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [tags, setTags] = useState("");
  const [input, setInput] = useState(emptyInput);
  const [evalState, setEvalState] = useState(emptyEval);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchAgents = useCallback(async () => {
    const res = await fetch("/api/agents");
    const data = await res.json();
    setAgents(data);
    if (data.length > 0 && !selectedAgentId) setSelectedAgentId(data[0].id);
  }, [selectedAgentId]);

  const fetchCases = useCallback(async () => {
    if (!selectedAgentId) return;
    setLoading(true);
    const res = await fetch(`/api/test-cases?agentId=${selectedAgentId}`);
    const data = await res.json();
    setCases(data);
    setLoading(false);
  }, [selectedAgentId]);

  useEffect(() => { fetchAgents(); }, [fetchAgents]);
  useEffect(() => { fetchCases(); setActiveTagFilter(null); }, [fetchCases]);

  function autoSlug(n: string) {
    return n.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/(^_|_$)/g, "");
  }

  function openCreate() {
    setEditingId(null);
    setName(""); setSlug(""); setDescription(""); setTags("");
    setInput(emptyInput);
    setEvalState(emptyEval);
    setShowForm(true);
    setError(null);
  }

  function openEdit(tc: TestCase) {
    setEditingId(tc.id);
    setName(tc.name);
    setSlug(tc.slug);
    setDescription(tc.description || "");
    setTags(tc.tags.join(", "));
    const inp = tc.inputPayload || {};
    setInput({
      context: String(inp.context || ""),
      issueKey: String(inp.issueKey || ""),
      issueId: String(inp.issueId || ""),
      summary: String(inp.summary || ""),
      latestCustomerMessage: String(inp.latestCustomerMessage || ""),
    });
    const ev = tc.evaluationChecks || {};
    setEvalState({
      expectedEscalation: typeof ev.expectedEscalation === "boolean" ? ev.expectedEscalation : null,
      expectedContainsAll: Array.isArray(ev.expectedContainsAll) ? ev.expectedContainsAll : [],
      expectedContainsAny: Array.isArray(ev.expectedContainsAny) ? ev.expectedContainsAny : [],
      expectedNotContains: Array.isArray(ev.expectedNotContains) ? ev.expectedNotContains : [],
      expectedMaxLength: typeof ev.expectedMaxLength === "number" ? ev.expectedMaxLength : null,
      checks: Array.isArray(ev.checks) ? ev.checks : [],
    });
    setShowForm(true);
    setError(null);
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    const payload = {
      agentId: selectedAgentId,
      name,
      slug,
      description: description || null,
      tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
      inputPayload: input,
      evaluationChecks: evalState,
    };
    const url = editingId ? `/api/test-cases/${editingId}` : "/api/test-cases";
    const method = editingId ? "PUT" : "POST";
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) { setError(data.error || "Error al guardar."); return; }
    setShowForm(false);
    fetchCases();
  }

  async function handleDelete(id: string) {
    await fetch(`/api/test-cases/${id}`, { method: "DELETE" });
    setDeleteConfirmId(null);
    fetchCases();
  }

  function addCheck() {
    setEvalState({ ...evalState, checks: [...evalState.checks, { name: "", severity: "soft", description: "" }] });
  }
  function updateCheck(idx: number, field: keyof EvalCheck, value: string) {
    const checks = [...evalState.checks];
    checks[idx] = { ...checks[idx], [field]: value };
    setEvalState({ ...evalState, checks });
  }
  function removeCheck(idx: number) {
    setEvalState({ ...evalState, checks: evalState.checks.filter((_, i) => i !== idx) });
  }

  function addListItem(field: "expectedContainsAll" | "expectedContainsAny" | "expectedNotContains") {
    setEvalState({ ...evalState, [field]: [...evalState[field], ""] });
  }
  function updateListItem(field: "expectedContainsAll" | "expectedContainsAny" | "expectedNotContains", idx: number, value: string) {
    const list = [...evalState[field]];
    list[idx] = value;
    setEvalState({ ...evalState, [field]: list });
  }
  function removeListItem(field: "expectedContainsAll" | "expectedContainsAny" | "expectedNotContains", idx: number) {
    setEvalState({ ...evalState, [field]: evalState[field].filter((_, i) => i !== idx) });
  }

  const allTags = [...new Set(cases.flatMap((c) => c.tags))];
  const filteredCases = activeTagFilter ? cases.filter((c) => c.tags.includes(activeTagFilter)) : cases;

  return (
    <AppShell eyebrow="Catalogo" title="Casos de prueba" description="Define casos reutilizables con payload y checks de evaluacion.">
      <div className="grid gap-6">
        <section className="grid gap-4 md:grid-cols-3">
          <StatCard label="Casos" value={String(cases.length)} />
          <StatCard label="Tags" value={String(allTags.length)} tone="accent" hint={allTags.slice(0, 5).join(", ") || undefined} />
          <StatCard label="Con checks LLM" value={String(cases.filter((c) => { const ev = c.evaluationChecks as Record<string, unknown>; return Array.isArray(ev?.checks) && ev.checks.length > 0; }).length)} tone="success" />
        </section>

        <section className="rounded-[24px] border border-border bg-panel p-6 shadow-[0_16px_36px_var(--shadow-color)]">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <label className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">Agente</label>
              <div className="relative">
                <select value={selectedAgentId} onChange={(e) => setSelectedAgentId(e.target.value)}
                  className="appearance-none rounded-2xl border border-border bg-panel-strong py-2.5 pl-4 pr-10 text-sm font-medium outline-none transition focus:border-accent/50">
                  {agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              </div>
            </div>
            <button onClick={openCreate} disabled={!selectedAgentId}
              className="inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-60">
              <Plus className="h-4 w-4" /> Nuevo caso
            </button>
          </div>

          {/* Tag filter chips */}
          {!loading && allTags.length > 0 && (
            <div className="mb-4 flex flex-wrap gap-2">
              <button
                onClick={() => setActiveTagFilter(null)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${activeTagFilter === null ? "bg-accent text-white" : "border border-border bg-panel-strong text-muted hover:border-accent/30 hover:text-accent"}`}>
                Todos ({cases.length})
              </button>
              {allTags.map((tag) => (
                <button key={tag}
                  onClick={() => setActiveTagFilter(activeTagFilter === tag ? null : tag)}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition ${activeTagFilter === tag ? "bg-accent text-white" : "border border-border bg-panel-strong text-muted hover:border-accent/30 hover:text-accent"}`}>
                  <Tag className="h-3 w-3" />{tag}
                </button>
              ))}
            </div>
          )}

          {loading ? (
            <div className="flex items-center gap-2 text-sm text-muted py-4">
              <Loader2 className="h-4 w-4 animate-spin" /> Cargando...
            </div>
          ) : filteredCases.length === 0 ? (
            <div className="rounded-[20px] border border-dashed border-border bg-panel-strong px-6 py-10">
              <p className="text-lg font-semibold">{activeTagFilter ? `Sin casos con tag "${activeTagFilter}"` : "No hay casos para este agente"}</p>
              <p className="mt-3 max-w-2xl text-sm leading-7 text-muted">
                {activeTagFilter ? "Prueba con otro tag o quitá el filtro." : "Crea el primer caso de prueba con su contexto y checks de evaluacion."}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredCases.map((tc) => {
                const checksCount = (() => { const ev = tc.evaluationChecks as Record<string, unknown>; return Array.isArray(ev?.checks) ? (ev.checks as unknown[]).length : 0; })();
                return (
                  <div key={tc.id} className="rounded-[20px] border border-border bg-panel-strong overflow-hidden">
                    <div className="flex items-center justify-between px-5 py-4 cursor-pointer" onClick={() => setExpandedId(expandedId === tc.id ? null : tc.id)}>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold">{tc.name}</span>
                          <span className="font-mono text-xs text-muted">{tc.slug}</span>
                          {checksCount > 0 && (
                            <span className="rounded-full bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent">{checksCount} checks</span>
                          )}
                        </div>
                        {tc.description && <p className="mt-1 text-xs text-muted truncate max-w-xl">{tc.description}</p>}
                        {tc.tags.length > 0 && (
                          <div className="mt-2 flex gap-1.5 flex-wrap">
                            {tc.tags.map((tag) => (
                              <span key={tag}
                                onClick={(e) => { e.stopPropagation(); setActiveTagFilter(activeTagFilter === tag ? null : tag); }}
                                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium cursor-pointer transition ${activeTagFilter === tag ? "bg-accent text-white" : "bg-accent-soft text-accent hover:brightness-110"}`}>
                                <Tag className="h-3 w-3" />{tag}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0 ml-4">
                        {deleteConfirmId === tc.id ? (
                          <>
                            <AlertTriangle className="h-3.5 w-3.5 text-danger shrink-0" />
                            <button onClick={(e) => { e.stopPropagation(); handleDelete(tc.id); }} className="rounded-lg bg-[color:var(--danger-soft,rgba(239,68,68,0.12))] px-2.5 py-1 text-xs font-semibold text-danger hover:brightness-110 transition">
                              Eliminar
                            </button>
                            <button onClick={(e) => { e.stopPropagation(); setDeleteConfirmId(null); }} className="rounded-lg border border-border px-2.5 py-1 text-xs text-muted hover:text-foreground transition">
                              Cancelar
                            </button>
                          </>
                        ) : (
                          <>
                            <button onClick={(e) => { e.stopPropagation(); openEdit(tc); }} className="rounded-xl border border-border p-2 text-muted transition hover:border-accent/30 hover:text-accent">
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button onClick={(e) => { e.stopPropagation(); setDeleteConfirmId(tc.id); }} className="rounded-xl border border-border p-2 text-muted transition hover:border-danger/30 hover:text-danger">
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                        <ChevronDown className={`h-4 w-4 text-muted transition ${expandedId === tc.id ? "rotate-180" : ""}`} />
                      </div>
                    </div>
                    {expandedId === tc.id && (
                      <div className="border-t border-border px-5 py-4 space-y-3">
                        <div className="grid gap-3 md:grid-cols-2">
                          <div><span className="text-xs font-semibold text-muted">Issue Key:</span> <span className="text-sm">{String((tc.inputPayload as Record<string, unknown>)?.issueKey || "—")}</span></div>
                          <div><span className="text-xs font-semibold text-muted">Summary:</span> <span className="text-sm">{String((tc.inputPayload as Record<string, unknown>)?.summary || "—")}</span></div>
                          {typeof (tc.evaluationChecks as Record<string, unknown>)?.expectedEscalation === "boolean" && (
                            <div><span className="text-xs font-semibold text-muted">Escalation:</span> <span className={`text-sm font-medium ${(tc.evaluationChecks as Record<string, unknown>).expectedEscalation ? "text-warning" : "text-success"}`}>{(tc.evaluationChecks as Record<string, unknown>).expectedEscalation ? "Si" : "No"}</span></div>
                          )}
                        </div>
                        {String((tc.inputPayload as Record<string, unknown>)?.latestCustomerMessage || "").length > 0 && (
                          <div>
                            <span className="text-xs font-semibold text-muted">Ultimo mensaje del cliente:</span>
                            <p className="mt-1 rounded-xl border border-border bg-panel p-3 text-sm leading-5">{String((tc.inputPayload as Record<string, unknown>).latestCustomerMessage).slice(0, 300)}</p>
                          </div>
                        )}
                        <div>
                          <span className="text-xs font-semibold text-muted">Context (preview):</span>
                          <pre className="mt-1 max-h-40 overflow-auto rounded-xl border border-border bg-panel p-3 font-mono text-xs leading-5">{String((tc.inputPayload as Record<string, unknown>)?.context || "—").slice(0, 500)}</pre>
                        </div>
                        {Array.isArray((tc.evaluationChecks as Record<string, unknown>)?.checks) && ((tc.evaluationChecks as Record<string, unknown>).checks as EvalCheck[]).length > 0 && (
                          <div>
                            <span className="text-xs font-semibold text-muted">Evaluation Checks:</span>
                            <div className="mt-2 space-y-2">
                              {((tc.evaluationChecks as Record<string, unknown>).checks as EvalCheck[]).map((ch, i) => (
                                <div key={i} className="flex items-start gap-2">
                                  <span className={`mt-0.5 shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${ch.severity === "hard" ? "bg-[color:var(--danger-soft,rgba(239,68,68,0.12))] text-danger" : "bg-[color:var(--warning-soft,rgba(245,158,11,0.12))] text-warning"}`}>{ch.severity}</span>
                                  <div className="min-w-0">
                                    <span className="text-xs font-medium">{ch.name}</span>
                                    {ch.description && <p className="mt-0.5 text-xs text-muted">{ch.description}</p>}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {showForm && (
          <section className="rounded-[24px] border border-accent/20 bg-panel p-6 shadow-[0_16px_36px_var(--shadow-color)]">
            <div className="mb-5 flex items-start justify-between">
              <h2 className="text-xl font-semibold tracking-tight">{editingId ? "Editar caso" : "Nuevo caso"}</h2>
              <button onClick={() => setShowForm(false)} className="rounded-xl border border-border p-2 text-muted transition hover:text-foreground"><X className="h-4 w-4" /></button>
            </div>
            {error && <p className="mb-4 rounded-[16px] border border-danger/30 bg-[color:var(--danger-soft,rgba(239,68,68,0.12))] px-4 py-3 text-sm">{error}</p>}

            <div className="space-y-6">
              {/* Basic info */}
              <div>
                <h3 className="text-sm font-semibold uppercase tracking-[0.15em] text-muted mb-3">Informacion basica</h3>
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
                  <label className="block md:col-span-2">
                    <span className="text-xs font-semibold text-muted">Tags (separados por coma)</span>
                    <input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="escalation, es, bug"
                      className="mt-1 w-full rounded-2xl border border-border bg-panel-strong px-4 py-3 text-sm outline-none focus:border-accent/50" />
                  </label>
                </div>
              </div>

              {/* Input payload */}
              <div>
                <h3 className="text-sm font-semibold uppercase tracking-[0.15em] text-muted mb-3">Input del agente</h3>
                <div className="grid gap-4 md:grid-cols-2">
                  <label className="block">
                    <span className="text-xs font-semibold text-muted">Issue Key</span>
                    <input value={input.issueKey} onChange={(e) => setInput({ ...input, issueKey: e.target.value })} placeholder="ESD-2002"
                      className="mt-1 w-full rounded-2xl border border-border bg-panel-strong px-4 py-3 font-mono text-sm outline-none focus:border-accent/50" />
                  </label>
                  <label className="block">
                    <span className="text-xs font-semibold text-muted">Issue ID</span>
                    <input value={input.issueId} onChange={(e) => setInput({ ...input, issueId: e.target.value })} placeholder="200200"
                      className="mt-1 w-full rounded-2xl border border-border bg-panel-strong px-4 py-3 font-mono text-sm outline-none focus:border-accent/50" />
                  </label>
                  <label className="block md:col-span-2">
                    <span className="text-xs font-semibold text-muted">Summary</span>
                    <input value={input.summary} onChange={(e) => setInput({ ...input, summary: e.target.value })}
                      className="mt-1 w-full rounded-2xl border border-border bg-panel-strong px-4 py-3 text-sm outline-none focus:border-accent/50" />
                  </label>
                  <label className="block md:col-span-2">
                    <span className="text-xs font-semibold text-muted">Context (contenido del ticket)</span>
                    <textarea value={input.context} onChange={(e) => setInput({ ...input, context: e.target.value })} rows={8}
                      className="mt-1 w-full rounded-2xl border border-border bg-panel-strong px-4 py-3 font-mono text-sm leading-6 outline-none focus:border-accent/50" />
                  </label>
                  <label className="block md:col-span-2">
                    <span className="text-xs font-semibold text-muted">Ultimo mensaje del cliente</span>
                    <textarea value={input.latestCustomerMessage} onChange={(e) => setInput({ ...input, latestCustomerMessage: e.target.value })} rows={2}
                      className="mt-1 w-full rounded-2xl border border-border bg-panel-strong px-4 py-3 text-sm leading-6 outline-none focus:border-accent/50" />
                  </label>
                </div>
              </div>

              {/* Evaluation */}
              <div>
                <h3 className="text-sm font-semibold uppercase tracking-[0.15em] text-muted mb-3">Evaluacion</h3>
                <div className="grid gap-4 md:grid-cols-2">
                  <label className="block">
                    <span className="text-xs font-semibold text-muted">Expected Escalation</span>
                    <select value={evalState.expectedEscalation === null ? "" : String(evalState.expectedEscalation)}
                      onChange={(e) => setEvalState({ ...evalState, expectedEscalation: e.target.value === "" ? null : e.target.value === "true" })}
                      className="mt-1 w-full appearance-none rounded-2xl border border-border bg-panel-strong px-4 py-3 text-sm outline-none focus:border-accent/50">
                      <option value="">No definido</option>
                      <option value="true">Si</option>
                      <option value="false">No</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-xs font-semibold text-muted">Max Length</span>
                    <input type="number" value={evalState.expectedMaxLength ?? ""} onChange={(e) => setEvalState({ ...evalState, expectedMaxLength: e.target.value ? Number(e.target.value) : null })}
                      className="mt-1 w-full rounded-2xl border border-border bg-panel-strong px-4 py-3 text-sm outline-none focus:border-accent/50" />
                  </label>
                </div>

                {/* String lists */}
                {(["expectedContainsAll", "expectedContainsAny", "expectedNotContains"] as const).map((field) => (
                  <div key={field} className="mt-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-muted">{field === "expectedContainsAll" ? "Debe contener TODOS" : field === "expectedContainsAny" ? "Debe contener AL MENOS UNO" : "NO debe contener"}</span>
                      <button type="button" onClick={() => addListItem(field)} className="text-xs font-medium text-accent hover:underline">+ Agregar</button>
                    </div>
                    {evalState[field].map((item, idx) => (
                      <div key={idx} className="mt-2 flex gap-2">
                        <input value={item} onChange={(e) => updateListItem(field, idx, e.target.value)}
                          className="flex-1 rounded-2xl border border-border bg-panel-strong px-3 py-2 text-sm outline-none focus:border-accent/50" />
                        <button type="button" onClick={() => removeListItem(field, idx)} className="rounded-xl border border-border p-2 text-muted hover:text-danger"><X className="h-3.5 w-3.5" /></button>
                      </div>
                    ))}
                  </div>
                ))}

                {/* LLM checks */}
                <div className="mt-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-muted">Checks LLM</span>
                    <button type="button" onClick={addCheck} className="text-xs font-medium text-accent hover:underline">+ Agregar check</button>
                  </div>
                  {evalState.checks.map((ch, idx) => (
                    <div key={idx} className="mt-2 grid gap-2 md:grid-cols-[1fr_100px_2fr_40px] items-start">
                      <input value={ch.name} onChange={(e) => updateCheck(idx, "name", e.target.value)} placeholder="Nombre"
                        className="rounded-2xl border border-border bg-panel-strong px-3 py-2 text-sm outline-none focus:border-accent/50" />
                      <select value={ch.severity} onChange={(e) => updateCheck(idx, "severity", e.target.value)}
                        className="appearance-none rounded-2xl border border-border bg-panel-strong px-3 py-2 text-sm outline-none focus:border-accent/50">
                        <option value="hard">hard</option>
                        <option value="soft">soft</option>
                      </select>
                      <input value={ch.description} onChange={(e) => updateCheck(idx, "description", e.target.value)} placeholder="Descripcion del check"
                        className="rounded-2xl border border-border bg-panel-strong px-3 py-2 text-sm outline-none focus:border-accent/50" />
                      <button type="button" onClick={() => removeCheck(idx)} className="rounded-xl border border-border p-2 text-muted hover:text-danger"><X className="h-3.5 w-3.5" /></button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-6 flex gap-3">
              <button onClick={handleSave} disabled={saving || !name || !slug}
                className="inline-flex items-center gap-2 rounded-full bg-accent px-5 py-3 text-sm font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60">
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {saving ? "Guardando..." : editingId ? "Guardar cambios" : "Crear caso"}
              </button>
              <button onClick={() => setShowForm(false)} className="rounded-full border border-border bg-panel-strong px-5 py-3 text-sm font-medium transition hover:border-accent/35">
                Cancelar
              </button>
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
