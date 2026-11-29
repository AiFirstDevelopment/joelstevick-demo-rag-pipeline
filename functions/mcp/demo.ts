// Copyright (c) 2026 Joel Stevick
// SPDX-License-Identifier: MIT
// Licensed under the MIT License: https://opensource.org/licenses/MIT

// /mcp/demo: the demo's MCP server (README.md, "The MCP server"), served by the demo Worker. On the site
// this static route sits beside other MCP routes in the same folder, which are not part of this repository.
import { forwardToDemo, type DemoMcpEnv } from "../_lib/demo-mcp";

export const onRequest: PagesFunction<DemoMcpEnv> = ({ request, env }) => forwardToDemo(request, env);
