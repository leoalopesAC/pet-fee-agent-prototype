"use client";
import { useEffect, useRef, useState } from "react";
import type { DemoState } from "@/server/state";
import type { ChatResult } from "@/server/agent";
import { Button, DECISION, Field, Tag, secs, usd } from "./ui";

export type Msg = {
  id: string;
  text: string;
  nights: number;
  model: string;
  policyVersion: number;
  at: number;
  pending: boolean;
  resuming?: boolean;
  result?: ChatResult;
  final?: string; // the reply sent after the owner answered
  error?: string;
};

type Booking = DemoState["bookings"][number];
type Answer = { action: "approve" | "counter" | "decline"; amount?: number; note?: string };

const fmt = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });
const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00`) + n * 86_400_000).toISOString().slice(0, 10);

export function Chat(props: {
  client: DemoState["clients"][number];
  booking: Booking;
  onNights: (n: number) => void;
  msgs: Msg[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onSend: (text: string) => void;
  onAnswer: (id: string, runId: string, a: Answer) => void;
  templates: DemoState["templates"];
  models: DemoState["models"];
}) {
  const [text, setText] = useState("");
  const list = useRef<HTMLDivElement>(null);
  const busy = props.msgs.some((m) => m.pending);
  const { booking } = props;

  useEffect(() => {
    const el = list.current;
    if (el && props.msgs.length) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [props.msgs.length, props.msgs.at(-1)?.pending, props.msgs.at(-1)?.final, props.msgs.at(-1)?.result?.waiting]);

  function submit(t: string) {
    const v = t.trim();
    if (!v || busy) return;
    props.onSend(v);
    setText("");
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* The booking: the one place nights come from. */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-object bg-object px-4 py-3.5 sm:px-5">
        <div className="min-w-0">
          <h2 className="truncate text-xl font-semibold">{booking.guestName}</h2>
          <p className="truncate text-sm text-muted" title={`Booking ${booking.id}`}>
            {booking.unit} · {booking.channel}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <p className="text-right font-semibold text-ink tnum">
            {fmt(booking.checkIn)} – {fmt(addDays(booking.checkIn, booking.nights))}
          </p>
          <div className="flex items-center gap-1 rounded-full bg-panel p-1" role="group" aria-label="Nights in this booking">
            <button aria-label="One night fewer" onClick={() => props.onNights(Math.max(1, booking.nights - 1))} className="grid h-8 w-8 place-items-center rounded-full text-lg text-ink transition-[background-color,transform] hover:bg-object active:scale-90">−</button>
            <span className="min-w-[4.5rem] text-center text-sm font-semibold text-ink tnum">{booking.nights} nights</span>
            <button aria-label="One night more" onClick={() => props.onNights(Math.min(30, booking.nights + 1))} className="grid h-8 w-8 place-items-center rounded-full text-lg text-ink transition-[background-color,transform] hover:bg-object active:scale-90">+</button>
          </div>
        </div>
      </div>

      <div ref={list} className="scroll-soft -mx-1 mt-3 flex min-h-[220px] flex-1 flex-col gap-3 overflow-y-auto px-1 py-1 xl:min-h-0" aria-live="polite">
        {props.msgs.length === 0 && (
          <div className="m-auto w-full max-w-md px-4 py-6">
            <p className="text-2xl font-semibold leading-tight tracking-tight text-ink">You are {booking.guestName.split(" ")[0]}, the guest.</p>
            <ul className="mt-4 flex flex-col gap-2 text-base text-ink">
              <li>→ Pick a test message below, or write your own.</li>
              <li>→ Switch client and send the same message again.</li>
              <li>→ Change a pet rule and watch the answer follow.</li>
              <li>→ Claim the wrong nights: the fee still uses the booking.</li>
            </ul>
          </div>
        )}
        {props.msgs.map((m) => (
          <Exchange key={m.id} m={m} selected={m.id === props.selectedId} onSelect={() => props.onSelect(m.id)} onAnswer={props.onAnswer} onResend={() => submit(m.text)} models={props.models} busy={busy} />
        ))}
      </div>

      <div className="mt-3 shrink-0 rounded-object bg-object p-3">
        <p className="px-1 pb-2 text-sm font-medium text-ink">Test messages <span className="font-normal text-muted">· scroll for more</span></p>
        <div className="scroll-soft -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-2">
          {props.templates.map((t) => (
            <button
              key={t.label}
              disabled={busy}
              onClick={() => submit(t.text)}
              title={t.text}
              className="shrink-0 rounded-full bg-panel px-3 py-1.5 text-sm text-ink transition-[background-color,color,transform] hover:bg-accent-soft hover:text-accent active:scale-95 disabled:opacity-45"
            >
              {t.label}
            </button>
          ))}
        </div>
        <form
          className="mt-3 flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            submit(text);
          }}
        >
          <label htmlFor="msg" className="sr-only">Guest message</label>
          <input
            id="msg"
            value={text}
            maxLength={600}
            autoComplete="off"
            onChange={(e) => setText(e.target.value)}
            placeholder={`Message ${props.client.name} as ${booking.guestName.split(" ")[0]}…`}
            className="h-12 min-w-0 flex-1 rounded-full bg-panel px-5 text-base text-ink outline-none placeholder:text-muted focus-visible:outline-2 focus-visible:outline-accent"
          />
          <Button disabled={busy || !text.trim()} className="h-12 px-6 text-base">
            Send
          </Button>
        </form>
      </div>
    </div>
  );
}

function Exchange({ m, selected, onSelect, onAnswer, onResend, models, busy }: {
  m: Msg;
  selected: boolean;
  onSelect: () => void;
  onAnswer: (id: string, runId: string, a: Answer) => void;
  onResend: () => void;
  models: DemoState["models"];
  busy: boolean;
}) {
  const r = m.result;
  const d = r ? DECISION[r.decision] : null;
  const modelLabel = models.find((x) => x.id === m.model)?.label ?? m.model;
  const firstReply = r && (r.waiting || m.final) ? holdText(r) : r?.reply;

  return (
    <div className="flex flex-col gap-2">
      <div className="rise group flex items-center justify-end gap-2">
        <button onClick={onResend} disabled={busy} className="rounded-full px-3 py-1 text-sm font-medium text-accent opacity-0 transition-[opacity,background-color] hover:bg-accent-soft focus-visible:opacity-100 group-hover:opacity-100 disabled:hidden">
          Send again
        </button>
        <p className="max-w-[78%] rounded-object bg-accent px-4 py-2.5 text-[15px] leading-relaxed text-white">{m.text}</p>
      </div>

      {m.pending && (
        <div className="thinking flex w-fit items-center gap-1.5 rounded-object bg-object px-4 py-3.5" aria-label="Working">
          <span className="h-2 w-2 rounded-full bg-muted" />
          <span className="h-2 w-2 rounded-full bg-muted" />
          <span className="h-2 w-2 rounded-full bg-muted" />
        </div>
      )}

      {m.error && <p className="rise w-fit max-w-[85%] rounded-object bg-bad-soft px-4 py-2.5 text-sm text-bad">{m.error}</p>}

      {r && firstReply && <Reply text={firstReply} selected={selected && !m.final} onSelect={onSelect} meta={<>
        {d && <Tag tone={d.tone}>{d.label}{r.fee != null && r.decision !== "approval" ? ` · $${r.fee}` : ""}</Tag>}
        <span>{modelLabel} · {secs(r.latencyMs)} · {usd(r.usage.costUsd)} · rules v{r.policyVersion ?? m.policyVersion}, {m.nights} nights</span>
      </>} />}

      {r?.waiting && !m.final && <Approval msg={m} onAnswer={onAnswer} />}

      {m.final && r && <Reply text={m.final} selected={selected} onSelect={onSelect} meta={<Tag tone="human">After the owner answered{r.fee != null ? ` · $${r.fee}` : " · declined"}</Tag>} />}
    </div>
  );
}

function Reply({ text, selected, onSelect, meta }: { text: string; selected: boolean; onSelect: () => void; meta: React.ReactNode }) {
  return (
    <button
      onClick={onSelect}
      aria-pressed={selected}
      className={`rise w-fit max-w-[85%] rounded-object px-4 py-3 text-left transition-colors ${selected ? "bg-accent-soft" : "bg-object hover:bg-object-2"}`}
    >
      <p className="whitespace-pre-line text-[15px] leading-relaxed text-ink">{text}</p>
      <span className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
        {meta}
        {selected && <span className="font-medium text-accent">Steps shown behind the scenes →</span>}
      </span>
    </button>
  );
}

/** The holding message the guest got while the owner decides: the last draft written before the owner step. */
function holdText(r: ChatResult) {
  const at = r.steps.findIndex((s) => s.node === "ask_manager");
  const before = at === -1 ? r.steps : r.steps.slice(0, at);
  return [...before].reverse().find((s) => s.node === "write_reply")?.detail ?? r.reply;
}

function Approval({ msg, onAnswer }: { msg: Msg; onAnswer: (id: string, runId: string, a: Answer) => void }) {
  const w = msg.result!.waiting!;
  const [amount, setAmount] = useState<string>(w.proposedFee != null ? String(w.proposedFee) : "");
  const [note, setNote] = useState("");
  const busy = !!msg.resuming;
  const go = (action: Answer["action"]) => onAnswer(msg.id, msg.result!.runId, { action, amount: action === "counter" ? Number(amount) : undefined, note: note.trim() || undefined });

  return (
    <div className="rise ml-auto w-full max-w-md rounded-object bg-human-soft p-4 sm:p-5">
      <p className="text-sm font-medium text-human">The owner gets this on WhatsApp. You are the owner.</p>
      <p className="mt-1.5 text-lg font-semibold leading-snug text-ink">{w.summary}</p>
      <ul className="mt-2 flex flex-col gap-1 text-sm text-body">
        {w.reasons.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
      {w.breakdown && <p className="mt-1 text-sm text-body tnum">Standard fee: {w.breakdown}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button disabled={busy || w.proposedFee == null} onClick={() => go("approve")}>
          {w.proposedFee != null ? `Approve at $${w.proposedFee}` : "Approve"}
        </Button>
        <Button variant="danger" disabled={busy} onClick={() => go("decline")}>
          Decline
        </Button>
      </div>
      <div className="mt-3 flex gap-2">
        <label className="flex w-32 items-center rounded-full bg-panel px-4 focus-within:outline-2 focus-within:outline-accent">
          <span className="mr-1 text-muted">$</span>
          <input aria-label="Different fee" type="number" min={0} value={amount} onChange={(e) => setAmount(e.target.value)} className="h-10 w-full min-w-0 bg-transparent text-sm text-ink outline-none tnum" />
        </label>
        <Button variant="soft" className="bg-panel hover:bg-object" disabled={busy || amount === ""} onClick={() => go("counter")}>
          Approve at this fee
        </Button>
      </div>
      <Field aria-label="Note for the guest (optional)" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note for the guest (optional)" maxLength={300} className="mt-2 bg-panel" />
      {busy && <p className="mt-2 text-sm text-human">Sending your answer…</p>}
    </div>
  );
}
