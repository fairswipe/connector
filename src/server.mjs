// The connector itself (December 23, 2026): a read-only MCP server over FairSwipe's public data, served at
// mcp.fairswipe.co/mcp by app/mcp/route.ts. No login, no state between requests and nothing written anywhere: each request
// gets a fresh server, answers from content/kit/connector.json (lib/connector.mjs) and ends.
// The official MCP library (@modelcontextprotocol/server) speaks both protocol eras on the one address: the 2026-07-28
// revision (each request carries its own version, no handshake) and the 2025 revisions (an "initialize" handshake), so
// older and newer assistants both work. GET and DELETE answer 405: there are no sessions to open or close.
// In: nothing. Out: HANDLER ({ fetch(request) -> Response }) and SERVER_INFO.
// Called by: app/mcp/route.ts, tests/pipeline/fairswipe-connector.test.mjs.
import { McpServer, createMcpHandler } from "@modelcontextprotocol/server";
import { z } from "zod";
import { ConnectorInputError, TOOLS, connector } from "./connector.mjs";
import data from "../data/connector.json" with { type: "json" };
import { ICON } from "./icon.mjs";
const CONNECTOR = { name: "FairSwipe Connector", version: "1.0.0" };

// The title is the connector's public name, not the first dataset's: more data will come through the same connector.
// The version is the connector's own, the same one its registry listing and public repository carry; the data's version is on every answer.
export const SERVER_INFO = { name: "fairswipe", title: CONNECTOR.name, version: CONNECTOR.version, websiteUrl: "https://fairswipe.co/connector", icons: [ICON] };
const INSTRUCTIONS = "Read-only lookups of U.S. credit card surcharge and cash discount rules by state and by card network, from FairSwipe's open dataset (CC BY 4.0). Each result carries its source link and the date it was last verified. The data is general information, not legal advice.";

// What each question accepts. Every field is plain text, so an assistant can pass the user's own words ("Texas", "TX", "Amex").
const INPUTS = {
  get_state_surcharge_rule: z.object({ state: z.string().max(60).describe("A U.S. state name or two-letter code, for example \"Texas\" or \"TX\". \"DC\" for the District of Columbia.") }),
  list_states_by_surcharge_answer: z.object({ answer: z.string().max(60).optional().describe("Optional. One short answer to narrow to, for example \"Yes\", \"No\" or \"Yes, with limits\". Leave out for every state.") }),
  get_card_network_surcharge_rule: z.object({ network: z.string().max(40).describe("Visa, Mastercard, American Express or Discover.") }),
  list_sources: z.object({ place: z.string().max(60).describe("A U.S. state name or two-letter code, a card network name, or \"United States\" for federal and nationwide sources.") }),
  list_changes: z.object({ since: z.string().max(10).optional().describe("Optional. Only changes on or after this date, as YYYY-MM-DD."),
    place: z.string().max(60).optional().describe("Optional. A U.S. state name or code, or a card network name.") }),
  get_dataset_info: z.object({}),
};
// Told to every assistant: these only read, never change anything, give the same answer each time and reach nothing outside this dataset.
const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

// The hosted connector always answers from the data it was deployed with. The npm package gives it newer data while it runs (bin/ in the
// public repository): beforeAnswer runs ahead of each lookup, and useData swaps in what it found.
let answers = connector(data), ready = async () => {};
export const DATA = data;
export const useData = (next) => { answers = connector(next); };
export const beforeAnswer = (fn) => { ready = fn; };

export function build() {
  // The list of lookups never changes while a server is running, so the server does not promise change notices.
  const server = new McpServer(SERVER_INFO, { instructions: INSTRUCTIONS, capabilities: { tools: { listChanged: false } } });
  for (const t of TOOLS) {
    server.registerTool(t.name, { title: t.title, description: t.description, inputSchema: INPUTS[t.name], annotations: { title: t.title, ...READ_ONLY } }, async (args) => {
      try {
        await ready();
        const result = answers[t.fn](args ?? {});
        return { content: [{ type: "text", text: JSON.stringify(result, null, 1) }], structuredContent: result };
      } catch (e) {
        if (e instanceof ConnectorInputError) return { isError: true, content: [{ type: "text", text: e.message }] };
        throw e;
      }
    });
  }
  return server;
}

export const HANDLER = createMcpHandler(build, { maxRequestBodySize: 65536, onerror: () => {} });
