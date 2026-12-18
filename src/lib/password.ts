// Passwords. New hashes use scrypt. Old WordPress hashes are still accepted
// (8.1: 2,856 use the WordPress bcrypt format, 4 use the older phpass format)
// and are replaced with our format after the first successful login.
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';

export function hashPassword(pw: string): string {
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(pw, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$${salt.toString('base64')}$${key.toString('base64')}`;
}

export function verifyPassword(pw: string, stored: string): { ok: boolean; needsRehash: boolean } {
  try {
    if (stored.startsWith('scrypt$')) {
      const [, s, k] = stored.split('$');
      const key = crypto.scryptSync(pw, Buffer.from(s, 'base64'), 64, { N: 16384, r: 8, p: 1 });
      const want = Buffer.from(k, 'base64');
      return { ok: want.length === key.length && crypto.timingSafeEqual(want, key), needsRehash: false };
    }
    if (stored.startsWith('$wp$2y$')) {
      // WordPress 6.8+: bcrypt of base64(HMAC-SHA384(password, "wp-sha384"))
      const pre = crypto.createHmac('sha384', 'wp-sha384').update(pw.trim()).digest('base64');
      return { ok: bcrypt.compareSync(pre, '$2y$' + stored.slice(7)), needsRehash: true };
    }
    if (/^\$2[aby]\$/.test(stored)) return { ok: bcrypt.compareSync(pw, stored), needsRehash: true };
    if (stored.startsWith('$P$') || stored.startsWith('$H$')) return { ok: phpassCheck(pw, stored), needsRehash: true };
  } catch { /* fall through */ }
  return { ok: false, needsRehash: false };
}

// phpass "portable" hashes used by older WordPress.
const ITOA = './0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
function encode64(input: Buffer, count: number): string {
  let out = '', i = 0;
  do {
    let value = input[i++];
    out += ITOA[value & 0x3f];
    if (i < count) value |= input[i] << 8;
    out += ITOA[(value >> 6) & 0x3f];
    if (i++ >= count) break;
    if (i < count) value |= input[i] << 16;
    out += ITOA[(value >> 12) & 0x3f];
    if (i++ >= count) break;
    out += ITOA[(value >> 18) & 0x3f];
  } while (i < count);
  return out;
}
export function phpassHash(pw: string, salt8: string, log2 = 8): string {
  const setting = '$P$' + ITOA[log2] + salt8;
  return phpassCrypt(pw, setting);
}
function phpassCrypt(pw: string, setting: string): string {
  const log2 = ITOA.indexOf(setting[3]);
  if (log2 < 7 || log2 > 30) return '*';
  const salt = setting.slice(4, 12);
  let count = 1 << log2;
  const p = Buffer.from(pw, 'utf8');
  let hash = crypto.createHash('md5').update(Buffer.concat([Buffer.from(salt, 'binary'), p])).digest();
  do { hash = crypto.createHash('md5').update(Buffer.concat([hash, p])).digest(); } while (--count);
  return setting.slice(0, 12) + encode64(hash, 16);
}
function phpassCheck(pw: string, stored: string): boolean {
  const h = phpassCrypt(pw, stored);
  return h.length === stored.length && crypto.timingSafeEqual(Buffer.from(h), Buffer.from(stored));
}

export function randomToken(bytes = 32): string { return crypto.randomBytes(bytes).toString('base64url'); }
export function sha256(s: string): string { return crypto.createHash('sha256').update(s).digest('hex'); }
