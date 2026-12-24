#!/usr/bin/env node
// Runs the FairSwipe Connector on your own computer, for assistants that start a connector as a local program.
// It answers from data/connector.json and makes no network calls.
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { build } from "../src/server.mjs";

serveStdio(build);
