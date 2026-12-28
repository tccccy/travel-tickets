/* 首頁提醒條：報到、免費取消、護照效期、備份。沒有事情就回傳空的 */
import { L } from './i18n.js';
import { startOf, fmtDate, cancelAt, checkinAt, plusMonths, dayDiff, wall, todayIn } from './data.js';
const H = 36e5, D = 24 * H;
export function reminders({ list, trips, people, last = 0, snooze = 0, skip = new Set() }, now = Date.now()) {
  const out = [], put = (key, rank, title, sub, extra) => { if (!skip.has(key)) out.push({ key, rank, title, sub, ...extra }); };
  for (const b of list) {
    if (b.used) continue;
    const open = checkinAt(b), left = startOf(b) - now;
    if (open && !b.checked && now >= open && left > H) put('in|' + b.id + b.date, left, L('可以線上報到了'), b.title, { id: b.id, act: 'checkin' });
    const off = cancelAt(b); if (off > now && off - now <= 3 * D) {
      const h = Math.ceil((off - now) / H), w = wall(off - 1, b.tz), n = dayDiff(wall(now, b.tz).date, w.date);
      put('off|' + b.id + b.cancelBy, off - now, h <= 24 ? `${L`再 ${h} 小時就不能免費取消`}` : `${L`${fmtDate(w.date).split('　')[0]}後不能免費取消`}`, b.title, { id: b.id, n });
    }
  }
  const next = trips.find(t => !t.over && t.items.length), today = todayIn('');
  for (const p of people) {
    if (!p.expiry) continue;
    const until = next ? next.end : today; if (next && next.start > plusMonths(today, 12)) continue;
    if (p.expiry < plusMonths(until > today ? until : today, 6)) put('id|' + p.id + p.expiry + until, 20 * D, p.expiry < today ? L('護照過期了') : next ? L('護照效期不到回程後六個月') : L('護照效期不到六個月'), `${p.name}${L('　')}${fmtDate(p.expiry).split('　')[0]}`, { href: '#/docs' });
  }
  const changed = Math.max(0, ...list.map(b => b.updated || 0), ...people.map(p => p.updated || 0));
  if (changed > last && now - Math.max(last, snooze) > 7 * D && now - changed > 0 && (last || snooze || now - Math.min(...list.map(b => b.updated || now)) > D))
    put('backup', 90 * D, last ? L('有新的票還沒備份') : L('還沒有備份過'), L('換手機或資料被清掉時，靠這份檔案還原'), { href: '#/settings' });
  return out.sort((a, b) => a.rank - b.rank);
}
