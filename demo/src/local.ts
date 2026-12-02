// Copyright (c) 2026 Joel Stevick
// SPDX-License-Identifier: MIT
// Licensed under the MIT License: https://opensource.org/licenses/MIT

// The demo Worker on your own machine (`npm run local`, demo/wrangler.local.toml): the same routes as the deployed
// Worker (app.ts), with a local D1 and local KV, and nothing that needs a Cloudflare account. Workers AI and Vectorize
// have no local runtime, so the embedding and the vector index are stand-ins: a hashed bag of words, and vectors kept
// in a local KV namespace and compared by cosine similarity. Retrieval still runs both halves, keyword (BM25) and
// vector, and fuses them as it does when deployed. Claude is called with ANTHROPIC_API_KEY from demo/.dev.vars, if
// there is one; searching needs no model.
import { createApp } from './app'
import { localEmbed, localVectors } from './local-models'
import { claudeFor, claudeStreamFor } from './models'

interface LocalEnv { ANTHROPIC_API_KEY?: string; LOCAL_VECTORS: KVNamespace }

export default createApp((env) => {
  const local = env as unknown as LocalEnv
  return {
    claude: claudeFor(local.ANTHROPIC_API_KEY),
    stream: claudeStreamFor(local.ANTHROPIC_API_KEY),
    embed: localEmbed,
    vectors: localVectors(local.LOCAL_VECTORS),
  }
})
