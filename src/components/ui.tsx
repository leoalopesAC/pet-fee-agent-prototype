"use client";
import type { ButtonHTMLAttributes, ReactNode } from "react";

export function Button({ variant = "primary", className = "", ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "soft" | "ghost" | "danger" }) {
  const v = {
    primary: "bg-accent text-white hover:bg-accent-strong",
    soft: "bg-tone-2 text-ink hover:bg-tone-3",
    ghost: "text-accent hover:bg-accent-soft",
    danger: "bg-bad-soft text-bad hover:bg-[#fbd0ca]",
  }[variant];
  return (
    <button
      {...p}
      className={`inline-flex items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-[background-color,transform] duration-150 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 ${v} ${className}`}
    />
  );
}

/** A small coloured tag: what kind of step, or what decision. */
export function Tag({ tone, children }: { tone: "ai" | "code" | "human" | "good" | "bad" | "neutral"; children: ReactNode }) {
  const t = {
    ai: "bg-ai-soft text-ai",
    code: "bg-code-soft text-code",
    human: "bg-human-soft text-human",
    good: "bg-good-soft text-good",
    bad: "bg-bad-soft text-bad",
    neutral: "bg-tone-2 text-body",
  }[tone];
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${t}`}>{children}</span>;
}

export const DECISION: Record<string, { label: string; tone: "good" | "bad" | "human" | "neutral" | "ai" }> = {
  quote: { label: "Fee quoted", tone: "good" },
  approval: { label: "Asked the manager", tone: "human" },
  decline: { label: "Declined", tone: "bad" },
  ask_info: { label: "Asked for details", tone: "neutral" },
  service_animal: { label: "Service animal, no fee", tone: "good" },
  off_topic: { label: "Handed to the team", tone: "neutral" },
  handoff: { label: "Handed to a person", tone: "bad" },
};

export const usd = (n: number) => (n < 0.01 ? `$${n.toFixed(4)}` : `$${n.toFixed(3)}`);
export const secs = (ms: number) => `${(ms / 1000).toFixed(1)}s`;
