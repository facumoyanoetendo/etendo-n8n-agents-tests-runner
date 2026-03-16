import { ArrowRight, LucideIcon } from "lucide-react";
import Link from "next/link";

type StatCardProps = {
  label: string;
  value: string;
  hint?: string;
  tone?: "default" | "accent" | "success" | "warning" | "danger";
};

const toneMap: Record<NonNullable<StatCardProps["tone"]>, string> = {
  default: "border-border bg-panel",
  accent: "border-accent/20 bg-accent-soft",
  success: "border-success/20 bg-[color:var(--success-soft,rgba(34,197,94,0.12))]",
  warning: "border-warning/20 bg-[color:var(--warning-soft,rgba(245,158,11,0.12))]",
  danger: "border-danger/20 bg-[color:var(--danger-soft,rgba(239,68,68,0.12))]",
};

export function StatCard({ label, value, hint, tone = "default" }: StatCardProps) {
  return (
    <div className={`rounded-[22px] border p-5 shadow-[0_12px_30px_var(--shadow-color)] ${toneMap[tone]}`}>
      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted">{label}</p>
      <p className="mt-4 text-4xl font-semibold tracking-tight">{value}</p>
      {hint ? <p className="mt-3 text-sm leading-6 text-muted">{hint}</p> : null}
    </div>
  );
}

type PanelProps = {
  title: string;
  description?: string;
  actionLabel?: string;
  actionHref?: string;
  children: React.ReactNode;
};

export function Panel({ title, description, actionLabel, actionHref, children }: PanelProps) {
  return (
    <section className="rounded-[24px] border border-border bg-panel p-6 shadow-[0_16px_36px_var(--shadow-color)]">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="max-w-2xl">
          <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
          {description ? <p className="mt-2 text-sm leading-7 text-muted">{description}</p> : null}
        </div>
        {actionLabel && actionHref ? (
          <Link
            href={actionHref}
            className="inline-flex items-center gap-2 rounded-full border border-border bg-panel-strong px-4 py-2 text-sm font-medium text-foreground transition hover:border-accent/35 hover:text-accent"
          >
            {actionLabel}
            <ArrowRight className="h-4 w-4" />
          </Link>
        ) : null}
      </div>
      {children}
    </section>
  );
}

type EmptyStateProps = {
  title: string;
  description: string;
  ctaLabel?: string;
  ctaHref?: string;
};

export function EmptyState({ title, description, ctaLabel, ctaHref }: EmptyStateProps) {
  return (
    <div className="rounded-[20px] border border-dashed border-border bg-panel-strong px-6 py-10">
      <p className="text-lg font-semibold">{title}</p>
      <p className="mt-3 max-w-2xl text-sm leading-7 text-muted">{description}</p>
      {ctaLabel && ctaHref ? (
        <Link
          href={ctaHref}
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-accent px-5 py-3 text-sm font-semibold text-white transition hover:brightness-110"
        >
          {ctaLabel}
          <ArrowRight className="h-4 w-4" />
        </Link>
      ) : null}
    </div>
  );
}

type ListCardProps = {
  icon: LucideIcon;
  title: string;
  description: string;
  href?: string;
};

export function ListCard({ icon: Icon, title, description, href = "#" }: ListCardProps) {
  return (
    <Link
      href={href}
      className="group flex items-start gap-4 rounded-[20px] border border-border bg-panel-strong p-5 transition hover:border-accent/30 hover:bg-panel"
    >
      <span className="rounded-2xl border border-border bg-panel p-3 text-accent">
        <Icon className="h-5 w-5" />
      </span>
      <div>
        <p className="text-base font-semibold tracking-tight">{title}</p>
        <p className="mt-2 text-sm leading-6 text-muted">{description}</p>
      </div>
    </Link>
  );
}

export function SkeletonTable({ rows = 4, cols = 4 }: { rows?: number; cols?: number }) {
  return (
    <div className="overflow-hidden rounded-[20px] border border-border bg-panel-strong">
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-border bg-panel">
            {Array.from({ length: cols }).map((_, i) => (
              <th key={i} className="px-4 py-3">
                <div className="h-3 w-20 rounded-full bg-border animate-pulse" />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }).map((_, ri) => (
            <tr key={ri} className="border-b border-border last:border-b-0">
              {Array.from({ length: cols }).map((_, ci) => (
                <td key={ci} className="px-4 py-4">
                  <div className={`h-3 rounded-full bg-border animate-pulse ${ci === 0 ? "w-32" : "w-16"}`} style={{ animationDelay: `${(ri * cols + ci) * 50}ms` }} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type MiniTableProps = {
  columns: string[];
  rows: string[][];
};

export function MiniTable({ columns, rows }: MiniTableProps) {
  return (
    <div className="overflow-hidden rounded-[20px] border border-border bg-panel-strong">
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-border bg-panel">
            {columns.map((column) => (
              <th key={column} className="px-4 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-muted">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index} className="border-b border-border last:border-b-0">
              {row.map((cell, cellIndex) => (
                <td key={cellIndex} className="px-4 py-4 text-sm leading-6 text-foreground">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
