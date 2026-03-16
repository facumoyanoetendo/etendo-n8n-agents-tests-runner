"use client";

import { useCallback, useEffect, useState } from "react";
import { Bot, Plus, Pencil, Trash2, X, Loader2, Link2, Link2Off, AlertTriangle, Search, ChevronDown } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { StatCard, SkeletonTable } from "@/components/ui";

type InputField = { key: string; label: string; type: "text" | "textarea"; required?: boolean; placeholder?: string };

type Agent = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  n8nWorkflowId: string | null;
  webhookUrl: string | null;
  inputSchema: InputField[] | null;
  supportsMockMode: boolean;
  enabled: boolean;
  _count: { testCases: number; testSuites: number; testRuns: number };
};

const JIRA_PRESET: InputField[] = [
  { key: "issueKey", label: "Issue Key", type: "text", placeholder: "ESD-2002" },
  { key: "issueId", label: "Issue ID", type: "text", placeholder: "200200" },
  { key: "summary", label: "Summary", type: "text" },
  { key: "context", label: "Context (contenido del ticket)", type: "textarea" },
  { key: "latestCustomerMessage", label: "Último mensaje del cliente", type: "textarea" },
];

const emptyForm = { name: "", slug: "", description: "", n8nWorkflowId: "", webhookUrl: "", supportsMockMode: true };
const emptyField: InputField = { key: "", label: "", type: "text", placeholder: "" };

export default function AgentsPage() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [inputFields, setInputFields] = useState<InputField[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const fetchAgents = useCallback(async () => {
    const res = await fetch("/api/agents");
    const data = await res.json();
    setAgents(data);
    setLoading(false);
  }, []);

  useEffect(() => { fetchAgents(); }, [fetchAgents]);

  function openCreate() {
    setForm(emptyForm);
    setInputFields([]);
    setEditingId(null);
    setShowForm(true);
    setError(null);
  }

  function openEdit(agent: Agent) {
    setForm({
      name: agent.name,
      slug: agent.slug,
      description: agent.description || "",
      n8nWorkflowId: agent.n8nWorkflowId || "",
      webhookUrl: agent.webhookUrl || "",
      supportsMockMode: agent.supportsMockMode,
    });
    setInputFields(Array.isArray(agent.inputSchema) ? agent.inputSchema : []);
    setEditingId(agent.id);
    setShowForm(true);
    setError(null);
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    const url = editingId ? `/api/agents/${editingId}` : "/api/agents";
    const method = editingId ? "PUT" : "POST";
    const body = { ...form, inputSchema: inputFields.length > 0 ? inputFields : null };
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) { setError(data.error || "Error al guardar."); return; }
    setShowForm(false);
    fetchAgents();
  }

  async function handleDelete(id: string) {
    await fetch(`/api/agents/${id}`, { method: "DELETE" });
    setDeleteConfirmId(null);
    fetchAgents();
  }

  function autoSlug(name: string) {
    return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  }

  function addField() {
    setInputFields((prev) => [...prev, { ...emptyField }]);
  }

  function updateField(idx: number, patch: Partial<InputField>) {
    setInputFields((prev) => prev.map((f, i) => i === idx ? { ...f, ...patch } : f));
  }

  function removeField(idx: number) {
    setInputFields((prev) => prev.filter((_, i) => i !== idx));
  }

  const active = agents.filter((a) => a.enabled).length;
  const withMock = agents.filter((a) => a.supportsMockMode).length;
  const filtered = search.trim()
    ? agents.filter((a) => a.name.toLowerCase().includes(search.toLowerCase()) || a.slug.toLowerCase().includes(search.toLowerCase()))
    : agents;

  return (
    <AppShell eyebrow="Catalogo" title="Agentes" description="Registra los agentes testeables con su workflow de n8n y webhook URL.">
      <div className="grid gap-6">
        <section className="grid gap-4 md:grid-cols-3">
          <StatCard label="Registrados" value={String(agents.length)} />
          <StatCard label="Con mock" value={String(withMock)} tone="accent" />
          <StatCard label="Activos" value={String(active)} tone="success" />
        </section>

        <section className="rounded-[24px] border border-border bg-panel p-6 shadow-[0_16px_36px_var(--shadow-color)]">
          <div className="mb-5 flex items-start justify-between">
            <div>
              <h2 className="text-xl font-semibold tracking-tight">Registro de agentes</h2>
              <p className="mt-2 text-sm leading-7 text-muted">Cada agente apunta a un webhook de n8n que ejecuta las pruebas.</p>
            </div>
            <button onClick={openCreate} className="inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110">
              <Plus className="h-4 w-4" /> Nuevo agente
            </button>
          </div>

          {/* Search */}
          {!loading && agents.length > 0 && (
            <div className="mb-4 relative max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por nombre o slug..."
                className="w-full rounded-2xl border border-border bg-panel-strong py-2.5 pl-9 pr-4 text-sm outline-none transition focus:border-accent/50"
              />
            </div>
          )}

          {loading ? (
            <SkeletonTable rows={3} cols={8} />
          ) : agents.length === 0 ? (
            <div className="rounded-[20px] border border-dashed border-border bg-panel-strong px-6 py-10">
              <p className="text-lg font-semibold">No hay agentes cargados</p>
              <p className="mt-3 max-w-2xl text-sm leading-7 text-muted">Crea el primer agente para empezar a definir casos de prueba.</p>
            </div>
          ) : filtered.length === 0 ? (
            <p className="py-4 text-sm text-muted">Sin resultados para "{search}".</p>
          ) : (
            <div className="overflow-hidden rounded-[20px] border border-border bg-panel-strong">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-border bg-panel">
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-muted">Agente</th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-muted">Slug</th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-muted">Webhook</th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-muted">Campos</th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-muted">Casos</th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-muted">Suites</th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-muted">Estado</th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-muted"></th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((agent) => (
                    <tr key={agent.id} className="border-b border-border last:border-b-0 hover:bg-panel/60 transition-colors">
                      <td className="px-4 py-4 text-sm font-medium">
                        <div className="flex items-center gap-3">
                          <span className="rounded-xl border border-border bg-panel p-2 text-accent shrink-0"><Bot className="h-4 w-4" /></span>
                          <div>
                            <div>{agent.name}</div>
                            {agent.description && <div className="mt-0.5 text-xs text-muted max-w-xs truncate">{agent.description}</div>}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4 font-mono text-xs text-muted">{agent.slug}</td>
                      <td className="px-4 py-4">
                        {agent.webhookUrl ? (
                          <span className="inline-flex items-center gap-1 text-xs text-success" title={agent.webhookUrl}>
                            <Link2 className="h-3.5 w-3.5" /> Configurado
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs text-muted">
                            <Link2Off className="h-3.5 w-3.5" /> Sin webhook
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-4 text-sm">
                        {Array.isArray(agent.inputSchema) && agent.inputSchema.length > 0 ? (
                          <span className="rounded-full bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent">{agent.inputSchema.length} campos</span>
                        ) : (
                          <span className="text-xs text-muted">Jira (legacy)</span>
                        )}
                      </td>
                      <td className="px-4 py-4 text-sm">{agent._count.testCases}</td>
                      <td className="px-4 py-4 text-sm">{agent._count.testSuites}</td>
                      <td className="px-4 py-4 text-sm">
                        <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${agent.enabled ? "bg-[color:var(--success-soft,rgba(34,197,94,0.12))] text-success" : "bg-panel text-muted"}`}>
                          {agent.enabled ? "Activo" : "Inactivo"}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-sm">
                        {deleteConfirmId === agent.id ? (
                          <div className="flex items-center gap-1.5">
                            <AlertTriangle className="h-3.5 w-3.5 text-danger shrink-0" />
                            <button onClick={() => handleDelete(agent.id)} className="rounded-lg bg-[color:var(--danger-soft,rgba(239,68,68,0.12))] px-2.5 py-1 text-xs font-semibold text-danger hover:brightness-110 transition">
                              Eliminar
                            </button>
                            <button onClick={() => setDeleteConfirmId(null)} className="rounded-lg border border-border px-2.5 py-1 text-xs text-muted hover:text-foreground transition">
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <button onClick={() => openEdit(agent)} className="rounded-xl border border-border p-2 text-muted transition hover:border-accent/30 hover:text-accent">
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button onClick={() => setDeleteConfirmId(agent.id)} className="rounded-xl border border-border p-2 text-muted transition hover:border-danger/30 hover:text-danger">
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {showForm && (
          <section className="rounded-[24px] border border-accent/20 bg-panel p-6 shadow-[0_16px_36px_var(--shadow-color)]">
            <div className="mb-5 flex items-start justify-between">
              <h2 className="text-xl font-semibold tracking-tight">{editingId ? "Editar agente" : "Nuevo agente"}</h2>
              <button onClick={() => setShowForm(false)} className="rounded-xl border border-border p-2 text-muted transition hover:text-foreground">
                <X className="h-4 w-4" />
              </button>
            </div>
            {error && <p className="mb-4 rounded-[16px] border border-danger/30 bg-[color:var(--danger-soft,rgba(239,68,68,0.12))] px-4 py-3 text-sm">{error}</p>}

            {/* Basic info */}
            <div className="grid gap-4 md:grid-cols-2">
              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">Nombre *</span>
                <input value={form.name} onChange={(e) => { setForm({ ...form, name: e.target.value, slug: editingId ? form.slug : autoSlug(e.target.value) }); }}
                  className="mt-2 w-full rounded-2xl border border-border bg-panel-strong px-4 py-3 text-sm outline-none transition focus:border-accent/50" />
              </label>
              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">Slug *</span>
                <input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })}
                  className="mt-2 w-full rounded-2xl border border-border bg-panel-strong px-4 py-3 font-mono text-sm outline-none transition focus:border-accent/50" />
              </label>
              <label className="block md:col-span-2">
                <span className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">Descripcion</span>
                <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="mt-2 w-full rounded-2xl border border-border bg-panel-strong px-4 py-3 text-sm outline-none transition focus:border-accent/50" />
              </label>
              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">n8n Workflow ID</span>
                <input value={form.n8nWorkflowId} onChange={(e) => setForm({ ...form, n8nWorkflowId: e.target.value })}
                  className="mt-2 w-full rounded-2xl border border-border bg-panel-strong px-4 py-3 font-mono text-sm outline-none transition focus:border-accent/50" />
              </label>
              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">Webhook URL</span>
                <input value={form.webhookUrl} onChange={(e) => setForm({ ...form, webhookUrl: e.target.value })} placeholder="https://n8n.example.com/webhook/..."
                  className="mt-2 w-full rounded-2xl border border-border bg-panel-strong px-4 py-3 font-mono text-sm outline-none transition focus:border-accent/50" />
              </label>
              <label className="flex items-center gap-3 md:col-span-2">
                <input type="checkbox" checked={form.supportsMockMode} onChange={(e) => setForm({ ...form, supportsMockMode: e.target.checked })}
                  className="h-4 w-4 rounded border-border accent-accent" />
                <span className="text-sm">Soporta modo mock</span>
              </label>
            </div>

            {/* Input schema */}
            <div className="mt-6">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold uppercase tracking-[0.15em] text-muted">Campos de input</h3>
                  <p className="mt-1 text-xs text-muted">Define los campos del payload que se envían al agente. Sin campos se usan los campos Jira (legacy).</p>
                </div>
                <button
                  type="button"
                  onClick={() => setInputFields(JIRA_PRESET.map((f) => ({ ...f })))}
                  className="rounded-full border border-border bg-panel-strong px-3 py-1.5 text-xs font-medium text-muted hover:border-accent/30 hover:text-accent transition"
                >
                  Preset Jira Support
                </button>
              </div>

              {inputFields.length > 0 && (
                <div className="mb-3 space-y-2">
                  {inputFields.map((field, idx) => (
                    <div key={idx} className="grid gap-2 md:grid-cols-[1fr_1fr_90px_1fr_36px] items-start">
                      <input
                        value={field.key}
                        onChange={(e) => updateField(idx, { key: e.target.value })}
                        placeholder="key (ej: issueKey)"
                        className="rounded-2xl border border-border bg-panel-strong px-3 py-2 font-mono text-xs outline-none focus:border-accent/50"
                      />
                      <input
                        value={field.label}
                        onChange={(e) => updateField(idx, { label: e.target.value })}
                        placeholder="Label visible"
                        className="rounded-2xl border border-border bg-panel-strong px-3 py-2 text-sm outline-none focus:border-accent/50"
                      />
                      <div className="relative">
                        <select
                          value={field.type}
                          onChange={(e) => updateField(idx, { type: e.target.value as "text" | "textarea" })}
                          className="w-full appearance-none rounded-2xl border border-border bg-panel-strong px-3 py-2 pr-7 text-sm outline-none focus:border-accent/50"
                        >
                          <option value="text">text</option>
                          <option value="textarea">textarea</option>
                        </select>
                        <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3 w-3 -translate-y-1/2 text-muted" />
                      </div>
                      <input
                        value={field.placeholder || ""}
                        onChange={(e) => updateField(idx, { placeholder: e.target.value })}
                        placeholder="Placeholder (opcional)"
                        className="rounded-2xl border border-border bg-panel-strong px-3 py-2 text-sm outline-none focus:border-accent/50"
                      />
                      <button type="button" onClick={() => removeField(idx)} className="rounded-xl border border-border p-2 text-muted hover:text-danger transition">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={addField}
                className="text-xs font-medium text-accent hover:underline"
              >
                + Agregar campo
              </button>
            </div>

            <div className="mt-6 flex gap-3">
              <button onClick={handleSave} disabled={saving || !form.name || !form.slug}
                className="inline-flex items-center gap-2 rounded-full bg-accent px-5 py-3 text-sm font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60">
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {saving ? "Guardando..." : editingId ? "Guardar cambios" : "Crear agente"}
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
