"use client";
import { useMemo, useState } from "react";
import type { DemoState } from "@/server/state";
import type { ChatResult } from "@/server/agent";
import type { PetPolicy } from "@/agent/policy";
import { Settings } from "./Settings";
import { Chat, type Msg } from "./Chat";
import { Trace } from "./Trace";
import { ModelPicker } from "./ModelPicker";

async function post<T>(url: string, body: unknown): Promise<T> {
  const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error ?? "Something went wrong.");
  return j as T;
}

const shortName = (name: string) => name.split(" ")[0];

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
  const pickClient = (id: string) => {
    setClientId(id);
    setSelected(null);
  };

  async function send(text: string) {
    const id = crypto.randomUUID();
    const msg: Msg = { id, text, nights, model, pending: true, policyVersion: policies[clientId].version, at: Date.now() };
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
    <div className="flex min-h-dvh flex-col p-2 sm:p-3 xl:h-dvh">
      <header className="rise relative z-20 flex shrink-0 flex-col gap-4 px-3 pb-4 pt-3 sm:px-5 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
        <div className="min-w-0">
          <h1 className="text-[1.6rem] font-semibold leading-[1.04] sm:text-[2.6rem] sm:leading-[1.02]">
            Same message, different client. <span className="text-accent sm:block">Different answer.</span>
          </h1>
          <p className="mt-3 max-w-xl text-base leading-relaxed text-ink">
            Pet rules live in the database. Code decides every price; the AI only reads the guest and writes the reply.
          </p>
        </div>
        <ModelPicker models={initial.models} value={model} bestValue={initial.bestValue} onChange={setModel} />
      </header>

      <div className="grid flex-1 grid-cols-1 gap-2 sm:gap-3 lg:grid-cols-[330px_minmax(0,1fr)] xl:min-h-0 xl:grid-cols-[330px_minmax(0,1fr)_380px]">
        <aside className="rise rise-1 scroll-soft order-2 rounded-panel bg-panel p-5 lg:order-1 xl:overflow-y-auto">
          <Settings key={clientId} clients={initial.clients} clientId={clientId} onClient={pickClient} policy={policies[clientId]} onSave={saveSettings} />
        </aside>

        <main className="rise rise-2 order-1 flex min-w-0 flex-col rounded-panel bg-panel p-3 sm:p-4 lg:order-2 xl:min-h-0">
          <div className="mb-3 flex gap-1 overflow-x-auto rounded-full bg-object p-1 lg:hidden" role="radiogroup" aria-label="Client">
            {initial.clients.map((c) => (
              <button
                key={c.id}
                role="radio"
                aria-checked={c.id === clientId}
                onClick={() => pickClient(c.id)}
                className={`flex-1 shrink-0 rounded-full px-3 py-2 text-sm font-medium transition-colors ${c.id === clientId ? "bg-ink text-white" : "text-ink hover:bg-object-2"}`}
              >
                {shortName(c.name)}
              </button>
            ))}
          </div>
          <Chat
            client={client}
            booking={{ ...booking, nights }}
            onNights={(n) => setNightsOverride((o) => ({ ...o, [clientId]: n }))}
            msgs={msgs}
            selectedId={selectedMsg?.id ?? null}
            onSelect={setSelected}
            onSend={send}
            onAnswer={answer}
            templates={initial.templates}
            models={initial.models}
          />
        </main>

        <section className="rise rise-3 scroll-soft order-3 rounded-panel bg-night p-5 text-white lg:col-span-2 xl:col-span-1 xl:overflow-y-auto">
          <Trace msg={selectedMsg} models={initial.models} />
        </section>
      </div>

      <footer className="flex shrink-0 flex-wrap items-center justify-between gap-x-6 gap-y-1 px-3 pb-1 pt-3 text-sm text-muted sm:px-5">
        <p>
          <span className="font-medium text-ink">Prototype by Leo Lopes</span> for a conversation with Extenteam. Not an Extenteam product; clients and bookings are made up.
        </p>
        <a className="font-medium text-accent-strong underline-offset-4 hover:underline" href="https://github.com/leoalopesAC/pet-fee-agent-prototype">
          Code on GitHub
        </a>
      </footer>
    </div>
  );
}
