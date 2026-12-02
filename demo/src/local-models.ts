// Copyright (c) 2026 Joel Stevick
// SPDX-License-Identifier: MIT
// Licensed under the MIT License: https://opensource.org/licenses/MIT

// The local run's stand-ins for Workers AI and Vectorize (src/local.ts), which have no local runtime: a hashed bag of
// words for the embedding, and vectors kept in a local KV namespace and compared by cosine similarity.
import type { Embed, Vectors } from './models'

/** How many numbers a stand-in embedding has. */
export const LOCAL_DIMENSIONS = 512

/** A word's slot in the embedding: FNV-1a of the word, folded into the vector's length. */
function slot(word: string): number {
  let hash = 0x811c9dc5
  for (let i = 0; i < word.length; i++) hash = Math.imul(hash ^ word.charCodeAt(i), 0x01000193)
  return (hash >>> 0) % LOCAL_DIMENSIONS
}

/** The stand-in embedding: each text's words counted into hashed slots, scaled to length 1. */
export const localEmbed: Embed = async (texts) => texts.map((text) => {
  const vector = new Array<number>(LOCAL_DIMENSIONS).fill(0)
  for (const word of text.toLowerCase().match(/[a-z0-9]+/g) ?? []) vector[slot(word)] += 1
  const length = Math.hypot(...vector) || 1
  return vector.map((value) => value / length)
})

/** The stand-in index: one KV entry a vector, keyed by its chunk id, which starts with its demo's id (the namespace). */
export function localVectors(kv: KVNamespace): Vectors {
  return {
    async upsert(namespace, items) {
      for (const item of items) await kv.put(`${namespace}:${item.id}`, JSON.stringify(item.values))
    },

    async query(namespace, values, topK) {
      // Every vector of the namespace, scored by cosine similarity (the stored vectors and the query are length 1).
      const scored: { id: string; score: number }[] = []
      let cursor: string | undefined
      do {
        const page = await kv.list({ prefix: `${namespace}:`, cursor })
        for (const key of page.keys) {
          const stored = (await kv.get<number[]>(key.name, 'json')) ?? []
          scored.push({ id: key.name.slice(namespace.length + 1), score: stored.reduce((sum, value, i) => sum + value * (values[i] ?? 0), 0) })
        }
        cursor = page.list_complete ? undefined : page.cursor
      } while (cursor !== undefined)

      return scored.sort((a, b) => b.score - a.score).slice(0, topK).map((match) => match.id)
    },

    async deleteByIds(ids) {
      // A chunk id is <demo>-<upload>-<n>, and its demo's id is its namespace.
      for (const id of ids) await kv.delete(`${id.split('-')[0]}:${id}`)
    },
  }
}
