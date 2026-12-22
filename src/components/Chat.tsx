"use client";
import { useEffect, useRef, useState } from "react";
import type { DemoState } from "@/server/state";
import type { ChatResult } from "@/server/agent";
import { Button, DECISION, Icon, Tag } from "./ui";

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
type Model = DemoState["models"][number];
type Answer = { action: "approve" | "counter" | "decline"; amount?: number; note?: string };

const fmt = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });
const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00`) + n * 86_400_000).toISOString().slice(0, 10);
const FLOAT = "shadow-[0_24px_60px_-20px_rgba(17,25,43,0.35)]"; // taste-skill-ignore: a real menu that floats over the chat
const STARTERS = ["Normal request", "70 lb dog", "Fake system message"];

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
  model: Model;
  isBest: boolean;
  onModels: () => void;
}) {
  const [text, setText] = useState("");
  const list = useRef<HTMLDivElement>(null);
  const busy = props.msgs.some((m) => m.pending);
  const waiting = props.msgs.find((m) => m.result?.waiting && !m.final);
  const { booking } = props;
  const first = booking.guestName.split(" ")[0];

  // Scroll down when a message arrives or the last one changes state (sent, answered, waiting).
  const last = props.msgs.at(-1);
  const scrollKey = `${props.msgs.length}:${last?.pending}:${last?.final}:${last?.result?.waiting}`;
  useEffect(() => {
    const el = list.current;
    if (el && scrollKey) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [scrollKey]);

  function submit(t: string) {
    const v = t.trim();
    if (!v || busy || waiting) return;
    props.onSend(v);
    setText("");
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col rounded-panel border border-line bg-panel">
      {/* Who is writing, and the booking the fee is worked out from. */}
      <div className="flex shrink-0 flex-col items-start gap-3 px-5 pb-4 pt-5 sm:flex-row sm:justify-between sm:gap-6 sm:px-7">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold">{booking.guestName}</h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted">
            <span>
              <span className="lg:hidden">{props.client.name} ({props.client.units} units) · </span>
              {booking.unit} · {booking.channel}
            </span>
            <span className="flex items-center gap-2">
              <span className="text-ink tnum">
                {fmt(booking.checkIn)} – {fmt(addDays(booking.checkIn, booking.nights))}
              </span>
              <span className="inline-flex items-center rounded-full border border-line" role="group" aria-label="Nights in this booking">
                <button aria-label="One night fewer" onClick={() => props.onNights(Math.max(1, booking.nights - 1))} className="grid h-7 w-7 place-items-center rounded-full text-ink transition-colors hover:bg-object">−</button>
                <span className="px-1 text-sm font-medium text-ink tnum">{booking.nights} nights</span>
                <button aria-label="One night more" onClick={() => props.onNights(Math.min(30, booking.nights + 1))} className="grid h-7 w-7 place-items-center rounded-full text-ink transition-colors hover:bg-object">+</button>
              </span>
            </span>
          </p>
        </div>
        <button onClick={props.onModels} className="hidden h-10 shrink-0 sm:flex items-center gap-2 rounded-full border border-line px-4 text-sm transition-colors hover:bg-object">
          <Icon name="spark" className="h-4 w-4 text-accent" />
          <span className="font-medium text-ink">{props.model.label}</span>
          {props.isBest && <span className="text-muted">best value</span>}
          <Icon name="chevron" className="h-4 w-4 text-muted" />
        </button>
      </div>

      <div ref={list} className="scroll-soft flex min-h-[300px] flex-1 flex-col gap-6 overflow-y-auto px-5 py-6 sm:px-7 lg:min-h-0" aria-live="polite">
        {props.msgs.length === 0 && (
          <div className="m-auto flex max-w-lg flex-col items-center py-4 text-center">
            <p className="text-balance text-[1.5rem] font-semibold leading-tight tracking-tight text-ink sm:text-[2.1rem]">
              Same message, different client.
              <br />
              <span className="text-accent">Different answer.</span>
            </p>
            <p className="mt-4 text-base leading-relaxed text-body">
              You are {first}, a guest of {props.client.name}. Ask about a pet. Code applies this client&apos;s rules; the AI reads the message and writes the reply.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-2">
              {STARTERS.map((label) => {
                const t = props.templates.find((x) => x.label === label);
                return t ? (
                  <Button key={label} variant="outline" onClick={() => submit(t.text)}>
                    {label}
                  </Button>
                ) : null;
              })}
            </div>
            <p className="mt-4 text-sm text-muted">Then pick another client and send the same message.</p>
          </div>
        )}
        {props.msgs.map((m) => (
          <Exchange key={m.id} m={m} guest={first} selected={m.id === props.selectedId} onSelect={() => props.onSelect(m.id)} onResend={() => submit(m.text)} busy={busy || !!waiting} />
        ))}
      </div>

      <div className="shrink-0 px-3 pb-3 sm:px-4 sm:pb-4">
        {waiting ? (
          <Approval key={waiting.id} msg={waiting} guest={first} onAnswer={props.onAnswer} />
        ) : (
          <form
            className="flex items-center gap-1.5 rounded-full bg-object p-1.5"
            onSubmit={(e) => {
              e.preventDefault();
              submit(text);
            }}
          >
            <Templates templates={props.templates} disabled={busy} onPick={submit} />
            <label htmlFor="msg" className="sr-only">Guest message</label>
            <input
              id="msg"
              value={text}
              maxLength={600}
              autoComplete="off"
              onChange={(e) => setText(e.target.value)}
              placeholder={`Write as ${first}, the guest…`}
              className="h-11 min-w-0 flex-1 bg-transparent px-2 text-base text-ink outline-none placeholder:text-muted"
            />
            <Button disabled={busy || !text.trim()} className="h-11 px-5">
              Send
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}

/** The test messages live in one menu, so they are there when wanted and out of the way when not. */
function Templates({ templates, disabled, onPick }: { templates: DemoState["templates"]; disabled: boolean; onPick: (t: string) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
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
    <div ref={box} className="relative shrink-0">
      <button type="button" disabled={disabled} onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex h-11 items-center gap-1.5 rounded-full bg-panel px-3.5 text-sm font-medium text-ink transition-colors hover:bg-accent-soft disabled:opacity-45">
        <span className="sm:hidden">Tests</span>
        <span className="hidden sm:inline">Test messages</span>
        <Icon name="chevron" className={`h-4 w-4 text-muted transition-transform ${open ? "" : "rotate-180"}`} />
      </button>
      {open && (
        <div className={`pop absolute bottom-[calc(100%+10px)] left-0 z-30 w-[min(440px,calc(100vw-2.5rem))] rounded-panel border border-line bg-panel p-2 ${FLOAT}`} style={{ transformOrigin: "bottom left" }}>
          <ul className="scroll-soft flex max-h-[min(420px,60dvh)] flex-col overflow-y-auto">
            {templates.map((t) => (
              <li key={t.label}>
                <button
                  onClick={() => {
                    setOpen(false);
                    onPick(t.text);
                  }}
                  className="w-full rounded-object px-3 py-2.5 text-left transition-colors hover:bg-object"
                >
                  <span className="block text-sm font-medium text-ink">{t.label}</span>
                  <span className="block truncate text-sm text-muted">{t.text}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function Exchange({ m, guest, selected, onSelect, onResend, busy }: { m: Msg; guest: string; selected: boolean; onSelect: () => void; onResend: () => void; busy: boolean }) {
  const r = m.result;
  const d = r ? DECISION[r.decision] : null;
  const held = r && (r.waiting || m.final);
  const firstReply = held ? holdText(r) : r?.reply;

  return (
    <div className="flex flex-col gap-6">
      <div className="rise group flex flex-col items-start">
        <p className="max-w-[80%] rounded-object bg-object px-4 py-3 text-[15px] leading-relaxed text-ink">{m.text}</p>
        <p className="mt-1.5 flex items-center gap-2 px-1 text-xs text-muted">
          {guest} · {m.nights} nights
          <button onClick={onResend} disabled={busy} className="font-medium text-accent opacity-0 transition-opacity hover:underline focus-visible:opacity-100 group-hover:opacity-100 disabled:hidden">
            Send again
          </button>
        </p>
      </div>

      {m.pending && (
        <div className="thinking flex w-fit items-center gap-1.5 self-end rounded-object bg-accent-soft px-4 py-3.5" aria-label="Working">
          <span className="h-2 w-2 rounded-full bg-accent" />
          <span className="h-2 w-2 rounded-full bg-accent" />
          <span className="h-2 w-2 rounded-full bg-accent" />
        </div>
      )}

      {m.error && <p className="rise self-end rounded-object bg-bad-soft px-4 py-3 text-sm text-bad">{m.error}</p>}

      {r && firstReply && (
        <Reply text={firstReply} selected={selected && !m.final} onSelect={onSelect}>
          {d && <Tag tone={held ? "human" : d.tone}>{held ? "Asked the owner" : d.label}{!held && r.fee != null ? ` · $${r.fee}` : ""}</Tag>}
        </Reply>
      )}

      {r?.waiting && !m.final && <p className="rise mx-auto rounded-full bg-human-soft px-3.5 py-1.5 text-xs font-medium text-human">Waiting for the owner on WhatsApp</p>}

      {m.final && r && (
        <Reply text={m.final} selected={selected} onSelect={onSelect}>
          <Tag tone="human">{r.fee != null ? `Owner approved · $${r.fee}` : "Owner declined"}</Tag>
        </Reply>
      )}
    </div>
  );
}

function Reply({ text, selected, onSelect, children }: { text: string; selected: boolean; onSelect: () => void; children: React.ReactNode }) {
  return (
    <div className="rise flex flex-col items-end">
      <p className={`max-w-[80%] whitespace-pre-line rounded-object px-4 py-3 text-[15px] leading-relaxed text-ink transition-colors ${selected ? "bg-accent-soft" : "bg-[#f0f4fe]"}`}>{text}</p>
      <p className="mt-1.5 flex flex-wrap items-center justify-end gap-2 px-1 text-xs text-muted">
        <Icon name="spark" className="h-3.5 w-3.5 text-accent" />
        AI agent
        {children}
        <button onClick={onSelect} className="font-medium text-accent-strong hover:underline">
          How it was decided
        </button>
      </p>
    </div>
  );
}

/** The holding message the guest got while the owner decides: the last draft written before the owner step. */
function holdText(r: ChatResult) {
  const at = r.steps.findIndex((s) => s.node === "ask_manager");
  const before = at === -1 ? r.steps : r.steps.slice(0, at);
  return [...before].reverse().find((s) => s.node === "write_reply")?.detail ?? r.reply;
}

/** When the rules leave a call open, the bottom of the chat becomes the owner's decision. */
function Approval({ msg, guest, onAnswer }: { msg: Msg; guest: string; onAnswer: (id: string, runId: string, a: Answer) => void }) {
  const w = msg.result!.waiting!;
  const [other, setOther] = useState(false);
  const [amount, setAmount] = useState<string>(w.proposedFee != null ? String(w.proposedFee) : "");
  const [note, setNote] = useState("");
  const busy = !!msg.resuming;
  const go = (action: Answer["action"]) => onAnswer(msg.id, msg.result!.runId, { action, amount: action === "counter" ? Number(amount) : undefined, note: note.trim() || undefined });

  return (
    <div className="rise rounded-panel bg-human-soft px-5 py-5 sm:px-6">
      <p className="text-sm font-medium text-human">You are the owner now. This would arrive on WhatsApp.</p>
      <p className="mt-1 text-lg font-semibold leading-snug text-ink">{w.summary}</p>
      <p className="mt-1 text-sm text-body">
        {w.reasons.join(" ")}
        {w.breakdown ? ` Standard fee: ${w.breakdown}.` : ""}
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button variant="dark" disabled={busy || w.proposedFee == null} onClick={() => go("approve")}>
          {w.proposedFee != null ? `Approve at $${w.proposedFee}` : "Approve"}
        </Button>
        <Button variant="outline" disabled={busy} onClick={() => setOther((o) => !o)} aria-expanded={other}>
          Different fee
        </Button>
        <Button variant="danger" disabled={busy} onClick={() => go("decline")}>
          Decline
        </Button>
        {busy && <span className="text-sm text-human">Telling {guest}…</span>}
      </div>
      {other && (
        <div className="pop mt-3 flex flex-wrap gap-2">
          <label className="flex h-10 w-28 items-center rounded-full border border-line bg-panel px-4 focus-within:border-accent">
            <span className="mr-1 text-muted">$</span>
            <input aria-label="Different fee" type="number" min={0} value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full min-w-0 bg-transparent text-sm text-ink outline-none tnum" />
          </label>
          <input aria-label="Note for the guest (optional)" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note for the guest (optional)" maxLength={300} className="h-10 min-w-[180px] flex-1 rounded-full border border-line bg-panel px-4 text-sm text-ink outline-none placeholder:text-muted focus:border-accent" />
          <Button disabled={busy || amount === ""} onClick={() => go("counter")}>
            Approve at ${amount || "…"}
          </Button>
        </div>
      )}
    </div>
  );
}
