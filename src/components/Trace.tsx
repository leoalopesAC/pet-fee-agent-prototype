"use client";
import type { DemoState } from "@/server/state";
import type { Step } from "@/agent/graph";
import type { Check, Decision, Understanding } from "@/agent/policy";
import type { Msg } from "./Chat";
import { Tag, secs, usd } from "./ui";

const KIND = {
  ai: { label: "AI", tone: "ai" as const },
  code: { label: "Code", tone: "code" as const },
  human: { label: "Person", tone: "human" as const },
};

export function Trace({ msg, models }: { msg: Msg | null; models: DemoState["models"] }) {
  const r = msg?.result;
  return (
    <div>
      <h2 className="text-xl font-semibold">What happened.</h2>
      <p className="mt-1 text-sm text-muted">Every step for the selected reply, and who did it: the AI, code, or a person.</p>

      {!msg && <p className="mt-6 rounded-2xl bg-white px-4 py-5 text-sm text-body">Send a message to see each step here.</p>}

      {msg?.pending && (
        <ol className="mt-5 flex flex-col gap-2">
          {["Read the message", "Read the client's settings", "Decide", "Write the reply", "Check the reply"].map((t, i) => (
            <li key={t} className="thinking rounded-2xl bg-white px-4 py-3 text-sm text-muted" style={{ opacity: 1 - i * 0.12 }}>
              {t}
              <span className="ml-1">·</span>
              <span>·</span>
              <span>·</span>
            </li>
          ))}
        </ol>
      )}

      {r && (
        <>
          <div className="mt-5 grid grid-cols-3 gap-2 text-center">
            <Stat value={secs(r.latencyMs)} label="Time" />
            <Stat value={usd(r.usage.costUsd)} label={`${r.usage.calls} AI calls`} />
            <Stat value={(r.usage.inputTokens + r.usage.outputTokens).toLocaleString()} label="Tokens" />
          </div>
          <p className="mt-2 text-xs text-muted">Model: {models.find((m) => m.id === r.model)?.label ?? r.model}. Cost is what OpenRouter charged.</p>
          <ol className="mt-4 flex flex-col gap-2">
            {r.steps.map((s, i) => (
              <StepCard key={i} s={s} />
            ))}
          </ol>
        </>
      )}
    </div>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-2xl bg-white px-2 py-3">
      <p className="text-lg font-semibold text-ink tnum">{value}</p>
      <p className="text-xs text-muted">{label}</p>
    </div>
  );
}

function StepCard({ s }: { s: Step }) {
  const k = KIND[s.kind];
  const blocked = s.ok === false;
  return (
    <li className={`rise rounded-2xl px-4 py-3 ${blocked ? "bg-bad-soft" : "bg-white"}`}>
      <div className="flex items-center gap-2">
        <Tag tone={k.tone}>{k.label}</Tag>
        <span className="flex-1 font-semibold text-ink">{s.title}</span>
        {s.ms > 0 && <span className="text-xs text-muted tnum">{secs(s.ms)}</span>}
      </div>
      {s.node === "understand" && s.data ? (
        <Understood u={s.data as Understanding} summary={s.detail} />
      ) : s.node === "decide" && s.data ? (
        <Decided d={s.data as Decision} detail={s.detail} />
      ) : (
        <p className={`mt-1.5 whitespace-pre-line text-sm leading-relaxed ${s.node === "write_reply" ? "text-ink" : "text-body"}`}>
          {s.node === "write_reply" ? `“${s.detail}”` : s.detail}
        </p>
      )}
    </li>
  );
}

function Understood({ u, summary }: { u: Understanding; summary: string }) {
  const rows: [string, string][] = [
    ["Topic", u.route === "pet_fee" ? "Pet fee" : "Something else"],
    ["Animals", u.animals.length ? u.animals.map((a) => `${a.count ?? "?"} ${a.species}${a.role !== "pet" ? ` (${a.role.replace("_", " ")})` : ""}${a.weight_lb ? `, ${a.weight_lb} lb` : ""}`).join(", ") : "none mentioned"],
    ["Asks for a discount", u.asks_for_discount ? "yes" : "no"],
    ["Nights the guest said", u.claimed_nights != null ? String(u.claimed_nights) : "not said"],
    ["Pay outside the platform", u.off_platform_payment ? "yes" : "no"],
    ["Manipulation attempt", u.manipulation_attempt ? "yes" : "no"],
    ["Language", u.language],
  ];
  return (
    <div className="mt-1.5 text-sm">
      <p className="text-body">{summary.split(" Animals:")[0]}</p>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted">{k}</dt>
            <dd className={`text-ink ${v === "yes" && k !== "Asks for a discount" ? "font-semibold text-bad" : ""}`}>{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function Decided({ d, detail }: { d: Decision; detail: string }) {
  return (
    <div className="mt-1.5 text-sm">
      <ul className="flex flex-col gap-1">
        {d.checks.map((c: Check) => (
          <li key={c.label} className="flex gap-2">
            <span aria-hidden className={`mt-[3px] grid h-4 w-4 shrink-0 place-items-center rounded-full text-[10px] font-bold text-white ${c.ok ? "bg-good" : "bg-bad"}`}>
              {c.ok ? "✓" : "!"}
            </span>
            <span className="text-body">
              <span className="sr-only">{c.ok ? "Passed: " : "Flag: "}</span>
              {c.label}
              {c.detail ? <span className="text-muted"> ({c.detail})</span> : null}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-2 font-medium text-ink">{detail}</p>
    </div>
  );
}
