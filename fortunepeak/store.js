// Three places to keep the records, one interface: { start, put, remove, email }.
//  - ServerStore: the Fortunepeak server. Works offline and sends what you saved when the signal returns.
//  - PhoneStore: the public test link. Records stay in this phone's browser and go nowhere else.
//  - PageStore: the hosted preview on claude.ai, which has its own database and can't send email.

const load = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const save = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private browsing or full: keep going in memory */ } };

export class ServerStore {
  canEmail = true;
  #records = new Map(load('fp.records', []).map(r => [r.id, r]));
  #queue = load('fp.queue', []);
  #key = load('fp.key', '');
  #work = Promise.resolve();
  #retry = null;
  #wait = 5000;

  start(on) {
    this.on = on;
    if (this.#records.size) this.#emit(true);
    this.sync();
    addEventListener('online', () => this.sync());
    document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && this.sync());
    setInterval(() => document.visibilityState === 'visible' && this.sync(), 60000);
  }

  setKey(key) { this.#key = key.trim(); save('fp.key', this.#key); return this.sync(); }

  async put(record) { this.#push({ op: 'put', id: record.id, record }); }
  async remove(records) { for (const r of [...records].reverse()) this.#push({ op: 'delete', id: r.id }); }

  #push(change) {
    // Send only the latest version of a record that is still waiting.
    this.#queue = this.#queue.filter(q => q.sending || q.id !== change.id);
    this.#queue.push(change);
    this.#apply(change);
    this.#saveQueue();
    this.#emit(true);
    this.sync();
  }

  #apply({ op, id, record }) { op === 'put' ? this.#records.set(id, record) : this.#records.delete(id); }
  #saveQueue() { save('fp.queue', this.#queue.map(({ sending, ...q }) => q)); }
  #emit(ready) {
    save('fp.records', [...this.#records.values()]);
    this.on.change([...this.#records.values()], { ready, waiting: this.#queue.length });
  }

  // One sync at a time: send what's waiting in order, then read everything back.
  sync() { return (this.#work = this.#work.then(() => this.#sync())); }

  async #sync() {
    clearTimeout(this.#retry);
    try {
      while (this.#queue.length) {
        const change = this.#queue[0];
        change.sending = true;
        const res = await this.#call(`records/${change.id}`, change.op === 'put'
          ? { method: 'PUT', body: JSON.stringify(change.record) } : { method: 'DELETE' });
        change.sending = false;
        if (res.status === 401 || res.status === 403) return this.on.locked(res.problem);
        if (res.status >= 500 || res.status === 429) throw new Error(res.problem);
        this.#queue.shift();
        this.#saveQueue();
        if (!res.ok) this.on.error(res.problem);
      }
      const res = await this.#call('records');
      if (res.status === 401 || res.status === 403) return this.on.locked(res.problem);
      if (!res.ok) throw new Error(res.problem);
      this.#records = new Map(res.data.map(r => [r.id, r]));
      this.#queue.forEach(q => this.#apply(q)); // saved while we were reading
      this.#wait = 5000;
      this.#emit(true);
    } catch {
      this.#queue.forEach(q => { q.sending = false; });
      this.#emit(true);
      this.on.offline();
      this.#retry = setTimeout(() => this.sync(), this.#wait);
      this.#wait = Math.min(this.#wait * 2, 60000);
    }
  }

  async #call(path, options = {}) {
    const res = await fetch(`api/v1/${path}`, { ...options, headers: { 'Content-Type': 'application/json', 'X-Access-Key': this.#key }, signal: AbortSignal.timeout(20000) });
    const data = await res.json().catch(() => null);
    return { ok: res.ok, status: res.status, data, problem: data?.detail || `The server answered with an error (${res.status}).` };
  }

  async emailStatus() { const r = await this.#call('weekly-email'); if (!r.ok) throw new Error(r.problem); return r.data; }
  async emailNow() { await this.sync(); const r = await this.#call('weekly-email/send', { method: 'POST' }); if (!r.ok) throw new Error(r.problem); }

  async saveFile(filename, data) {
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([data], { type: 'text/csv' })), download: filename });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
}

export class PageStore {
  canEmail = false;
  #col = null;
  #writes = new Map();

  async start(on) {
    this.on = on;
    const slow = setTimeout(() => on.offline(), 10000);
    const db = await window.claude.use('db');
    if (!db) { clearTimeout(slow); on.locked('Sign in to Claude and open this page again to see your records.'); return; }
    this.#col = db.collection('records');
    this.#col.onSnapshot(snap => {
      if (!snap.metadata.fromCache) clearTimeout(slow);
      on.change(snap.docs.map(d => d.data()), { ready: !snap.metadata.fromCache || snap.size > 0, waiting: 0 });
    }, () => { clearTimeout(slow); on.locked('This page lost its connection to your records. Close it and open it again.'); });
  }

  // One write at a time per record.
  #write(id, job) {
    const next = (this.#writes.get(id) || Promise.resolve()).then(job).catch(e => {
      this.on.error(e.code === 'invalid_argument' ? "Not saved: you can view these records but not change them."
        : e.code === 'quota_exceeded' ? 'Not saved: this page is full. Delete old records or move to the installed version.'
        : 'Not saved. Check your connection and try again.');
    });
    this.#writes.set(id, next);
    return next;
  }

  async put(record) {
    if (!this.#col) return this.on.error('Not saved: still connecting. Try again in a moment.');
    return this.#write(record.id, () => this.#col.doc(record.id).set(record));
  }
  async remove(records) {
    if (!this.#col) return this.on.error('Not deleted: still connecting. Try again in a moment.');
    await Promise.all([...records].reverse().map(r => this.#write(r.id, () => this.#col.doc(r.id).delete())));
  }

  async saveFile(filename, data) {
    const downloads = await window.claude.use('downloads');
    if (!downloads) throw new Error("Downloads aren't available here.");
    await downloads.save({ filename, data });
  }
}

export class PhoneStore {
  canEmail = false;
  installable = true;
  lastDay = document.querySelector('meta[name=fortunepeak-test]').content; // the test works through this day, YYYY-MM-DD
  #records = new Map(load('fp.test.records', []).map(r => [r.id, r]));

  start(on) {
    this.on = on;
    this.#show();
    // The same page open in another tab.
    addEventListener('storage', e => { if (e.key === 'fp.test.records') { this.#records = new Map(load(e.key, []).map(r => [r.id, r])); this.#show(); } });
  }
  #show() { this.on.change([...this.#records.values()], { ready: true, waiting: 0 }); }
  #keep() {
    try { localStorage.setItem('fp.test.records', JSON.stringify([...this.#records.values()])); }
    catch { this.on.error("This browser isn't letting the app save. Turn off private browsing and try again."); }
    this.#show();
  }
  get ended() { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10) > this.lastDay; }
  async put(record) { if (this.ended) return this.#show(); this.#records.set(record.id, record); this.#keep(); }
  async remove(records) { if (this.ended) return this.#show(); records.forEach(r => this.#records.delete(r.id)); this.#keep(); }
  saveFile = ServerStore.prototype.saveFile;
}

export const makeStore = () => (window.claude?.use ? new PageStore() : document.querySelector('meta[name=fortunepeak-test]') ? new PhoneStore() : new ServerStore());
