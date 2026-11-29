import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { IconCheck, IconCopy, IconExternal, IconX } from "./Icons";

export function CopyButton({ value, label, className = "" }: { value: string; label?: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
        } catch {
          const ta = document.createElement("textarea");
          ta.value = value;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand("copy");
          ta.remove();
        }
        setCopied(true);
        setTimeout(() => setCopied(false), 1400);
      }}
      className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-zinc-400 transition hover:bg-white/5 hover:text-emerald-300 ${className}`}
      title="Copy to clipboard"
    >
      {copied ? <IconCheck width={14} height={14} className="text-emerald-400" /> : <IconCopy width={14} height={14} />}
      {label && <span>{copied ? "Copied" : label}</span>}
    </button>
  );
}

export function ExternalLink({ href, children, className = "" }: { href: string; children: ReactNode; className?: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center gap-1 text-emerald-400 transition hover:text-emerald-300 ${className}`}
    >
      {children}
      <IconExternal width={13} height={13} />
    </a>
  );
}

export function Card({ title, subtitle, action, children, className = "", delay = 0 }: {
  title?: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  return (
    <section className={`card animate-fade-up p-5 sm:p-6 ${className}`} style={{ animationDelay: `${delay}ms` }}>
      {(title || action) && (
        <header className="mb-5 flex items-start justify-between gap-4">
          <div>
            {title && <h2 className="font-display text-base font-semibold text-zinc-100">{title}</h2>}
            {subtitle && <p className="mt-1 text-sm text-zinc-500">{subtitle}</p>}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export function StatCard({ label, value, hint, icon, delay = 0, loading }: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  delay?: number;
  loading?: boolean;
}) {
  return (
    <div className="card card-hover animate-fade-up p-5" style={{ animationDelay: `${delay}ms` }}>
      <div className="flex items-center justify-between">
        <span className="label">{label}</span>
        {icon && <span className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-500/10 text-emerald-400">{icon}</span>}
      </div>
      <div className="mt-3 min-h-8 font-display text-2xl font-semibold tracking-tight text-zinc-50">
        {loading ? <div className="skeleton h-7 w-28" /> : value}
      </div>
      {hint && <div className="mt-1.5 truncate text-xs text-zinc-500">{hint}</div>}
    </div>
  );
}

export function Badge({ tone = "zinc", children, pulse }: { tone?: "emerald" | "amber" | "red" | "zinc" | "sky"; children: ReactNode; pulse?: boolean }) {
  const tones = {
    emerald: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
    amber: "border-amber-500/30 bg-amber-500/10 text-amber-300",
    red: "border-red-500/30 bg-red-500/10 text-red-300",
    sky: "border-sky-500/30 bg-sky-500/10 text-sky-300",
    zinc: "border-white/10 bg-white/[0.03] text-zinc-400",
  };
  const dot = { emerald: "bg-emerald-400", amber: "bg-amber-400", red: "bg-red-400", sky: "bg-sky-400", zinc: "bg-zinc-500" };
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${tones[tone]}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dot[tone]} ${pulse ? "animate-pulse-soft" : ""}`} />
      {children}
    </span>
  );
}

export function Modal({ open, onClose, title, children, wide }: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  // Portal to <body>: ancestors with backdrop-filter would otherwise trap position:fixed.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm animate-fade-up" style={{ animationDuration: "200ms" }} onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        className={`card relative w-full ${wide ? "sm:max-w-xl" : "sm:max-w-md"} max-h-[92vh] overflow-y-auto rounded-b-none bg-ink-850 p-6 sm:rounded-2xl animate-fade-up`}
      >
        <div className="mb-5 flex items-center justify-between">
          <h3 className="font-display text-lg font-semibold text-zinc-50">{title}</h3>
          <button onClick={onClose} className="rounded-lg p-1.5 text-zinc-500 hover:bg-white/5 hover:text-zinc-200" aria-label="Close">
            <IconX />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 border-b border-white/[0.04] py-3 last:border-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <span className="text-sm text-zinc-500">{label}</span>
      <div className="min-w-0 text-sm text-zinc-200 sm:text-right">{children}</div>
    </div>
  );
}

export function EmptyState({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/[0.08] px-6 py-10 text-center">
      <div className="mb-3 grid h-11 w-11 place-items-center rounded-xl bg-white/[0.03] text-zinc-500">{icon}</div>
      <p className="font-medium text-zinc-300">{title}</p>
      {children && <div className="mt-1.5 max-w-sm text-sm text-zinc-500">{children}</div>}
    </div>
  );
}

export function PrivateTokenNotice({ compact }: { compact?: boolean }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-amber-500/20 bg-amber-500/[0.06] p-3.5 text-sm text-amber-200/90">
      <span className="mt-0.5 shrink-0 text-amber-400">⚠</span>
      <p>
        <strong className="font-semibold text-amber-200">Privately created token.</strong>{" "}
        {compact
          ? "Not official Tether USDT. No monetary value."
          : "Tokens made here are NOT official Tether USDT (or any other stablecoin), are not backed by any asset and have no monetary value. Never present them as real USDT."}
      </p>
    </div>
  );
}
