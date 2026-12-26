// The connector's answers (December 23, 2026): what an AI assistant gets when it asks FairSwipe's data a question through
// mcp.fairswipe.co/mcp. Read-only. Every answer comes from content/kit/connector.json, which the exporter
// (scripts/fairswipe/export-kit.mjs) writes from the same rows as the public download, so the connector can never say
// more than the download does. Each answer carries its source, the date it was last verified, the page it lives on and the
// notice that this is general information, not legal advice.
// In: the data object (connector.json). Out: one function per question (TOOLS lists them with their titles and descriptions).
// Called by: lib/connector-server.mjs (the MCP server), app/connector/page.tsx (the list of questions), tests/pipeline/fairswipe-connector.test.mjs.

const NOT_ADVICE = "This data is general information, not legal advice.";
const HOME = "https://fairswipe.co/data";
const NETWORK_NAMES = { VISA: ["visa"], MC: ["mastercard", "master card", "mc"], AMEX: ["american express", "amex", "americanexpress"], DISC: ["discover", "disc"] };

const NATIONWIDE = new Set(["united states", "us", "usa", "federal", "nationwide", "all", "all states"]);
const norm = (s) => String(s ?? "").trim().toLowerCase().replace(/\./g, "").replace(/\s+/g, " ");

/** A question that can't be answered as asked: the message says what to send instead. The server returns it as a tool error. */
export class ConnectorInputError extends Error {}

export function connector(data) {
  // The DOI rides on every answer (December 23, 2026), so an assistant has the dataset's citation beside the row it quotes.
  const meta = { dataset: data.title, version: data.version, released: data.released, doi: data.doi || null, license: "CC BY 4.0", notice: NOT_ADVICE };
  const sourceById = new Map(data.sources.map((s) => [s.source_id, s]));
  const stateNames = data.states.map((s) => s.state_name).join(", ");

  function findState(input) {
    const q = norm(input);
    if (!q) throw new ConnectorInputError("Give a U.S. state name or its two-letter code, for example \"Texas\" or \"TX\".");
    const hit = data.states.find((s) => norm(s.state_code) === q || norm(s.state_name) === q || norm(s.iso_code) === q)
      ?? (q === "dc" || q === "washington dc" || q === "washington, dc" ? data.states.find((s) => s.state_code === "DC") : undefined);
    if (!hit) throw new ConnectorInputError(`No state matches "${input}". The data covers: ${stateNames}.`);
    return hit;
  }
  function findNetwork(input) {
    const q = norm(input);
    const hit = data.card_networks.find((n) => norm(n.network_code) === q || norm(n.network_name) === q || (NETWORK_NAMES[n.network_code] ?? []).includes(q));
    if (!hit) throw new ConnectorInputError(`No card network matches "${input}". The data covers: ${data.card_networks.map((n) => n.network_name).join(", ")}.`);
    return hit;
  }
  /** A state or a card network, whichever the words name. */
  function findPlace(input) {
    try { const n = findNetwork(input); return { code: n.network_code, name: n.network_name, url: n.canonical_url, row: n }; } catch { /* not a network */ }
    const s = findState(input);
    return { code: s.state_code, name: s.state_name, url: s.canonical_url, row: s };
  }
  const notesFor = (code) => data.notes.filter((n) => n.place_code === code).map((n) => ({ ...n, source: sourceById.get(n.source_id) ?? null }));
  const nationwide = () => notesFor("ALL");
  // Sources that belong to no single state or card network: federal statutes and nationwide court orders. Every source is
  // reachable through listSources, either under its place or here (a test counts them).
  const placeCodes = [...data.states.map((s) => s.state_code), ...data.card_networks.map((n) => n.network_code)];
  const tiedToPlace = (id) => placeCodes.some((c) => id.startsWith(`SRC-${c}-`)) || data.notes.some((n) => n.place_code !== "ALL" && n.source_id === id)
    || data.changelog.some((c) => c.place_code !== "ALL" && placeCodes.includes(c.place_code) && c.source_id === id);
  const nationwideSources = () => data.sources.filter((s) => !tiedToPlace(s.source_id));

  return {
    /** One state's answer, its notes and the notes that apply in every state. */
    getStateRule({ state }) {
      const row = findState(state);
      return { ...meta, state: row, notes: notesFor(row.state_code), nationwide_notes: nationwide() };
    },
    /** Every state in a short table, or only the states with one answer. */
    listStates({ answer } = {}) {
      const answers = [...new Set(data.states.map((s) => s.short_answer))];
      let rows = data.states;
      if (answer) {
        const q = norm(answer);
        rows = data.states.filter((s) => norm(s.short_answer) === q);
        if (!rows.length) rows = data.states.filter((s) => norm(s.short_answer).startsWith(q));
        if (!rows.length) throw new ConnectorInputError(`No state has the answer "${answer}". The answers in the data are: ${answers.join("; ")}.`);
      }
      const counts = Object.fromEntries(answers.map((a) => [a, data.states.filter((s) => s.short_answer === a).length]));
      return { ...meta, question: "Can a merchant add a surcharge to a credit card payment under state law?", counts, newest_row_verified: data.newest_row_verified,
        states: rows.map((s) => ({ state_code: s.state_code, state_name: s.state_name, short_answer: s.short_answer, max_surcharge_rate: s.max_surcharge_rate,
          cash_discount_status: s.cash_discount_status, primary_citation: s.primary_citation, last_verified_date: s.last_verified_date, canonical_url: s.canonical_url })) };
    },
    /** One card network's surcharge rules and its notes. */
    getCardNetworkRule({ network }) {
      const row = findNetwork(network);
      return { ...meta, card_network: row, notes: notesFor(row.network_code) };
    },
    /** The sources behind one state's or one card network's entry, or (for "United States") the federal and nationwide ones. */
    listSources({ place }) {
      if (NATIONWIDE.has(norm(place))) return { ...meta, place: "United States (federal law and nationwide sources)", canonical_url: "https://fairswipe.co/states", sources: nationwideSources() };
      const p = findPlace(place);
      const ids = new Set([...data.sources.filter((s) => s.source_id.startsWith(`SRC-${p.code}-`)).map((s) => s.source_id),
        ...data.notes.filter((n) => n.place_code === p.code).map((n) => n.source_id), ...data.changelog.filter((c) => c.place_code === p.code).map((c) => c.source_id)]);
      return { ...meta, place: p.name, canonical_url: p.url, primary_citation: p.row.primary_citation, primary_source_url: p.row.primary_source_url,
        sources: data.sources.filter((s) => ids.has(s.source_id)),
        ...(p.row.state_code ? { nationwide_sources: nationwideSources() } : {}) };
    },
    /** Dated changes to laws and to the data, newest first. */
    listChanges({ since, place } = {}) {
      if (since && !/^\d{4}-\d{2}-\d{2}$/.test(since)) throw new ConnectorInputError("Give the date as YYYY-MM-DD, for example \"2026-01-01\".");
      const code = place ? findPlace(place).code : null;
      const rows = data.changelog.filter((c) => (!since || c.change_date >= since) && (!code || c.place_code === code))
        .sort((a, b) => b.change_date.localeCompare(a.change_date))
        .map((c) => ({ ...c, source: sourceById.get(c.source_id) ?? null }));
      return { ...meta, since: since ?? null, place: place ? findPlace(place).name : null, changes: rows, all_changes_url: "https://fairswipe.co/changelog" };
    },
    /** What the dataset is: version, dates, license, how to cite it and where to download it. */
    getDatasetInfo() {
      return { ...meta, publisher: "FairSwipe (FairSwipe.co)", newest_row_verified: data.newest_row_verified, doi: data.doi || null,
        doi_url: data.doi ? `https://doi.org/${data.doi}` : null, citation: data.citation, license_url: "https://creativecommons.org/licenses/by/4.0/",
        license_notice: data.notice, home: HOME, download: `${HOME}/credit-card-surcharge-laws-by-state.zip`, methodology: "https://fairswipe.co/methodology",
        changelog: "https://fairswipe.co/changelog", corrections: "info@fairswipe.co",
        covers: { states_and_dc: data.states.filter((s) => s.state_code !== "PR").length, territories: data.states.filter((s) => s.state_code === "PR").length, card_networks: data.card_networks.length, notes: data.notes.length, sources: data.sources.length, dated_changes: data.changelog.length } };
    },
  };
}

// The six questions. Names never change once the connector is listed (assistants store them). Each description says what the
// lookup does, when it fits, what comes back and what it does not cover, and nothing else: no praise and no instructions to
// the assistant (the Claude directory's review rejects both). Settle the wording before submitting to a directory: changing a
// description after approval can send a listing back to review.
export const TOOLS = [
  { name: "get_state_surcharge_rule", fn: "getStateRule", title: "Look Up a State’s Surcharge Rule",
    question: "What does one state’s law say about credit card surcharges and cash discounts?",
    example: "Can a restaurant in Colorado add a fee for paying by credit card?",
    description: "Looks up one U.S. state's law (or D.C.'s or Puerto Rico's) on credit card surcharges and cash discounts. Use it for a question about a single state. Returns the short answer, any cap, the statute text the answer rests on, its citation and source link, the date it was last verified and any notes for that state. Covers state law for private businesses only: card network rules are a separate lookup, and city rules and processor agreements are not included. General information, not legal advice." },
  { name: "list_states_by_surcharge_answer", fn: "listStates", title: "List States by Surcharge Answer",
    question: "Which states allow, limit or ban credit card surcharges?",
    example: "Which states ban credit card surcharges?",
    description: "Lists all 50 states, D.C. and Puerto Rico with each one's short answer on credit card surcharges. Use it to compare states or to find the states with one answer, such as \"No\". Returns each state's answer, any cap, its citation and the date it was last verified, plus a count per answer. Gives one line per state, not the full rule: use the state lookup for details. General information, not legal advice." },
  { name: "get_card_network_surcharge_rule", fn: "getCardNetworkRule", title: "Look Up a Card Network’s Surcharge Rules",
    question: "What do Visa, Mastercard, American Express or Discover require of a merchant that surcharges?",
    example: "What is Visa’s cap on credit card surcharges, and how much notice does it require?",
    description: "Looks up one card network's surcharge rules for U.S. merchants: Visa, Mastercard, American Express or Discover. Use it for a question about what a network allows or requires. Returns whether surcharging is allowed, the cap, the notice period, whether debit and prepaid cards can be surcharged, the citation and source link and the date last verified. Covers the networks' published rules only, not state law and not a merchant's processor agreement. General information, not legal advice." },
  { name: "list_sources", fn: "listSources", title: "List the Sources for a State or Card Network",
    question: "Which statutes, rulings and documents does an entry rest on?",
    example: "What sources back up the Texas entry?",
    description: "Lists the sources cited for one state's or one card network's entry. Use it when someone asks where an answer comes from or wants the citations. Returns each source's type, formal citation, plain-language citation, link and the date it was last read. A state's result also lists the federal and nationwide sources, and \"United States\" returns those alone. Returns citations and links, not the text of the sources." },
  { name: "list_changes", fn: "listChanges", title: "List Dated Changes",
    question: "What has changed, and when?",
    example: "What changed in surcharge law since January 2026?",
    description: "Lists the dataset's dated changes, newest first. Use it for a question about what changed or when, optionally since a date or for one state or card network. Returns new laws, court rulings, attorney general rules, card network updates and verification updates, each with its date, a summary and its source. Covers changes recorded in this dataset only: it is not a feed of pending bills or news." },
  { name: "get_dataset_info", fn: "getDatasetInfo", title: "Get Dataset Details",
    question: "What is this dataset, and how do I cite it?",
    example: "How do I cite FairSwipe’s surcharge data?",
    description: "Describes the dataset itself. Use it for a question about the data's version, license or citation. Returns the title, version, release date, the date the newest row was last verified, the DOI, the license (CC BY 4.0), the citation and where to download the full files. Returns details about the dataset, not any state's or card network's rule." },
];
