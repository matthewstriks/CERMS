// Only the renderer training backend resolves node:crypto here. Never used by cloud functions.
import { sha256 } from '@noble/hashes/sha256'
export function createHash(algorithm: string) {
  if (algorithm !== 'sha256') throw Error('Unsupported practice hash.')
  const hash = sha256.create()
  return {
    update(value: string) {
      hash.update(new TextEncoder().encode(value))
      return this
    },
    digest(encoding: string) {
      if (encoding !== 'hex') throw Error('Unsupported practice encoding.')
      return Array.from(hash.digest(), (b) => b.toString(16).padStart(2, '0')).join('')
    },
  }
}
export function randomInt(min: number, max: number) {
  const range = max - min,
    limit = Math.floor(2 ** 32 / range) * range
  const word = new Uint32Array(1)
  do {
    crypto.getRandomValues(word)
  } while (word[0]! >= limit)
  return min + (word[0]! % range)
}
