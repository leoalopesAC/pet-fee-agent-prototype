"use client";
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from "react";

/** Every control is a pill. Cards are rounded-panel with one soft line; bubbles are rounded-object. */

export function Button({ variant = "primary", className = "", ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "dark" | "outline" | "ghost" | "danger" }) {
  const v = {
    primary: "bg-accent text-white hover:bg-accent-strong",
    dark: "bg-ink text-white hover:bg-[#232d42]",
    outline: "border border-line bg-panel text-ink hover:bg-object",
    ghost: "text-accent hover:bg-accent-soft",
    danger: "border border-line bg-panel text-bad hover:bg-bad-soft",
  }[variant];
  return (
    <button
      {...p}
      className={`inline-flex h-10 items-center justify-center gap-2 rounded-full px-4 text-sm font-medium transition-[background-color,transform,opacity] duration-150 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-45 ${v} ${className}`}
    />
  );
}

export function Field({ className = "", ...p }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...p} className={`h-10 w-full rounded-full border border-line bg-panel px-4 text-sm text-ink outline-none placeholder:text-muted focus-visible:border-accent ${className}`} />;
}

export function Tag({ tone, children }: { tone: "ai" | "code" | "human" | "good" | "bad" | "neutral"; children: ReactNode }) {
  const t = {
    ai: "bg-ai-soft text-ai",
    code: "bg-object-2 text-ink",
    human: "bg-human-soft text-human",
    good: "bg-good-soft text-good",
    bad: "bg-bad-soft text-bad",
    neutral: "bg-object-2 text-body",
  }[tone];
  return <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${t}`}>{children}</span>;
}

/** Small line icons, drawn once here so every icon has the same weight. */
const PATHS = {
  steps: "M5 6h14M5 12h9M5 18h5M17 15l3 3-3 3",
  rules: "M4 7h10M18 7h2M4 17h4M12 17h8M14 4v6M8 14v6",
  model: "M12 3l1.8 4.6L18.5 9l-4.7 1.6L12 15l-1.8-4.4L5.5 9l4.7-1.4zM18 15l.8 2.2L21 18l-2.2.8L18 21l-.8-2.2L15 18l2.2-.8z",
  close: "M6 6l12 12M18 6L6 18",
  chevron: "M6 9l6 6 6-6",
  spark: "M12 4l1.6 4.4L18 10l-4.4 1.6L12 16l-1.6-4.4L6 10l4.4-1.6z",
};
export function Icon({ name, className = "h-5 w-5" }: { name: keyof typeof PATHS; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d={PATHS[name]} />
    </svg>
  );
}

export const DECISION: Record<string, { label: string; tone: "good" | "bad" | "human" | "neutral" | "ai" }> = {
  quote: { label: "Fee quoted", tone: "good" },
  approval: { label: "Asked the owner", tone: "human" },
  decline: { label: "Declined", tone: "bad" },
  ask_info: { label: "Asked for details", tone: "neutral" },
  service_animal: { label: "Service animal, no fee", tone: "good" },
  off_topic: { label: "Passed to the team", tone: "neutral" },
  handoff: { label: "Handed to a person", tone: "bad" },
};

export const usd = (n: number) => (n === 0 ? "$0" : n < 0.01 ? `$${n.toFixed(4)}` : `$${n.toFixed(2)}`);
export const secs = (ms: number) => `${(ms / 1000).toFixed(1)}s`;
