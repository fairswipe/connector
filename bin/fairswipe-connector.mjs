#!/usr/bin/env node
// Runs the FairSwipe Connector on your own computer, for assistants that start a connector as a local program.
// It answers from FairSwipe's newest public data (src/live.mjs), or from the copy in data/connector.json when that can't be read.
// FAIRSWIPE_OFFLINE=1 turns the reading off: it then answers from the built-in copy and makes no network calls.
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { DATA, beforeAnswer, build, useData } from "../src/server.mjs";
import { keepCurrent } from "../src/live.mjs";

if (process.env.FAIRSWIPE_OFFLINE !== "1") {
  const refresh = keepCurrent({ data: DATA, use: useData });
  beforeAnswer(refresh);
  refresh();   // start reading now, so the first answer rarely waits
}
serveStdio(build);
