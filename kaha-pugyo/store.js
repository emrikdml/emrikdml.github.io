// Two places the app can work from, one interface:
//  - ServerStore: the real thing, talks to the Kaha Pugyo server.
//  - DemoStore: the preview page. Everything stays in this browser and no SMS is sent.
import { addDays, apply, can, isOpen, mobile, newNumber, parseNumber, today, TOWNS } from './rules.js';

export class AppError extends Error { constructor(code) { super(code); this.code = code; } }

class ServerStore {
  demo = false;
  async #call(path, body) {
    let res;
    try {
      res = await fetch('api/v1/' + path, { method: body === undefined ? 'GET' : 'POST', headers: body === undefined ? {} : { 'Content-Type': 'application/json', ...(this.setupKey ? { 'X-Setup-Key': this.setupKey } : {}) }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(20000) });
    } catch { throw new AppError('offline'); }
    const data = res.status === 204 ? null : await res.json().catch(() => null);
    if (!res.ok) throw new AppError(data?.code ?? (res.status === 401 ? 'loggedOut' : res.status === 429 ? 'tooMany' : 'server'));
    return data;
  }
  me() { return this.#call('me'); }
  logIn(phone, password) { return this.#call('login', { phone, password }); }
  logOut() { return this.#call('logout', {}); }
  setUp(b) { this.setupKey = b.setupKey; return this.#call('setup', b); }
  track(no, last4) { return last4 ? this.#call(`track/${encodeURIComponent(no)}/unlock`, { last4 }) : this.#call(`track/${encodeURIComponent(no)}`); }
  leaveNote(no, last4, note, date) { return this.#call(`track/${no}/note`, { last4, note, date: date || null }); }
  parcels() { return this.#call('parcels'); }
  book(b) { return this.#call('parcels', b); }
  act(p, action) { return this.#call(`parcels/${p.no}/actions`, { ...action, version: p.version }); }
  staff() { return this.#call('staff'); }
  addStaff(b) { return this.#call('staff', b); }
  setPassword(id, password) { return this.#call(`staff/${id}/password`, { password }); }
  setActive(id, active) { return this.#call(`staff/${id}/active`, { active }); }
  sms() { return this.#call('sms'); }
}

const KEY = 'kahapugyo.demo.1';
const OFFICE = { id: 'office', name: 'Maya Shrestha', phone: '9800000001', isOffice: true, active: true };
const copy = x => structuredClone(x);

class DemoStore {
  demo = true;
  sample = '';
  constructor() {
    try { this.d = JSON.parse(localStorage.getItem(KEY)); } catch { /* storage is off: start fresh each time */ }
    if (!this.d?.parcels) this.reset();
    this.sample = this.d.sample;
  }
  #save() { try { localStorage.setItem(KEY, JSON.stringify(this.d)); } catch { /* keeps working until the page closes */ } }

  reset() {
    const riders = [{ id: 'r1', name: 'Bikash Tamang', phone: '9800000002', isOffice: false, active: true }, { id: 'r2', name: 'Anju Rai', phone: '9800000003', isOffice: false, active: true }];
    this.d = { parcels: [], staff: [OFFICE, ...riders], sms: [], sample: '' };
    const H = 36e5, now = Date.now();
    const make = (hoursAgo, from, to, receiver, address, sender, contents, cod, fee, receiverPaysFee, steps, days = 3) => {
      let at = now - hoursAgo * H;
      const i = this.d.parcels.length;
      const p = this.#new({ sender: { name: sender, phone: `98000001${10 + i}`, town: from, address: 'Main road' }, receiver: { name: receiver, phone: `98000002${10 + i}`, town: to, address }, contents, weightKg: 1.5, cod, fee, receiverPaysFee, expectedOn: addDays(today(now), days) }, at);
      const gap = (hoursAgo * H - 20 * 60000) / steps.length;
      for (const s of steps) { at += gap; this.#do(p, s, at); }
      return p;
    };
    const go = t => ({ type: 'depart', town: t }), out = r => ({ type: 'out', riderId: r });
    make(3, 'Kathmandu', 'Biratnagar', 'Kiran Chaudhary', 'Traffic Chowk, ward 7', 'Asan Spice House', 'Spices, 2 packets', 1800, 220, true, [{ type: 'assign', riderId: 'r2' }], 4);
    make(30, 'Kathmandu', 'Dhangadhi', 'Laxmi Bhatta', 'Campus Road, ward 2', 'Newroad Mobile', 'Phone case and charger', 1450, 280, true, [{ type: 'pickUp' }, go('Bharatpur'), go('Nepalgunj')], 2);
    make(52, 'Birgunj', 'Kathmandu', 'Suman Karki', 'Baneshwor, near the temple', 'Terai Textiles', 'Cotton cloth, 5 m', 0, 200, false, [{ type: 'pickUp' }, go('Hetauda'), { type: 'delay', reason: 'road', date: addDays(today(now), 2) }], 0);
    make(40, 'Kathmandu', 'Pokhara', 'Gita Poudel', 'Mahendrapul, ward 9', 'Patan Books', 'School books', 960, 150, true, [{ type: 'pickUp' }, go('Bharatpur'), { type: 'arrive' }], 0);
    make(46, 'Lalitpur', 'Pokhara', 'Hari Adhikari', 'Prithvi Chowk, blue gate', 'Patan Handicraft', 'Brass lamp', 3200, 180, true, [{ type: 'pickUp' }, go('Tansen'), { type: 'arrive' }, out('r1'), { type: 'fail', reason: 'nobody' }], 0);
    make(70, 'Bhaktapur', 'Pokhara', 'Nabin Thapa', 'Lakeside 6', 'Bhaktapur Pottery', 'Clay cups, fragile', 1250, 150, true, [{ type: 'pickUp' }, go('Bharatpur'), { type: 'arrive' }, out('r1'), { type: 'deliver', receivedBy: 'Nabin', method: 'cash' }], 0);
    const star = make(44, 'Kathmandu', 'Pokhara', 'Sita Gurung', 'Lakeside 6, near the boat stand', 'Asan Shoes', 'Running shoes', 2500, 150, true, [{ type: 'pickUp' }, go('Bharatpur'), { type: 'arrive' }, out('r1')], 0);
    this.d.sample = this.sample = star.no;
    this.#save();
  }

  #new(b, now) {
    const due = b.cod + (b.receiverPaysFee ? b.fee : 0);
    const p = { no: newNumber(), version: 1, status: 'booked', ...b, due, money: due ? 'due' : 'none', rider: null, carrier: null, note: null, receivedBy: null, code: null, codeTries: 0, events: [{ at: new Date(now).toISOString(), kind: 'status', status: 'booked', by: OFFICE.name, town: b.sender.town }] };
    this.d.parcels.unshift(p);
    this.#text(p, 'book', now);
    return p;
  }
  #do(p, a, now, actor) {
    actor ??= can(p, a.type, OFFICE) || a.type === 'deliver' || a.type === 'fail' ? p.rider ?? OFFICE : OFFICE;
    const r = this.d.staff.find(s => s.id === a.riderId && s.active);
    if (a.type === 'deliver' && !actor.isOffice && a.code === undefined) a = { ...a, code: p.code };
    const error = apply(p, a, actor, r ? { id: r.id, name: r.name, phone: r.phone, isOffice: false } : null, String(Math.floor(Math.random() * 1e4)).padStart(4, '0'), now);
    if (!error) this.#text(p, a.type, now);
    return error;
  }
  #text(p, step, now) {
    const pay = p.due ? ` To pay: Rs ${p.due.toLocaleString('en-US')}.` : '';
    const [to, text] = {
      book: [p.receiver.phone, `${p.sender.name} sent you a parcel. Expected ${p.expectedOn}.${pay} Follow it with tracking number ${p.no}`],
      out: [p.receiver.phone, `Your parcel ${p.no} is out for delivery with ${p.rider?.name}, ${p.rider?.phone}.${pay} Give the code ${p.code} only when you have the parcel.`],
      fail: [p.receiver.phone, `We couldn't deliver your parcel today. Choose another day with tracking number ${p.no}`],
      deliver: [p.sender.phone, `Parcel ${p.no} for ${p.receiver.name} was delivered.`],
      sendBack: [p.sender.phone, `Parcel ${p.no} for ${p.receiver.name} is on its way back to you.`],
    }[step] ?? [];
    if (to) this.d.sms.unshift({ id: newNumber(), parcelNo: p.no, to, text: 'Kaha Pugyo: ' + text, at: new Date(now).toISOString(), state: 'waiting' });
  }
  #find(no) {
    const n = parseNumber(no); if (!n) throw new AppError('badNumber');
    const p = this.d.parcels.find(p => p.no === n); if (!p) throw new AppError('notFound');
    return p;
  }
  #check(p, last4) { if (!/^\d{4}$/.test(last4) || ![p.receiver.phone, p.sender.phone].some(x => x.endsWith(last4))) throw new AppError('wrongDigits'); }
  #view(p, open) {
    const riding = p.status === 'outForDelivery';
    return copy({ no: p.no, status: p.status, from: p.sender.town, to: p.receiver.town, expectedOn: p.expectedOn, carrier: p.carrier,
      events: p.events.filter(e => ['status', 'delay', 'handover'].includes(e.kind)).map(({ by, reason, ...e }) => ({ ...e, reason: e.status === 'delivered' ? null : reason })),
      details: open ? { senderName: p.sender.name, receiverName: p.receiver.name, address: p.receiver.address, contents: p.contents, due: p.due, money: p.money, riderName: riding ? p.rider?.name : null, riderPhone: riding ? p.rider?.phone : null, note: p.note, receivedBy: p.receivedBy } : null });
  }
  hint(no) { const p = this.d.parcels.find(p => p.no === no); return { last4: p?.receiver.phone.slice(-4), code: p?.code }; }

  as(role) { this.role = role; }
  get #actor() { return this.role === 'rider' ? this.d.staff.find(s => s.id === 'r1') : OFFICE; }
  async me() { return { me: null, needsSetup: false }; }
  async track(no, last4) { const p = this.#find(no); if (last4) this.#check(p, last4); return this.#view(p, !!last4); }
  async leaveNote(no, last4, note, date) {
    const p = this.#find(no); this.#check(p, last4);
    note = note.trim().slice(0, 200) || null;
    if (!isOpen(p) || p.status === 'returning') throw new AppError('notNow');
    const day = today(Date.now());
    if (date && (date < day || date > addDays(day, 14))) throw new AppError('needDate');
    if (!note && !date) throw new AppError('needNote');
    p.note = note; p.version++;
    p.events.push({ at: new Date().toISOString(), kind: 'note', status: p.status, by: p.receiver.name, reason: note, date });
    this.#save(); return this.#view(p, true);
  }
  async parcels() {
    const a = this.#actor;
    if (a.isOffice) return copy(this.d.parcels);
    return copy(this.d.parcels.filter(p => p.rider?.id === a.id && (['booked', 'pickedUp', 'outForDelivery', 'deliveryFailed'].includes(p.status) || p.money === 'withRider')));
  }
  async book(b) {
    const clean = c => { if (!c.name.trim()) throw new AppError('needName'); if (!mobile(c.phone)) throw new AppError('badPhone'); if (!TOWNS.includes(c.town)) throw new AppError('needTown'); if (!c.address.trim()) throw new AppError('needAddress'); return { ...c, phone: mobile(c.phone) }; };
    if (!(b.weightKg > 0 && b.weightKg <= 100)) throw new AppError('badWeight');
    if (!(b.cod >= 0 && b.cod <= 500000 && b.fee >= 0 && b.fee <= 100000)) throw new AppError('badMoney');
    if (!b.expectedOn || b.expectedOn < today(Date.now())) throw new AppError('needDate');
    const sender = clean(b.sender), receiver = clean(b.receiver);
    if (!b.contents.trim()) throw new AppError('needContents');
    const p = this.#new({ ...b, sender, receiver }, Date.now()); this.#save(); return copy(p);
  }
  async act(seen, action) {
    const p = this.#find(seen.no);
    if (p.version !== seen.version) throw new AppError('stale');
    const error = this.#do(p, action, Date.now(), this.#actor); this.#save();
    if (error) throw new AppError(error);
    return copy(p);
  }
  async staff() { return copy(this.d.staff); }
  async addStaff(b) {
    if (!b.name.trim()) throw new AppError('needName');
    const phone = mobile(b.phone); if (!phone) throw new AppError('badPhone');
    if (this.d.staff.some(s => s.phone === phone)) throw new AppError('phoneTaken');
    this.d.staff.push({ id: newNumber(), name: b.name.trim(), phone, isOffice: b.isOffice, active: true }); this.#save();
  }
  async setActive(id, active) { if (id === OFFICE.id) throw new AppError('notYourself'); this.d.staff.find(s => s.id === id).active = active; this.#save(); }
  async sms() { return { ready: false, messages: copy(this.d.sms).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 100) }; }
}

export const makeStore = () => (document.querySelector('meta[name=kaha-pugyo-demo]') ? new DemoStore() : new ServerStore());
