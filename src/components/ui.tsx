"use client";
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from "react";

/** Every control is a pill. Every panel is rounded-panel; every object inside one is rounded-object. */

export function Button({ variant = "primary", className = "", ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "soft" | "ghost" | "danger" | "night" }) {
  const v = {
    primary: "bg-accent text-white hover:bg-accent-strong",
    soft: "bg-object-2 text-ink hover:bg-[#dce3ee]",
    ghost: "text-accent hover:bg-accent-soft",
    danger: "bg-bad-soft text-bad hover:bg-[#fbd0ca]",
    night: "bg-night-object-2 text-white hover:bg-[#313c58]",
  }[variant];
  return (
    <button
      {...p}
      className={`inline-flex items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-[background-color,transform,opacity] duration-150 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-45 ${v} ${className}`}
    />
  );
}

/** A filled pill field: no outline box, a clear focus ring. */
export function Field({ className = "", ...p }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...p} className={`w-full rounded-full bg-object px-4 py-2.5 text-sm text-ink outline-none placeholder:text-muted focus-visible:outline-2 focus-visible:outline-accent ${className}`} />;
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
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${t}`}>{children}</span>;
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
