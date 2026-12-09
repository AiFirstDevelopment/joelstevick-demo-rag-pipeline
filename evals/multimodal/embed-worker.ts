// Copyright (c) 2026 Joel Stevick
// SPDX-License-Identifier: MIT
// Licensed under the MIT License: https://opensource.org/licenses/MIT

// The pipeline's embedding model (bge-m3 on Workers AI) behind one route, so the multi-modal eval
// (evals/multimodal/run.ts, in Node) embeds exactly as the demo Worker does: `embedFor` from
// models.ts on the Workers AI binding, run locally by `wrangler dev` with the binding remote.
//
//   POST /embed  { texts: string[] }  ->  number[][]   (one 1,024-number vector per text, in order)
import { embedFor } from '../../demo/src/models'

export default {
  async fetch(request: Request, env: { AI: Ai }): Promise<Response> {
    if (new URL(request.url).pathname !== '/embed' || request.method !== 'POST') return new Response('not found', { status: 404 })
    const { texts } = (await request.json()) as { texts: string[] }
    return Response.json(await embedFor(env.AI)!(texts))
  },
}
