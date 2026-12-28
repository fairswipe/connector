// Keeps the FairSwipe Connector's data current when it runs on your own computer (December 28, 2026). It reads one public file from
// fairswipe.co when the connector starts, and at most once an hour while it is in use. Nothing is sent: no question, name or setting.
// If the file can't be read, or doesn't look right, the connector keeps the data it has: the copy inside the package, or the last good read.
// In: the address, the data in hand and what to do with newer data. Out: a function that answers once the data is as current as it can be.

export const DATA_URL = "https://fairswipe.co/connector/data/v1.json";
const HOUR = 3_600_000, RETRY = 5 * 60_000, WAIT = 4_000, MAX_BYTES = 5_000_000;
const TABLES = { states: "state_code", card_networks: "network_code", notes: "place_code", sources: "source_id", changelog: "change_date" };

/** Is version a older than version b? "6.9" is older than "6.10". */
export function older(a, b) {
  const [x, y] = [a, b].map((v) => String(v).split(".").map(Number));
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) < (y[i] ?? 0);
  return false;
}
/** Why this data can't replace what we have, or null when it can: the same dataset, whole, and not older. */
export function problem(next, current) {
  if (!next || typeof next !== "object" || Array.isArray(next)) return "it is not the data file";
  if (!/^\d+(\.\d+)+$/.test(next.version ?? "")) return "it has no version";
  if (older(next.version, current.version)) return `it is older (${next.version}) than the data in hand (${current.version})`;
  for (const [table, key] of Object.entries(TABLES)) {
    if (!Array.isArray(next[table]) || !next[table].every((r) => r && typeof r[key] === "string")) return `its ${table} table is damaged`;
    if (next[table].length < current[table].length / 2) return `its ${table} table is missing rows`;
  }
  for (const field of ["title", "released", "citation", "notice", "newest_row_verified"]) if (typeof next[field] !== "string") return `it has no ${field}`;
  return null;
}

export function keepCurrent({ data, use, url = DATA_URL, get = fetch, now = Date.now, log = console.error }) {
  let current = data, nextCheck = 0, running = null;
  async function check() {
    try {
      const r = await get(url, { headers: { accept: "application/json", "user-agent": "fairswipe-connector (npm)" }, signal: AbortSignal.timeout(WAIT) });
      if (!r.ok) throw new Error(`status ${r.status}`);
      const text = await r.text();
      if (text.length > MAX_BYTES) throw new Error("it is too large");
      const next = JSON.parse(text), why = problem(next, current);
      if (why) throw new Error(why);
      use(next); current = next; nextCheck = now() + HOUR;
    } catch (e) {
      nextCheck = now() + RETRY;
      log(`FairSwipe Connector: could not read the newest data (${e.message}). Answering from version ${current.version}.`);   // standard error: assistants read answers from standard output only
    }
  }
  return () => (now() < nextCheck ? Promise.resolve() : (running ??= check().finally(() => { running = null; })));
}
