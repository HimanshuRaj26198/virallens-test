import { randomInt } from 'node:crypto';

type RandomCodeOptions = { prefix: string; length: number; alphabet: string };

// Cryptographically random, uniformly distributed (randomInt avoids modulo bias).
export function generateRandomCode({ prefix, length, alphabet }: RandomCodeOptions): string {
  let code = prefix;
  for (let i = 0; i < length; i += 1) {
    code += alphabet.charAt(randomInt(alphabet.length));
  }
  return code;
}
