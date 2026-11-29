// Copyright (c) 2026 Joel Stevick
// SPDX-License-Identifier: MIT
// Licensed under the MIT License: https://opensource.org/licenses/MIT

// The Workers runtime's constant-time comparison (demo/src/token-exchange.ts). @cloudflare/workers-types declares it,
// but this root project also loads the DOM's types, whose SubtleCrypto lacks it, for the code under functions/ and evals/.
interface SubtleCrypto {
  timingSafeEqual(a: ArrayBuffer | ArrayBufferView, b: ArrayBuffer | ArrayBufferView): boolean
}
