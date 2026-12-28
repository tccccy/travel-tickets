/* 密碼鎖：只擋畫面，資料沒有加密。PIN 和救援碼都只存雜湊 */
import { pref, setPref } from './i18n.js';
const hex = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');
async function hash(s, salt) {
  const e = new TextEncoder(), k = await crypto.subtle.importKey('raw', e.encode(s), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: e.encode(salt), iterations: 150000 }, k, 256));
}
const saved = () => { try { return JSON.parse(pref('pin') || 'null'); } catch { return null; } };
export const hasPin = () => !!saved();
export const validPin = s => /^\d{4,8}$/.test(s);
export async function setPin(pin) {
  const salt = hex(crypto.getRandomValues(new Uint8Array(16))), A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const raw = Array.from(crypto.getRandomValues(new Uint32Array(12)), x => A[x % A.length]).join('');
  if (!setPref('pin', JSON.stringify({ salt, pin: await hash(pin, salt), key: await hash(raw, salt) }))) throw new Error('storage');
  setPref('pin-miss', ''); return raw.match(/.{4}/g).join('-');
}
export const clearPin = () => { setPref('pin', ''); setPref('pin-miss', ''); };
const miss = () => { try { return JSON.parse(pref('pin-miss') || '{"n":0,"t":0}'); } catch { return { n: 0, t: 0 }; } };
// 連錯五次等三十秒，之後每次都要等
export const waitFor = (now = Date.now()) => { const m = miss(); return m.n >= 5 ? Math.max(0, Math.min(30, Math.ceil((m.t + 3e4 - now) / 1000))) : 0; };
export async function tryPin(s) {
  const p = saved(); if (!p) return 'pin'; if (waitFor()) return '';
  const clean = s.toUpperCase().replace(/[^A-Z0-9]/g, ''), h = await hash(clean, p.salt), hit = h === p.pin ? 'pin' : h === p.key ? 'key' : '';
  setPref('pin-miss', hit ? '' : JSON.stringify({ n: miss().n + 1, t: Date.now() }));
  return hit;
}
