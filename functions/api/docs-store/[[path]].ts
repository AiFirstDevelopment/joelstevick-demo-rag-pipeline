// Copyright (c) 2026 Joel Stevick
// SPDX-License-Identifier: MIT
// Licensed under the MIT License: https://opensource.org/licenses/MIT

// /api/docs-store/*: the document store, the downstream API the demo's MCP server calls with a token it got by
// token exchange (RFC 8693), served by the demo Worker (demo/src/token-exchange.ts). It accepts only a token issued
// for its own audience; no cookies go through.
import { forwardToDemo, type DemoMcpEnv } from "../../_lib/demo-mcp";

export const onRequest: PagesFunction<DemoMcpEnv> = ({ request, env }) => forwardToDemo(request, env);
