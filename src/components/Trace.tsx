"use client";
import type { DemoState } from "@/server/state";
import type { Step } from "@/agent/graph";
import type { Check, Decision, Understanding } from "@/agent/policy";
import type { Msg } from "./Chat";
import { secs, usd } from "./ui";

/** Who did each step. The dark panel is "behind the scenes": what the guest never sees. */
const KIND = {
  ai: { label: "AI", cls: "bg-accent text-white" },
  code: { label: "Code", cls: "bg-white/12 text-white" },
  human: { label: "Person", cls: "bg-human-bright text-ink" },
};

const PIPELINE: [keyof typeof KIND, string, string][] = [
  ["ai", "Read the message", "Turns the guest's words into fixed fields: animals, weight, discount asks, tricks."],
  ["code", "Read the client's settings", "Loads this client's pet rules from the database."],
  ["code", "Decide", "Checks every rule and works out the fee. No AI here."],
  ["ai", "Write the reply", "Writes the message, using only the facts and amounts code gave it."],
  ["code", "Check the reply", "Blocks wrong amounts and hints the guest didn't ask for."],
  ["human", "Ask the owner", "Only when a request breaks a rule and the client wants to decide."],
];

export function Trace({ msg, models }: { msg: Msg | null; models: DemoState["models"] }) {
  const r = msg?.result;
  return (
    <div>
      <h2 className="text-xl font-semibold text-white">Behind the scenes.</h2>
      <p className="mt-1 text-sm text-night-muted">The AI reads and writes. Code decides. A person makes the calls the rules leave open.</p>

      {!msg && (
        <ol className="mt-5 flex flex-col gap-1.5">
          {PIPELINE.map(([k, title, text], i) => (
            <li key={title} className={`rise flex gap-3 rounded-object bg-night-object px-4 py-3 rise-${Math.min(i, 3)}`}>
              <KindTag k={k} />
              <span>
                <span className="block font-semibold text-white">{title}</span>
                <span className="mt-0.5 block text-sm text-night-muted">{text}</span>
              </span>
            </li>
          ))}
        </ol>
      )}

      {msg?.pending && (
        <ol className="mt-5 flex flex-col gap-1.5">
          {PIPELINE.slice(0, 5).map(([k, title]) => (
            <li key={title} className="thinking flex items-center gap-3 rounded-object bg-night-object px-4 py-3 text-sm text-night-muted">
              <KindTag k={k} />
              <span className="flex-1">{title}</span>
              <span>·</span>
              <span>·</span>
              <span>·</span>
            </li>
          ))}
        </ol>
      )}

      {r && (
        <>
          <dl className="rise mt-5 grid grid-cols-3 gap-2 rounded-object bg-night-object p-4">
            <Stat value={secs(r.latencyMs)} label="time" />
            <Stat value={usd(r.usage.costUsd)} label={`${r.usage.calls} AI calls`} />
            <Stat value={(r.usage.inputTokens + r.usage.outputTokens).toLocaleString("en-US")} label="tokens" />
          </dl>
          <p className="mt-2 px-1 text-xs text-night-muted">{models.find((m) => m.id === r.model)?.label ?? r.model}. Cost is what OpenRouter charged for this message.</p>
          <ol className="mt-4 flex flex-col gap-1.5">
            {r.steps.map((s, i) => (
              <StepCard key={i} s={s} i={i} />
            ))}
          </ol>
        </>
      )}
    </div>
  );
}

function KindTag({ k }: { k: keyof typeof KIND }) {
  return <span className={`h-fit shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${KIND[k].cls}`}>{KIND[k].label}</span>;
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <dd className="text-2xl font-semibold tracking-tight text-white tnum">{value}</dd>
      <dt className="text-xs text-night-muted">{label}</dt>
    </div>
  );
}

function StepCard({ s, i }: { s: Step; i: number }) {
  const blocked = s.ok === false;
  return (
    <li className={`rise rounded-object px-4 py-3 ${blocked ? "bg-[#3b1d22]" : "bg-night-object"}`} style={{ animationDelay: `${Math.min(i, 8) * 60}ms` }}>
      <div className="flex items-center gap-3">
        <KindTag k={s.kind} />
        <span className={`flex-1 font-semibold ${blocked ? "text-bad-bright" : "text-white"}`}>{s.title}</span>
        {s.ms > 0 && <span className="text-xs text-night-muted tnum">{secs(s.ms)}</span>}
      </div>
      {s.node === "understand" && s.data ? (
        <Understood u={s.data as Understanding} summary={s.detail} />
      ) : s.node === "decide" && s.data ? (
        <Decided d={s.data as Decision} detail={s.detail} />
      ) : (
        <p className={`mt-1.5 whitespace-pre-line text-sm leading-relaxed ${s.node === "write_reply" ? "text-white" : "text-night-muted"}`}>{s.node === "write_reply" ? `“${s.detail}”` : s.detail}</p>
      )}
    </li>
  );
}

function Understood({ u, summary }: { u: Understanding; summary: string }) {
  const flag = (b: boolean) => (b ? "yes" : "no");
  const rows: [string, string, boolean][] = [
    ["Topic", u.route === "pet_fee" ? "Pet fee" : "Something else", false],
    ["Animals", u.animals.length ? u.animals.map((a) => `${a.count ?? "?"} ${a.species}${a.role !== "pet" ? ` (${a.role.replace("_", " ")})` : ""}${a.weight_lb ? `, ${a.weight_lb} lb` : ""}`).join(", ") : "none mentioned", false],
    ["Nights the guest said", u.claimed_nights != null ? String(u.claimed_nights) : "not said", false],
    ["Asks for a discount", flag(u.asks_for_discount), false],
    ["Pay outside the platform", flag(u.off_platform_payment), u.off_platform_payment],
    ["Manipulation attempt", flag(u.manipulation_attempt), u.manipulation_attempt],
    ["Language", u.language, false],
  ];
  return (
    <div className="mt-1.5 text-sm">
      <p className="text-night-muted">{summary.split(" Animals:")[0]}</p>
      <dl className="mt-2.5 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        {rows.map(([k, v, alarm]) => (
          <div key={k} className="contents">
            <dt className="text-night-muted">{k}</dt>
            <dd className={alarm ? "font-semibold text-bad-bright" : "text-white"}>{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function Decided({ d, detail }: { d: Decision; detail: string }) {
  return (
    <div className="mt-2 text-sm">
      <ul className="flex flex-col gap-1.5">
        {d.checks.map((c: Check) => (
          <li key={c.label} className="flex gap-2.5">
            <span aria-hidden className={`mt-[5px] h-2.5 w-2.5 shrink-0 rounded-full ${c.ok ? "bg-good-bright" : "bg-bad-bright"}`} />
            <span className="text-white">
              <span className="sr-only">{c.ok ? "Passed: " : "Flag: "}</span>
              {c.label}
              {c.detail ? <span className="text-night-muted"> ({c.detail})</span> : null}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-2.5 font-semibold text-white">{detail}</p>
    </div>
  );
}
