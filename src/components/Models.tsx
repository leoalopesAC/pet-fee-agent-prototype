"use client";
import type { DemoState } from "@/server/state";
import { Tag } from "./ui";

type Model = DemoState["models"][number];

const pct = (m: Model) => (m.score.passed != null && m.score.cases ? m.score.passed / m.score.cases : null);
const cost1k = (m: Model) => (m.score.costPer1k == null ? "–" : m.score.costPer1k < 1 ? `$${m.score.costPer1k.toFixed(2)}` : `$${m.score.costPer1k.toFixed(1)}`);

/** What the tests found for each model, so switching is an informed choice. The default is computed from these numbers. */
export function Models({ models, value, bestValue, onChange }: { models: Model[]; value: string; bestValue: string; onChange: (id: string) => void }) {
  const cases = models.find((m) => m.score.cases)?.score.cases ?? 0;
  const sorted = [...models].sort((a, b) => (pct(b) ?? -1) - (pct(a) ?? -1) || (a.score.costPer1k ?? 1e9) - (b.score.costPer1k ?? 1e9));

  return (
    <div>
      <p className="text-sm leading-relaxed text-body">
        Every model answered the same {cases} test messages. The default is the highest score at the lowest cost. Pick another to compare its answers.
      </p>
      <ul className="mt-5 flex flex-col gap-2">
        {sorted.map((m) => {
          const on = m.id === value;
          const p = pct(m);
          return (
            <li key={m.id}>
              <button
                onClick={() => onChange(m.id)}
                aria-pressed={on}
                className={`w-full rounded-object border px-4 py-3.5 text-left transition-colors ${on ? "border-accent bg-accent-soft" : "border-line hover:bg-object"}`}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-ink">{m.label}</span>
                  {m.id === bestValue && <Tag tone="ai">Best value</Tag>}
                </span>
                <span className="block text-sm text-muted">{m.lab} · {m.role}</span>
                <span className="mt-3 flex items-center gap-3" title={`${m.score.passed} of ${m.score.cases} tests passed`}>
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-object-2">
                    <span className={`block h-full rounded-full ${p === 1 ? "bg-good" : p != null && p >= 0.9 ? "bg-human-bright" : "bg-bad"}`} style={{ width: `${(p ?? 0) * 100}%` }} />
                  </span>
                  <span className="text-sm font-semibold text-ink tnum">{p == null ? "–" : `${m.score.passed}/${m.score.cases}`}</span>
                </span>
                <span className="mt-1.5 flex gap-4 text-sm text-muted tnum">
                  <span>
                    <span className="font-medium text-ink">{cost1k(m)}</span> per 1,000 messages
                  </span>
                  <span>{m.score.avgSeconds ? `${m.score.avgSeconds.toFixed(1)}s each` : ""}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-xs leading-relaxed text-muted">From the newest test batch every model finished. Cost is what OpenRouter charged.</p>
    </div>
  );
}
