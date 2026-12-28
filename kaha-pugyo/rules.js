// The same parcel rules as Parcel.cs. The office and rider screens use them to decide which buttons to show,
// and the demo page runs on them. tests/journeys.fixture.json checks both copies.

export const TOWNS = ['Kathmandu', 'Lalitpur', 'Bhaktapur', 'Pokhara', 'Bharatpur', 'Hetauda', 'Birgunj', 'Janakpur', 'Biratnagar', 'Itahari',
  'Dharan', 'Birtamod', 'Butwal', 'Bhairahawa', 'Tansen', 'Ghorahi', 'Nepalgunj', 'Surkhet', 'Dhangadhi', 'Mahendranagar'];
export const DELAYS = ['road', 'weather', 'strike', 'volume', 'address'];
export const FAILS = ['nobody', 'phone', 'address', 'refused', 'money', 'later'];

const FROM = {
  assign: ['booked'], pickUp: ['booked'], cancel: ['booked'],
  depart: ['pickedUp', 'inTransit', 'atBranch'], arrive: ['pickedUp', 'inTransit', 'deliveryFailed'], handOver: ['pickedUp', 'inTransit', 'atBranch'],
  out: ['atBranch', 'deliveryFailed'], fail: ['outForDelivery'], sendBack: ['pickedUp', 'inTransit', 'atBranch', 'deliveryFailed'], returned: ['returning'],
};
export const isOpen = p => !['delivered', 'returned', 'cancelled'].includes(p.status);

export function can(p, type, actor) {
  if (!actor.isOffice && !['pickUp', 'deliver', 'fail'].includes(type)) return 'officeOnly';
  if (!actor.isOffice && p.rider?.id !== actor.id) return 'notYours';
  const ok = type === 'deliver' ? p.status === 'outForDelivery' || (actor.isOffice && ['atBranch', 'inTransit'].includes(p.status))
    : type === 'delay' ? isOpen(p)
    : type === 'cashIn' ? p.money === 'withRider'
    : type === 'payOut' ? p.money === 'atOffice' && p.cod > 0
    : FROM[type]?.includes(p.status);
  return ok ? null : 'notNow';
}

const trim = (s, max) => { const t = (s ?? '').trim(); return t && t.length <= max ? t : null; };
export const today = now => new Date(+now + 345 * 60000).toISOString().slice(0, 10); // Nepal is 5:45 ahead of UTC
export const addDays = (day, n) => new Date(Date.parse(day) + n * 864e5).toISOString().slice(0, 10);

/** Changes the parcel and returns null, or returns an error code. */
export function apply(p, a, actor, rider, newCode, now) {
  const no = can(p, a.type, actor);
  if (no) return no;
  const done = (kind, more = {}) => { p.events.push({ at: new Date(now).toISOString(), kind, status: p.status, by: actor.name, ...more }); p.version++; return null; };
  const move = (status, more, kind = 'status') => { p.status = status; return done(kind, more); };
  switch (a.type) {
    case 'assign': if (!rider) return 'needRider'; p.rider = rider; return done('rider', { reason: rider.name });
    case 'pickUp': return move('pickedUp', { town: p.sender.town });
    case 'depart':
      if (!TOWNS.includes(a.town) || a.town === p.receiver.town) return 'needTown';
      p.rider = null; return move('inTransit', { town: a.town });
    case 'arrive': p.rider = null; return move('atBranch', { town: p.receiver.town });
    case 'handOver': {
      const name = trim(a.carrierName, 40); if (!name) return 'needName';
      p.carrier = { name, number: trim(a.carrierNumber, 40) ?? '' }; p.rider = null; return move('inTransit', {}, 'handover');
    }
    case 'out': if (!rider) return 'needRider'; p.rider = rider; p.code = newCode; p.codeTries = 0; return move('outForDelivery', { town: p.receiver.town });
    case 'deliver': {
      let reason;
      if (actor.isOffice) { reason = trim(a.reason, 120); if (!reason) return 'needReason'; }
      else { if (p.codeTries >= 5) return 'locked'; if (!p.code || a.code?.trim() !== p.code) { p.codeTries++; return 'wrongCode'; } }
      const by = trim(a.receivedBy, 60); if (!by) return 'needName';
      if (p.due > 0) {
        if (!['cash', 'qr'].includes(a.method)) return 'needMethod';
        p.paidBy = a.method; p.money = a.method === 'cash' && p.status === 'outForDelivery' && p.rider ? 'withRider' : 'atOffice';
      }
      p.receivedBy = by; p.code = null; return move('delivered', { town: p.receiver.town, reason });
    }
    case 'fail': if (!FAILS.includes(a.reason)) return 'needReason'; return move('deliveryFailed', { reason: a.reason, town: p.receiver.town });
    case 'delay':
      if (!DELAYS.includes(a.reason)) return 'needReason';
      if (!a.date || a.date < today(now)) return 'needDate';
      p.expectedOn = a.date; return done('delay', { reason: a.reason, date: a.date });
    case 'sendBack': p.rider = null; p.money = 'none'; p.code = null; return move('returning');
    case 'returned': return move('returned', { town: p.sender.town });
    case 'cancel': p.rider = null; p.money = 'none'; return move('cancelled');
    case 'cashIn': p.money = 'atOffice'; return done('money', { reason: 'cashIn' });
    case 'payOut': p.money = 'paidOut'; return done('money', { reason: 'payOut' });
  }
}

const luhn = d => { let sum = 0; [...d].reverse().forEach((c, i) => { let n = +c; if (i % 2 === 0 && (n *= 2) > 9) n -= 9; sum += n; }); return String((10 - sum % 10) % 10); };
export const newNumber = () => { const d = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10)).join(''); return 'KP' + d + luhn(d); };
export function parseNumber(text) {
  const s = (text ?? '').toUpperCase().replace(/[०-९]/g, c => c.charCodeAt(0) - 0x966).replace(/[^A-Z0-9]/g, '').replace(/^KP/, '');
  return /^\d{10}$/.test(s) && s[9] === luhn(s.slice(0, 9)) ? 'KP' + s : null;
}
export const mobile = text => { let d = (text ?? '').replace(/[०-९]/g, c => c.charCodeAt(0) - 0x966).replace(/\D/g, ''); if (d.length === 13 && d.startsWith('977')) d = d.slice(3); return /^9[678]\d{8}$/.test(d) ? d : null; };
