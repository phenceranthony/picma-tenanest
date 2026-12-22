import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export const newSecret = () => Array.from(randomBytes(32), (b) => A[b % 32]).join('');
function code(secret: string, step: number) {
  const bits = [...secret].map((c) => A.indexOf(c).toString(2).padStart(5, '0')).join('');
  const key = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)));
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(step));
  const h = createHmac('sha1', key).update(msg).digest();
  return String((h.readUInt32BE(h[19] & 15) & 0x7fffffff) % 1e6).padStart(6, '0');
}
export function checkCode(secret: string, input: string, now = Date.now()) {
  const s = Math.floor(now / 30000), given = Buffer.from(input.replace(/\s/g, ''));
  return given.length === 6 && [s - 1, s, s + 1].some((x) => timingSafeEqual(Buffer.from(code(secret, x)), given));
}
export const ready = () => (process.env.ENCRYPTION_KEY ?? '').length === 64;
const key = () => Buffer.from(process.env.ENCRYPTION_KEY!, 'hex');
export function seal(t: string) {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key(), iv);
  const d = Buffer.concat([c.update(t), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), d]).toString('base64url');
}
export function open(s: string) {
  const b = Buffer.from(s, 'base64url'), c = createDecipheriv('aes-256-gcm', key(), b.subarray(0, 12), { authTagLength: 16 });
  c.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([c.update(b.subarray(28)), c.final()]).toString();
}
