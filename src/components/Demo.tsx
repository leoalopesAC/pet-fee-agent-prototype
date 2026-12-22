"use client";
import { useMemo, useRef, useState } from "react";
import type { DemoState } from "@/server/state";
import type { ChatResult } from "@/server/agent";
import type { PetPolicy } from "@/agent/policy";
import { Settings } from "./Settings";
import { Chat, type Msg } from "./Chat";
import { Trace } from "./Trace";
import { Models } from "./Models";
import { Icon } from "./ui";

async function post<T>(url: string, body: unknown): Promise<T> {
  const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error ?? "Something went wrong.");
  return j as T;
}

type Policy = DemoState["policies"][string];
type Panel = "trace" | "rules" | "models";

/** The tools on the rail. Each opens one panel; only one is open at a time. */
const TOOLS: { id: Panel; icon: "steps" | "rules" | "model"; short: string; title: string }[] = [
  { id: "trace", icon: "steps", short: "Steps", title: "How it was decided" },
  { id: "rules", icon: "rules", short: "Rules", title: "Pet rules" },
  { id: "models", icon: "model", short: "Model", title: "AI model" },
];

const FLOAT = "shadow-[0_24px_60px_-20px_rgba(17,25,43,0.35)]"; // taste-skill-ignore: the panel floats over the chat below 1280px

/** One line that says what a client allows, e.g. "Dogs, cats · $75 per pet". */
export function ruleLine(p: Policy) {
  if (!p.petsAllowed || p.allowedSpecies.length === 0) return "No pets";
  const species = p.allowedSpecies.map((s) => `${s}s`).join(", ");
  const fee = p.feeBasis === "per_night" ? `$${p.feePerPet} a night per pet` : `$${p.feePerPet} per pet`;
  return `${species[0].toUpperCase()}${species.slice(1)} · ${fee}`;
}

export function Demo({ initial }: { initial: DemoState }) {
  const [clientId, setClientId] = useState(initial.clients[0].id);
  const [policies, setPolicies] = useState(initial.policies);
  const [model, setModel] = useState(initial.defaultModel);
  const [threads, setThreads] = useState<Record<string, Msg[]>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [nightsOverride, setNightsOverride] = useState<Record<string, number>>({});
  const [panel, setPanel] = useState<Panel | null>(null);
  const autoOpened = useRef(false);

  const client = initial.clients.find((c) => c.id === clientId)!;
  const booking = initial.bookings.find((b) => b.clientId === clientId)!;
  const nights = nightsOverride[clientId] ?? booking.nights;
  const msgs = useMemo(() => threads[clientId] ?? [], [threads, clientId]);
  const selectedMsg = useMemo(() => msgs.find((m) => m.id === selected) ?? [...msgs].reverse().find((m) => m.result || m.pending) ?? null, [msgs, selected]);
  const modelInfo = initial.models.find((m) => m.id === model)!;

  const patch = (id: string, f: (m: Msg) => Msg) => setThreads((t) => ({ ...t, [clientId]: (t[clientId] ?? []).map((m) => (m.id === id ? f(m) : m)) }));
  const pickClient = (id: string) => {
    setClientId(id);
    setSelected(null);
  };
  const toggle = (p: Panel) => setPanel((cur) => (cur === p ? null : p));

  async function send(text: string) {
    const id = crypto.randomUUID();
    const msg: Msg = { id, text, nights, model, pending: true, policyVersion: policies[clientId].version, at: Date.now() };
    setThreads((t) => ({ ...t, [clientId]: [...(t[clientId] ?? []), msg] }));
    setSelected(id);
    // On a wide screen, open the steps the first time, so the "how" is shown without asking.
    if (!autoOpened.current && window.matchMedia("(min-width: 1280px)").matches) {
      autoOpened.current = true;
      setPanel((p) => p ?? "trace");
    }
    try {
      const result = await post<ChatResult>("/api/chat", { clientId, bookingId: booking.id, nights, message: text, model });
      patch(id, (m) => ({ ...m, pending: false, result }));
    } catch (e) {
      patch(id, (m) => ({ ...m, pending: false, error: e instanceof Error ? e.message : String(e) }));
    }
  }

  async function answer(id: string, runId: string, a: { action: "approve" | "counter" | "decline"; amount?: number; note?: string }) {
    patch(id, (m) => ({ ...m, resuming: true }));
    try {
      const result = await post<ChatResult>("/api/approve", { runId, ...a });
      patch(id, (m) => ({ ...m, resuming: false, result, final: result.reply }));
    } catch (e) {
      patch(id, (m) => ({ ...m, resuming: false, error: e instanceof Error ? e.message : String(e) }));
    }
  }

  async function saveSettings(next: Omit<PetPolicy, "clientId" | "clientName" | "version">, note: string) {
    const r = await post<{ policy: Policy }>("/api/settings", { clientId, patch: next, note });
    setPolicies((p) => ({ ...p, [clientId]: r.policy }));
  }

  const tool = TOOLS.find((t) => t.id === panel);

  return (
    <div className="flex min-h-dvh flex-col lg:h-dvh">
      <header className="flex shrink-0 items-center justify-between gap-x-6 gap-y-1 px-4 py-3 sm:px-6">
        <p className="text-sm">
          <span className="font-semibold text-ink">Pet fee agent</span>
          <span className="hidden text-muted sm:inline"> · a prototype by Leo Lopes for Extenteam</span>
        </p>
        <p className="flex items-center gap-5 text-sm">
          <span className="hidden text-muted md:inline">Clients and bookings are made up.</span>
          <a className="font-medium text-accent-strong underline-offset-4 hover:underline" href="https://github.com/leoalopesAC/pet-fee-agent-prototype">
            Code on GitHub
          </a>
        </p>
      </header>

      <div className="flex min-h-0 flex-1 gap-3 px-2 pb-2 sm:px-3 sm:pb-3">
        {/* Clients, like an inbox list. */}
        <aside className="rise hidden w-[272px] shrink-0 flex-col rounded-panel border border-line bg-panel p-3 lg:flex">
          <h2 className="px-3 pb-3 pt-2 text-xl font-semibold">Clients</h2>
          <ul className="flex flex-col gap-1" role="radiogroup" aria-label="Client">
            {initial.clients.map((c) => {
              const on = c.id === clientId;
              const count = threads[c.id]?.length ?? 0;
              return (
                <li key={c.id}>
                  <button
                    role="radio"
                    aria-checked={on}
                    onClick={() => pickClient(c.id)}
                    className={`w-full rounded-object px-3 py-3 text-left transition-[background-color,transform] active:scale-[0.99] ${on ? "bg-accent-soft" : "hover:bg-object"}`}
                  >
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate font-semibold text-ink">{c.name}</span>
                      {count > 0 && <span className="shrink-0 rounded-full bg-accent px-2 text-xs font-medium text-white tnum">{count}</span>}
                    </span>
                    <span className="mt-0.5 block text-sm text-ink tnum">{c.units} units</span>
                    <span className="block truncate text-sm text-muted">{ruleLine(policies[c.id])}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="mt-auto px-3 pb-2 text-sm leading-relaxed text-muted">
            Each client&apos;s pet rules are stored in the database.{" "}
            <button onClick={() => setPanel("rules")} className="font-medium text-accent-strong hover:underline">
              Edit the rules
            </button>
          </p>
        </aside>

        <main className="rise rise-1 flex min-w-0 flex-1 flex-col gap-3">
          {/* Below 1024px the list and the rail become two rows. */}
          <div className="flex flex-col gap-2 lg:hidden">
            <div className="flex gap-1 rounded-full border border-line bg-panel p-1" role="radiogroup" aria-label="Client">
              {initial.clients.map((c) => (
                <button
                  key={c.id}
                  role="radio"
                  aria-checked={c.id === clientId}
                  onClick={() => pickClient(c.id)}
                  className={`flex-1 rounded-full px-3 py-2 text-sm font-medium transition-colors ${c.id === clientId ? "bg-accent-soft text-accent-strong" : "text-ink hover:bg-object"}`}
                >
                  {c.name.split(" ")[0]}
                </button>
              ))}
            </div>
            <div className="flex gap-2 overflow-x-auto">
              {TOOLS.map((t) => (
                <button key={t.id} onClick={() => toggle(t.id)} className="flex h-10 shrink-0 items-center gap-2 rounded-full border border-line bg-panel px-4 text-sm font-medium text-ink hover:bg-object">
                  <Icon name={t.icon} className="h-4 w-4 text-accent" />
                  <span className="sm:hidden">{t.id === "models" ? modelInfo.label : t.short}</span>
                  <span className="hidden sm:inline">{t.title}</span>
                </button>
              ))}
            </div>
          </div>
          <Chat
            client={client}
            booking={{ ...booking, nights }}
            onNights={(n) => setNightsOverride((o) => ({ ...o, [clientId]: n }))}
            msgs={msgs}
            selectedId={selectedMsg?.id ?? null}
            onSelect={(id) => {
              setSelected(id);
              setPanel("trace");
            }}
            onSend={send}
            onAnswer={answer}
            templates={initial.templates}
            model={modelInfo}
            isBest={model === initial.bestValue}
            onModels={() => setPanel("models")}
          />
        </main>

        {panel && tool && (
          <>
            <div className="fixed inset-0 z-40 bg-ink/25 xl:hidden" onClick={() => setPanel(null)} aria-hidden />
            <section
              aria-label={tool.title}
              className={`slide fixed inset-2 z-50 flex flex-col rounded-panel border border-line bg-panel sm:left-auto sm:w-[420px] xl:static xl:z-auto xl:w-[400px] xl:shrink-0 xl:shadow-none ${FLOAT}`}
            >
              <div className="flex shrink-0 items-center justify-between gap-3 px-6 pb-2 pt-5">
                <h2 className="text-xl font-semibold">{tool.title}</h2>
                <button onClick={() => setPanel(null)} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-full text-muted transition-colors hover:bg-object hover:text-ink">
                  <Icon name="close" className="h-4 w-4" />
                </button>
              </div>
              <div className="scroll-soft min-h-0 flex-1 overflow-y-auto px-6 pb-6">
                {panel === "trace" && <Trace msg={selectedMsg} models={initial.models} />}
                {panel === "rules" && <Settings key={clientId} policy={policies[clientId]} onSave={saveSettings} />}
                {panel === "models" && (
                  <Models
                    models={initial.models}
                    value={model}
                    bestValue={initial.bestValue}
                    onChange={(id) => {
                      setModel(id);
                      if (!window.matchMedia("(min-width: 1280px)").matches) setPanel(null);
                    }}
                  />
                )}
              </div>
            </section>
          </>
        )}

        {/* The tool rail, like the icons on the right of their inbox. */}
        <nav aria-label="Tools" className="rise rise-2 hidden w-[76px] shrink-0 flex-col items-center gap-1 rounded-panel border border-line bg-panel py-3 lg:flex">
          {TOOLS.map((t) => {
            const on = panel === t.id;
            return (
              <button
                key={t.id}
                onClick={() => toggle(t.id)}
                aria-pressed={on}
                title={t.title}
                className={`flex w-[60px] flex-col items-center gap-1 rounded-object py-2.5 text-xs font-medium transition-colors ${on ? "bg-accent-soft text-accent-strong" : "text-body hover:bg-object"}`}
              >
                <Icon name={t.icon} />
                {t.short}
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
