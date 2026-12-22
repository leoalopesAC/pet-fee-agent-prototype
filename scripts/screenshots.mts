/**
 * Takes the README screenshots from the running local app. It sends real guest messages, so each run
 * makes a few real AI calls (well under $0.01 with the default model).
 *
 *   pnpm dev                      (in another terminal; locally the access gate is off)
 *   pnpm docs:shots [http://localhost:3000]
 *
 * Drives a headless Chrome over the DevTools protocol, so it needs Chrome installed and nothing else.
 * Set CHROME_PATH if Chrome is not in the default macOS location.
 */
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const APP = process.argv[2] ?? "http://localhost:3000";
const CHROME = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const OUT = "docs/images";
const PORT = 9333;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

mkdirSync(OUT, { recursive: true });
const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), "shots-"))}`, "--hide-scrollbars", "about:blank"], { stdio: "ignore" });

let wsUrl = "";
for (let i = 0; i < 50 && !wsUrl; i++) {
  try {
    const targets = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()) as { type: string; webSocketDebuggerUrl: string }[];
    wsUrl = targets.find((t) => t.type === "page")?.webSocketDebuggerUrl ?? "";
  } catch {}
  if (!wsUrl) await sleep(200);
}
if (!wsUrl) throw new Error(`Chrome did not start. Is it at ${CHROME}? Set CHROME_PATH.`);

const ws = new WebSocket(wsUrl);
await new Promise((r) => ws.addEventListener("open", r, { once: true }));
let seq = 0;
const waiting = new Map<number, (m: { result?: unknown; error?: { message: string } }) => void>();
ws.addEventListener("message", (e) => {
  const m = JSON.parse(String(e.data));
  waiting.get(m.id)?.(m);
  waiting.delete(m.id);
});
function cdp<T = Record<string, unknown>>(method: string, params: object = {}): Promise<T> {
  return new Promise((resolve, reject) => {
    const id = ++seq;
    waiting.set(id, (m) => (m.error ? reject(new Error(`${method}: ${m.error.message}`)) : resolve(m.result as T)));
    ws.send(JSON.stringify({ id, method, params }));
  });
}
async function js<T>(expression: string): Promise<T> {
  const r = await cdp<{ result: { value: T }; exceptionDetails?: { exception?: { description?: string } } }>("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? expression);
  return r.result.value;
}
/** Clicks the first visible button whose text starts with (or contains) the given words. */
const click = (text: string, how: "starts" | "has" = "starts") =>
  js(`(() => {
    const b = [...document.querySelectorAll("button")].find((b) => b.offsetParent && (${how === "starts" ? "b.textContent.trim().startsWith" : "b.textContent.includes"})(${JSON.stringify(text)}));
    if (!b) throw new Error("No button: ${text}");
    b.click();
  })()`);
async function until(expression: string, what: string, ms = 45_000) {
  for (const t = Date.now(); Date.now() - t < ms; await sleep(300)) if (await js<boolean>(expression)) return;
  throw new Error(`Timed out waiting for ${what}`);
}
const idle = `!document.querySelector(".thinking")`;
async function shot(name: string) {
  await sleep(800); // let the entrance animations finish
  const { data } = await cdp<{ data: string }>("Page.captureScreenshot", { format: "png" });
  writeFileSync(join(OUT, name), Buffer.from(data, "base64"));
  console.log(`saved ${OUT}/${name}`);
}

try {
  await cdp("Emulation.setDeviceMetricsOverride", { width: 1440, height: 860, deviceScaleFactor: 2, mobile: false });
  await cdp("Page.navigate", { url: APP });
  await until(`[...document.querySelectorAll("button")].some((b) => b.textContent.trim() === "Normal request")`, "the app to load");

  // 1. The same message to two clients: Pine first, then Metro, with the steps panel open.
  await click("Normal request");
  await until(`${idle} && document.body.innerText.includes("Fee quoted")`, "Pine's reply");
  await click("Metro Nest Hospitality");
  await until(`[...document.querySelectorAll("button")].some((b) => b.offsetParent && b.textContent.trim() === "Normal request")`, "Metro's empty chat");
  await click("Normal request");
  await until(`${idle} && document.body.innerText.includes("Fee quoted")`, "Metro's reply");
  await shot("conversation.png");

  // 2. A request the rules leave open: the owner decides.
  await click("Pine & Harbor Rentals");
  await sleep(400);
  await click("Test messages", "has");
  await click("70 lb dog");
  await until(`${idle} && document.body.innerText.includes("You are the owner now")`, "the owner card");
  await shot("owner-decides.png");

  // 3. The model comparison the default is picked from.
  await click("Model");
  await shot("models.png");
} finally {
  ws.close();
  chrome.kill();
}
