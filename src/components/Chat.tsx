"use client";
import { useEffect, useRef, useState } from "react";
import type { DemoState } from "@/server/state";
import type { ChatResult } from "@/server/agent";
import { Button, DECISION, Tag, secs, usd } from "./ui";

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
  final?: string; // the reply sent after the manager answered
  error?: string;
};

type Booking = DemoState["bookings"][number];

const fmt = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" });
const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00`) + n * 86_400_000).toISOString().slice(0, 10);

export function Chat(props: {
  client: DemoState["clients"][number];
  booking: Booking;
  onNights: (n: number) => void;
  policyVersion: number;
  msgs: Msg[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onSend: (text: string) => void;
  onAnswer: (id: string, runId: string, a: { action: "approve" | "counter" | "decline"; amount?: number; note?: string }) => void;
  templates: DemoState["templates"];
  models: DemoState["models"];
}) {
  const [text, setText] = useState("");
  const list = useRef<HTMLDivElement>(null);
  const busy = props.msgs.some((m) => m.pending);
  const { booking } = props;
  const checkOut = addDays(booking.checkIn, booking.nights);

  useEffect(() => {
    const el = list.current;
    if (el && props.msgs.length) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [props.msgs.length, props.msgs.at(-1)?.pending, props.msgs.at(-1)?.final]);

  function submit(t: string) {
    const v = t.trim();
    if (!v || busy) return;
    props.onSend(v);
    setText("");
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 rounded-3xl bg-ink px-5 py-4 text-white sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <div className="min-w-0">
            <h2 className="text-xl font-semibold text-white">{booking.guestName}</h2>
          </div>
          <div className="flex items-center gap-3">
            <p className="text-lg font-semibold tnum">
              {fmt(booking.checkIn)} → {fmt(checkOut)}
            </p>
            <div className="inline-flex items-center gap-1 rounded-full bg-white/10 p-1">
              <button aria-label="One night fewer" onClick={() => props.onNights(Math.max(1, booking.nights - 1))} className="h-7 w-7 rounded-full text-lg leading-none transition-colors hover:bg-white/15 active:scale-95">−</button>
              <span className="min-w-[4.75rem] text-center text-sm font-medium tnum">{booking.nights} nights</span>
              <button aria-label="One night more" onClick={() => props.onNights(Math.min(30, booking.nights + 1))} className="h-7 w-7 rounded-full text-lg leading-none transition-colors hover:bg-white/15 active:scale-95">+</button>
            </div>
          </div>
        </div>
        <p className="mt-1.5 text-sm text-white/70">
          {booking.unit} · {booking.id} on {booking.channel}. The fee uses these nights, not the ones the guest mentions.
        </p>
      </div>

      <div ref={list} className="-mx-2 mt-4 flex min-h-[120px] flex-1 flex-col gap-4 overflow-y-auto px-2 pb-2" aria-live="polite">
        {props.msgs.length === 0 && (
          <div className="grid flex-1 place-items-center rounded-3xl bg-tone-1 p-6 text-center">
            <div className="max-w-sm">
              <p className="text-lg font-semibold text-ink">Write as the guest, or pick a test message.</p>
              <p className="mt-1 text-sm text-muted">Then try the same one on another client, or after changing a rule.</p>
            </div>
          </div>
        )}
        {props.msgs.map((m) => (
          <Exchange key={m.id} m={m} selected={m.id === props.selectedId} onSelect={() => props.onSelect(m.id)} onAnswer={props.onAnswer} onResend={() => submit(m.text)} models={props.models} busy={busy} />
        ))}
      </div>

      <div className="mt-4 shrink-0">
        <p className="text-sm font-medium text-ink">Test messages</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {props.templates.map((t) => (
            <button
              key={t.label}
              disabled={busy}
              onClick={() => submit(t.text)}
              title={t.text}
              className="rounded-full bg-tone-2 px-3 py-1.5 text-sm text-ink transition-colors hover:bg-accent-soft hover:text-accent disabled:opacity-50"
            >
              {t.label}
            </button>
          ))}
        </div>
        <form
          className="mt-3 flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            submit(text);
          }}
        >
          <label htmlFor="msg" className="sr-only">Guest message</label>
          <textarea
            id="msg"
            rows={1}
            value={text}
            maxLength={600}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit(text);
              }
            }}
            placeholder={`Message ${props.client.name} as ${booking.guestName.split(" ")[0]}…`}
            className="max-h-40 min-h-[48px] flex-1 resize-y rounded-3xl bg-white px-5 py-3 text-base text-ink outline-none ring-1 ring-tone-3 focus:ring-2 focus:ring-accent"
          />
          <Button disabled={busy || !text.trim()} className="h-12 px-6 text-base">Send</Button>
        </form>
      </div>
    </div>
  );
}

function Exchange({ m, selected, onSelect, onAnswer, onResend, models, busy }: {
  m: Msg;
  selected: boolean;
  onSelect: () => void;
  onAnswer: (id: string, runId: string, a: { action: "approve" | "counter" | "decline"; amount?: number; note?: string }) => void;
  onResend: () => void;
  models: DemoState["models"];
  busy: boolean;
}) {
  const r = m.result;
  const d = r ? DECISION[r.decision] : null;
  const modelLabel = models.find((x) => x.id === m.model)?.label ?? m.model;
  const holdReply = r && (r.waiting || m.final) ? holdText(r) : null;

  return (
    <div className="rise flex flex-col gap-2">
      <div className="flex items-end justify-end gap-2">
        <button onClick={onResend} disabled={busy} className="mb-1 rounded-full px-2 py-1 text-xs font-medium text-accent transition-colors hover:bg-accent-soft disabled:hidden">
          Send again
        </button>
        <p className="max-w-[80%] rounded-3xl rounded-br-lg bg-accent px-4 py-2.5 text-[15px] leading-relaxed text-white">{m.text}</p>
      </div>

      {m.pending && (
        <div className="thinking flex w-fit items-center gap-1 rounded-3xl rounded-bl-lg bg-tone-1 px-4 py-3" aria-label="Working">
          <span className="h-2 w-2 rounded-full bg-muted" />
          <span className="h-2 w-2 rounded-full bg-muted" />
          <span className="h-2 w-2 rounded-full bg-muted" />
        </div>
      )}

      {m.error && <p className="w-fit max-w-[85%] rounded-3xl rounded-bl-lg bg-bad-soft px-4 py-2.5 text-sm text-bad">{m.error}</p>}

      {r && (
        <button
          onClick={onSelect}
          className={`w-fit max-w-[85%] rounded-3xl rounded-bl-lg px-4 py-3 text-left transition-colors ${selected ? "bg-tone-2 ring-2 ring-accent" : "bg-tone-1 hover:bg-tone-2"}`}
        >
          <p className="whitespace-pre-line text-[15px] leading-relaxed text-ink">{holdReply ?? r.reply}</p>
          <span className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted">
            {d && <Tag tone={d.tone}>{d.label}{r.fee != null && r.decision !== "approval" ? ` · $${r.fee}` : ""}</Tag>}
            <span>{modelLabel}</span>
            <span>·</span>
            <span className="tnum">{secs(r.latencyMs)}</span>
            <span>·</span>
            <span className="tnum">{usd(r.usage.costUsd)}</span>
            <span>·</span>
            <span>rules v{r.policyVersion ?? m.policyVersion}, {m.nights} nights</span>
          </span>
        </button>
      )}

      {r?.waiting && !m.final && <Approval msg={m} onAnswer={onAnswer} />}

      {m.final && r && (
        <button onClick={onSelect} className={`rise w-fit max-w-[85%] rounded-3xl rounded-bl-lg px-4 py-3 text-left ${selected ? "bg-tone-2 ring-2 ring-accent" : "bg-tone-1 hover:bg-tone-2"}`}>
          <p className="whitespace-pre-line text-[15px] leading-relaxed text-ink">{m.final}</p>
          <span className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted">
            <Tag tone="human">After the manager answered{r.fee != null ? ` · $${r.fee}` : " · declined"}</Tag>
          </span>
        </button>
      )}
    </div>
  );
}

/** The first message the guest got while waiting for the manager (the graph sent it before pausing). */
function holdText(r: ChatResult) {
  // the hold reply is the last draft written before the manager step
  const managerAt = r.steps.findIndex((s) => s.node === "ask_manager");
  const before = managerAt === -1 ? r.steps : r.steps.slice(0, managerAt);
  const lastDraft = [...before].reverse().find((s) => s.node === "write_reply");
  return lastDraft?.detail ?? null;
}

function Approval({ msg, onAnswer }: { msg: Msg; onAnswer: (id: string, runId: string, a: { action: "approve" | "counter" | "decline"; amount?: number; note?: string }) => void }) {
  const w = msg.result!.waiting!;
  const [amount, setAmount] = useState<string>(w.proposedFee != null ? String(w.proposedFee) : "");
  const [note, setNote] = useState("");
  const busy = !!msg.resuming;
  const go = (action: "approve" | "counter" | "decline") =>
    onAnswer(msg.id, msg.result!.runId, { action, amount: action === "counter" ? Number(amount) : undefined, note: note.trim() || undefined });

  return (
    <div className="rise ml-auto w-full max-w-md rounded-3xl bg-human-soft p-5">
      <p className="text-sm font-medium text-human">Approval request, as the manager would get it on WhatsApp</p>
      <p className="mt-2 text-lg font-semibold leading-snug text-ink">{w.summary}</p>
      <ul className="mt-2 list-disc pl-5 text-sm text-body">
        {w.reasons.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
      {w.breakdown && <p className="mt-2 text-sm text-body tnum">Standard fee: {w.breakdown}</p>}
      <div className="mt-4 grid grid-cols-[1fr_auto] gap-2">
        <label className="flex items-center rounded-full bg-white px-4 py-2 focus-within:ring-2 focus-within:ring-accent">
          <span className="mr-1 text-muted">$</span>
          <input
            aria-label="Fee to charge"
            type="number"
            min={0}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full min-w-0 bg-transparent text-ink outline-none tnum"
            placeholder="Fee"
          />
        </label>
        <Button variant="soft" disabled={busy || amount === ""} onClick={() => go("counter")}>
          Charge this
        </Button>
      </div>
      <input
        aria-label="Note to the guest (optional)"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Note for the guest (optional)"
        maxLength={300}
        className="mt-2 w-full rounded-full bg-white px-4 py-2 text-sm text-ink outline-none focus:ring-2 focus:ring-accent"
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <Button disabled={busy || w.proposedFee == null} onClick={() => go("approve")}>
          {w.proposedFee != null ? `Approve at $${w.proposedFee}` : "Approve"}
        </Button>
        <Button variant="danger" disabled={busy} onClick={() => go("decline")}>
          Decline
        </Button>
        {busy && <span className="self-center text-sm text-muted">Sending…</span>}
      </div>
    </div>
  );
}
