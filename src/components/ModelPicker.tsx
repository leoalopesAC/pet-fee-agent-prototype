"use client";
import { useEffect, useRef, useState } from "react";
import type { DemoState } from "@/server/state";

type Model = DemoState["models"][number];

const FLOAT = "shadow-[0_24px_60px_-20px_rgba(17,25,43,0.35)]"; // taste-skill-ignore: a real floating menu, the one place a shadow belongs
const pct = (m: Model) => (m.score.passed != null && m.score.cases ? m.score.passed / m.score.cases : null);
const cost1k = (m: Model) => (m.score.costPer1k == null ? "–" : m.score.costPer1k < 1 ? `$${m.score.costPer1k.toFixed(2)}` : `$${m.score.costPer1k.toFixed(1)}`);

/**
 * The model menu shows what the tests found for each model, so choosing one is an informed choice:
 * pass rate on the test suite, cost per 1,000 guest messages, and average time per message.
 */
export function ModelPicker({ models, value, bestValue, onChange }: { models: Model[]; value: string; bestValue: string; onChange: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const current = models.find((m) => m.id === value)!;
  const cases = models.find((m) => m.score.cases)?.score.cases ?? 0;

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <div ref={box} className="relative w-full shrink-0 sm:w-auto">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className="flex w-full items-center gap-3 rounded-full bg-panel py-2 pl-5 pr-2 text-left transition-[background-color,transform] hover:bg-object active:scale-[0.99] sm:w-auto"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-xs text-muted">
            AI model
            <span className="sm:hidden tnum"> · {current.score.passed ?? "–"}/{current.score.cases ?? "–"} tests · {cost1k(current)} per 1k</span>
          </span>
          <span className="block truncate font-semibold text-ink">
            {current.label}
            {value === bestValue && <span className="font-normal text-accent"> · best value</span>}
          </span>
        </span>
        <span className="hidden rounded-full bg-object px-3 py-1.5 text-sm text-ink tnum sm:inline">
          {current.score.passed ?? "–"}/{current.score.cases ?? "–"} tests · {cost1k(current)} per 1k
        </span>
        <span aria-hidden className={`grid h-8 w-8 place-items-center rounded-full bg-accent text-white transition-transform ${open ? "rotate-180" : ""}`}>
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <path d="M2.5 4.5 6 8l3.5-3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </button>

      {open && (
        <div role="dialog" aria-label="Choose an AI model" className={`pop absolute right-0 top-[calc(100%+8px)] z-30 w-[min(640px,calc(100vw-1.5rem))] rounded-panel bg-panel p-3 ${FLOAT}`}>
          <div className="px-3 pb-3 pt-2">
            <p className="text-lg font-semibold text-ink">What each model scored on the {cases} test messages.</p>
            <p className="mt-1 text-sm text-body">
              Default: the highest score at the lowest cost. Cost is per 1,000 guest messages, as charged by OpenRouter.
            </p>
          </div>
          <div aria-hidden className="hidden grid-cols-[minmax(0,1fr)_120px_76px_56px] gap-x-4 px-3 pb-1 text-xs text-muted sm:grid">
            <span>Model</span>
            <span className="text-right">Tests passed</span>
            <span className="text-right">Per 1k msgs</span>
            <span className="text-right">Speed</span>
          </div>
          <ul className="flex flex-col gap-1">
            {[...models]
              .sort((a, b) => (pct(b) ?? -1) - (pct(a) ?? -1) || (a.score.costPer1k ?? 1e9) - (b.score.costPer1k ?? 1e9))
              .map((m) => {
                const on = m.id === value;
                const p = pct(m);
                return (
                  <li key={m.id}>
                    <button
                      onClick={() => {
                        onChange(m.id);
                        setOpen(false);
                      }}
                      className={`grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 rounded-object px-3 py-3 text-left transition-colors sm:grid-cols-[minmax(0,1fr)_120px_76px_56px] ${on ? "bg-accent-soft" : "hover:bg-object"}`}
                    >
                      <span className="min-w-0">
                        <span className="block font-semibold text-ink">
                          {m.label}
                          {m.id === bestValue && <span className="ml-2 rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-white">Best value</span>}
                        </span>
                        <span className="block truncate text-sm text-muted">{m.lab} · {m.role}</span>
                      </span>
                      <span className="flex items-center gap-2" title={`${m.score.passed} of ${m.score.cases} tests passed`}>
                        <span className="h-2 flex-1 overflow-hidden rounded-full bg-object-2">
                          <span className={`block h-full rounded-full ${p === 1 ? "bg-good" : p != null && p >= 0.9 ? "bg-human-bright" : "bg-bad"}`} style={{ width: `${(p ?? 0) * 100}%` }} />
                        </span>
                        <span className="w-12 text-right text-sm font-semibold text-ink tnum">{p == null ? "–" : `${m.score.passed}/${m.score.cases}`}</span>
                      </span>
                      <span className="hidden text-right text-sm text-ink tnum sm:block">{cost1k(m)}</span>
                      <span className="hidden text-right text-sm text-muted tnum sm:block">{m.score.avgSeconds ? `${m.score.avgSeconds.toFixed(1)}s` : "–"}</span>
                    </button>
                  </li>
                );
              })}
          </ul>
          <p className="px-3 pb-1 pt-3 text-xs text-muted">From the latest test batch every model finished. Speed is the average time per message.</p>
        </div>
      )}
    </div>
  );
}
