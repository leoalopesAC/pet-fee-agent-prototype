"use client";
import { useMemo, useState } from "react";
import type { DemoState } from "@/server/state";
import type { ChatResult } from "@/server/agent";
import type { PetPolicy } from "@/agent/policy";
import { Settings } from "./Settings";
import { Chat, type Msg } from "./Chat";
import { Trace } from "./Trace";

async function post<T>(url: string, body: unknown): Promise<T> {
  const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error ?? "Something went wrong.");
  return j as T;
}

export function Demo({ initial }: { initial: DemoState }) {
  const [clientId, setClientId] = useState(initial.clients[0].id);
  const [policies, setPolicies] = useState(initial.policies);
  const [model, setModel] = useState(initial.defaultModel);
  const [threads, setThreads] = useState<Record<string, Msg[]>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [nightsOverride, setNightsOverride] = useState<Record<string, number>>({});

  const client = initial.clients.find((c) => c.id === clientId)!;
  const booking = initial.bookings.find((b) => b.clientId === clientId)!;
  const nights = nightsOverride[clientId] ?? booking.nights;
  const msgs = threads[clientId] ?? [];
  const selectedMsg = useMemo(() => msgs.find((m) => m.id === selected) ?? [...msgs].reverse().find((m) => m.result || m.pending) ?? null, [msgs, selected]);

  const patch = (id: string, f: (m: Msg) => Msg) => setThreads((t) => ({ ...t, [clientId]: (t[clientId] ?? []).map((m) => (m.id === id ? f(m) : m)) }));

  async function send(text: string) {
    const id = crypto.randomUUID();
    const p = policies[clientId];
    const msg: Msg = { id, text, nights, model, pending: true, policyVersion: p.version, at: Date.now() };
    setThreads((t) => ({ ...t, [clientId]: [...(t[clientId] ?? []), msg] }));
    setSelected(id);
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
    const r = await post<{ policy: DemoState["policies"][string] }>("/api/settings", { clientId, patch: next, note });
    setPolicies((p) => ({ ...p, [clientId]: r.policy }));
  }

  return (
    <>
    <div className="flex min-h-screen flex-col xl:h-[calc(100vh-3.5rem)] xl:min-h-0">
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-x-8 gap-y-3 px-6 pb-4 pt-5 lg:px-8">
        <div className="max-w-4xl">
          <h1 className="text-3xl font-semibold leading-[1.05] sm:text-[2.4rem]">
            Same message, different client. <span className="text-accent">Different answer.</span>
          </h1>
          <p className="mt-2 max-w-3xl text-[15px] leading-relaxed text-body">
            Pet rules live in the database. Code decides every price; the AI only reads the guest and writes the reply. Change a rule, send the
            same message again, and watch the answer change.
          </p>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <label htmlFor="model" className="text-muted">AI model</label>
          <select
            id="model"
            value={model}
            onChange={(e) => setModel(e.target.value)}
            className="rounded-full bg-tone-2 px-4 py-2 font-medium text-ink outline-none hover:bg-tone-3 focus-visible:ring-2 focus-visible:ring-accent"
          >
            {initial.models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label} ({m.lab})
              </option>
            ))}
          </select>
        </div>
      </header>

      <div className="grid flex-1 grid-cols-1 lg:grid-cols-[320px_minmax(0,1fr)] xl:min-h-0 xl:grid-cols-[340px_minmax(0,1fr)_400px]">
        <aside className="order-2 bg-tone-1 px-6 py-6 lg:order-1 lg:px-7 xl:overflow-y-auto">
          <Settings
            key={clientId}
            clients={initial.clients}
            clientId={clientId}
            onClient={(id) => {
              setClientId(id);
              setSelected(null);
            }}
            policy={policies[clientId]}
            onSave={saveSettings}
          />
        </aside>

        <main className="order-1 flex min-w-0 flex-col px-6 py-6 lg:sticky lg:top-0 lg:order-2 lg:h-screen lg:px-8 xl:static xl:h-auto xl:min-h-0 xl:overflow-hidden xl:py-5">
          <div className="mb-4 flex gap-1 overflow-x-auto rounded-full bg-tone-2 p-1 lg:hidden" role="radiogroup" aria-label="Client">
            {initial.clients.map((c) => (
              <button
                key={c.id}
                role="radio"
                aria-checked={c.id === clientId}
                onClick={() => {
                  setClientId(c.id);
                  setSelected(null);
                }}
                className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${c.id === clientId ? "bg-ink text-white" : "text-ink"}`}
              >
                {c.name.split(" ")[0] === "Pine" ? "Pine & Harbor" : c.name.split(" ").slice(0, 2).join(" ")}
              </button>
            ))}
          </div>
          <Chat
            client={client}
            booking={{ ...booking, nights }}
            onNights={(n) => setNightsOverride((o) => ({ ...o, [clientId]: n }))}
            policyVersion={policies[clientId].version}
            msgs={msgs}
            selectedId={selectedMsg?.id ?? null}
            onSelect={setSelected}
            onSend={send}
            onAnswer={answer}
            templates={initial.templates}
            models={initial.models}
          />
        </main>

        <section className="order-3 bg-tone-2 px-6 py-6 lg:col-span-2 xl:col-span-1 xl:overflow-y-auto">
          <Trace msg={selectedMsg} models={initial.models} />
        </section>
      </div>
    </div>

      <footer className="flex flex-wrap items-center justify-between gap-3 bg-ink px-6 py-4 text-sm text-white/80 lg:px-8 xl:h-14 xl:py-0">
        <p>
          <span className="font-semibold text-white">Prototype by Leo Lopes.</span> Built for a conversation with Extenteam; not an Extenteam product. Demo
          clients and bookings are made up.
        </p>
        <a className="font-medium text-white underline-offset-4 hover:underline" href="https://github.com/leoalopesAC/pet-fee-agent-prototype">
          Code on GitHub
        </a>
      </footer>
    </>
  );
}
