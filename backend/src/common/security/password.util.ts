import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const KEY_LENGTH = 64;
const SALT_BYTES = 16;

export function hashPassword(plainPassword: string): string {
  const salt = randomBytes(SALT_BYTES).toString('hex');
  const derived = scryptSync(plainPassword, salt, KEY_LENGTH).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(
  plainPassword: string,
  storedHash: string,
): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') {
    return false;
  }

  const [, salt, originalHex] = parts;
  if (!salt || !originalHex) {
    return false;
  }

  try {
    const derived = scryptSync(plainPassword, salt, KEY_LENGTH);
    const original = Buffer.from(originalHex, 'hex');
    if (derived.length !== original.length) {
      return false;
    }
    return timingSafeEqual(derived, original);
  } catch {
    return false;
  }
}
