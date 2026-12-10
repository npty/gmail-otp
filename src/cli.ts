#!/usr/bin/env node
import { authorize, AuthError, clearAccessToken, getAccessToken } from "./auth.js";
import { copy } from "./clipboard.js";
import { getFull, getMetadata, GmailError, header, search, type Message } from "./gmail.js";
import { bodyText, findCode, GMAIL_QUERY } from "./parse.js";

const USAGE = `Usage: otp [minutes=5] [sender]   copy latest OTP from Gmail to clipboard
       otp --auth                 one-time Google sign-in`;

async function find(minutes: number, sender: string, token: string): Promise<{ code: string; m: Message } | null> {
  const cutoff = Date.now() - minutes * 60_000;
  const q = `after:${Math.floor(cutoff / 1000) - 60} -in:sent -in:drafts ${GMAIL_QUERY}${sender ? ` from:${sender}` : ""}`;
  const ids = await search(token, q);
  const msgs = (await Promise.all(ids.map((id) => getMetadata(token, id))))
    .filter((m) => Number(m.internalDate) >= cutoff)
    .sort((a, b) => Number(b.internalDate) - Number(a.internalDate));

  // Pass 1: subject + snippet only. Pass 2: full bodies.
  for (const m of msgs) {
    const code = findCode(`${header(m, "subject")} ${m.snippet}`);
    if (code) return { code, m };
  }
  for (const m of await Promise.all(msgs.map((m) => getFull(token, m.id)))) {
    const code = findCode(`${header(m, "subject")} ${m.snippet} ${bodyText(m.payload)}`);
    if (code) return { code, m };
  }
  return null;
}

async function run(minutes: number, sender: string): Promise<number> {
  let hit;
  try {
    hit = await find(minutes, sender, await getAccessToken());
  } catch (e) {
    if (!(e instanceof GmailError && e.status === 401)) throw e;
    clearAccessToken(); // stale cached token: retry once with a fresh one
    hit = await find(minutes, sender, await getAccessToken());
  }
  if (!hit) {
    console.error(`No OTP found in the last ${minutes} min`);
    return 1;
  }
  copy(hit.code);
  const age = Math.round((Date.now() - Number(hit.m.internalDate)) / 1000);
  console.log(`${hit.code}  (copied) <- ${header(hit.m, "from")} | ${header(hit.m, "subject")} | ${age}s ago`);
  return 0;
}

async function main(): Promise<number> {
  const [a, b] = process.argv.slice(2);
  if (a === "--help" || a === "-h") return console.log(USAGE), 0;
  if (a === "--auth") return await authorize(), 0;
  const minutes = a === undefined ? 5 : Number(a);
  if (!Number.isFinite(minutes) || minutes <= 0) return console.error(USAGE), 1;
  return run(minutes, b ?? "");
}

main().then(
  (code) => process.exit(code),
  (e: Error) => {
    console.error(e.message + (e instanceof AuthError ? "\n-> run: otp --auth" : ""));
    process.exit(2);
  },
);
