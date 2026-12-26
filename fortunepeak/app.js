import * as L from './ledger.js';
import { makeStore } from './store.js';

const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const usd = c => (c < 0 ? '−$' : '$') + (Math.abs(c) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const usdShort = c => (c % 100 ? usd(c) : usd(c).slice(0, -3));
const qtyText = n => Number(n.toFixed(2)).toLocaleString('en-US');
const newId = () => crypto.randomUUID?.() ?? Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12);
const isoDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayText = iso => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', ...(y !== new Date().getFullYear() && { year: 'numeric' }) });
};
const pref = { get: k => { try { return localStorage.getItem('fp.' + k) || ''; } catch { return ''; } }, set: (k, v) => { try { localStorage.setItem('fp.' + k, v); } catch { /* fine without it */ } } };

const CATEGORIES = ['Plumbing', 'Electrical', 'Framing', 'Concrete', 'Roofing', 'HVAC', 'Drywall', 'Painting', 'Flooring', 'Permits & fees', 'Equipment rental', 'Other'];
const longDay = iso => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }); };
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const NAMES = { expense: 'Expense', material: 'Material', labor: 'Labor', payment: 'Client payment', loan: 'Loan', draw: 'Loan draw', account: 'Account', bankentry: 'Bank entry', project: 'Project' };

const store = makeStore();
const app = { records: [], ready: false, tab: 'home', project: pref.get('project'), filter: 'all', search: '', sheet: null, locked: '', offline: false, waiting: 0, email: null };

/* ---------- reading ---------- */
const of = kind => app.records.filter(r => r.kind === kind);
const byId = id => app.records.find(r => r.id === id);
const settings = () => byId('settings') || { kind: 'settings', id: 'settings', company: '', categories: [], emails: [], emailOn: false, emailDay: 1, emailHour: 7, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Chicago' };
const categories = () => {
  const mine = settings().categories;
  return mine.length ? mine : CATEGORIES;
};
const projects = () => of('project').sort((a, b) => !!a.done - !!b.done || a.name.localeCompare(b.name));
const inProject = r => !app.project || L.projectOf(r) === app.project;
const newest = (a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || 0) - (a.createdAt || 0);
const nameOf = id => byId(id)?.name || '';

const describe = r => ({
  expense: () => [r.vendor || r.category, r.vendor ? r.category : 'Expense'],
  material: () => [r.item, `${r.category}, ${qtyText(r.qty)}${r.unit ? ' ' + r.unit : ''} at ${usd(r.unitCents)}`],
  labor: () => [r.worker, `${r.category}, ${qtyText(r.hours)} hr at ${usd(r.rateCents)}`],
  payment: () => ['Client payment', r.note],
  draw: () => ['Loan draw', byId(r.loanId)?.lender || ''],
  bankentry: () => [r.note || (r.in ? 'Money in' : 'Money out'), nameOf(r.accountId)],
}[r.kind]());
const paidText = r => (r.kind === 'labor' && !r.paid ? 'unpaid' : r.method === 'check' && r.checkNo ? `check ${r.checkNo}` : r.method || '');

/* ---------- screens ---------- */
const row = (r, i, showDay) => {
  const [title, sub] = describe(r);
  const comesIn = L.cashEffect(r) > 0;
  const where = !app.project && r.projectId ? nameOf(r.projectId) : '';
  const left = [showDay && dayText(r.date), sub, where].filter(Boolean).join(' · ');
  return `<li style="--i:${i}"><button class="item" data-act="edit" data-id="${esc(r.id)}"><b>${esc(title)}</b><span class="num ${comesIn ? 'in' : ''}">${comesIn ? '+' : ''}${usd(L.cost(r))}</span><small>${esc(left)}</small><small class="${r.kind === 'labor' && !r.paid ? 'bad' : ''}">${esc(paidText(r))}</small></button></li>`;
};

function house(t) {
  const share = t.contract > 0 ? t.spent / t.contract : 0;
  const top = 18, base = 172, h = (base - top) * Math.min(share, 1), y = base - h;
  const pct = t.contract > 0 ? (share > 0 && share < 0.01 ? 'under 1%' : `${Math.round(share * 100)}%`) : '';
  const labelY = Math.min(Math.max(y, 40), 158);
  return `<svg class="house" viewBox="0 0 330 186" role="img" aria-label="${t.contract > 0 ? `${pct} of the contract is spent` : 'House outline'}">
    <defs><clipPath id="walls"><path d="M22 86 120 18l98 68v86H22Z"/></clipPath></defs>
    <g clip-path="url(#walls)"><rect class="fill" x="0" y="${y}" width="240" height="${h}"/></g>
    <path d="M22 86v86h196V86M8 95 120 18l112 77M164 48V26h20v36"/>
    <path class="thin" d="M22 86h196M71 86v86M169 86v86M120 18v68M71 86l49-68 49 68M100 172v-52h40v52M36 108h24v26H36ZM180 108h24v26h-24ZM0 172h330"/>
    ${t.contract > 0 ? `<path class="thin" d="M224 ${y}h26M250 ${y} L256 ${labelY}"/><text x="260" y="${labelY - 3}">${pct} spent</text><text x="260" y="${labelY + 13}">${share > 1 ? 'over contract' : 'of contract'}</text>` : ''}
  </svg>`;
}

const bars = map => {
  const list = Object.entries(map).sort((a, b) => b[1] - a[1]);
  const max = list[0]?.[1] || 1;
  return `<ul class="bars stagger">${list.map(([k, v], i) => `<li style="--i:${i}"><div class="row"><span>${esc(k)}</span><span class="num">${usd(v)}</span></div><div class="track"><i style="width:${Math.max(v / max * 100, 1)}%"></i></div></li>`).join('')}</ul>`;
};

const welcome = () => `<div class="wrap"><div class="empty"><h2>Start with a project</h2><p>Add the job and its contract cost. Then log what you buy, the hours people work and what the client pays.</p>
  <div class="btns"><button class="btn" data-act="new" data-kind="project">Add a project</button><button class="btn plain" data-act="sample">Try it with sample data</button></div></div></div>`;

const screens = {
  home() {
    if (!projects().length) return welcome();
    const t = L.total(app.records, app.project);
    const recent = app.records.filter(r => r.date && inProject(r) && r.kind !== 'bankentry').sort(newest).slice(0, 5);
    return `<section class="hero"><div><h1>${t.contractRemaining < 0 ? 'Client has paid more than the contract' : 'Contract balance remaining'}</h1>
      <p class="big">${usdShort(Math.abs(t.contractRemaining))}</p>
      <div class="split"><span><b>${usdShort(t.contract)}</b>contract cost</span><span><b>${usdShort(t.received)}</b>client has paid</span></div></div>${house(t)}</section>
    <div class="wrap">
      <div class="pair stagger">
        <div class="tile" style="--i:0"><span>Spent so far</span><span class="num">${usdShort(t.spent)}</span>${t.contract ? `<span class="${t.budgetLeft < 0 ? 'bad' : 'soft'}">${t.budgetLeft < 0 ? `${usdShort(-t.budgetLeft)} over the contract` : `${usdShort(t.budgetLeft)} under the contract`}</span>` : ''}</div>
        ${t.loanApproved ? `<button class="tile" style="--i:1" data-tab="money"><span>Loan left to draw</span><span class="num">${usdShort(t.loanRemaining)}</span><span class="soft">${usdShort(t.loanDrawn)} drawn of ${usdShort(t.loanApproved)}</span></button>` : ''}
        ${t.laborOwed ? `<button class="tile" style="--i:2" data-act="pay"><span>Unpaid labor</span><span class="num bad">${usdShort(t.laborOwed)}</span><span class="go">Pay workers</span></button>` : ''}
      </div>
      <section><div class="head"><h2>Spending by category</h2></div>${t.spent ? bars(t.byCategory) : '<p class="soft">Nothing spent yet. Tap the yellow button to add the first expense.</p>'}</section>
      ${recent.length ? `<section><div class="head"><h2>Latest</h2><button class="link" data-tab="records">See all</button></div><ul class="list">${recent.map((r, i) => row(r, i, true)).join('')}</ul></section>` : ''}
    </div>`;
  },

  records() {
    if (!projects().length) return welcome();
    const chips = [['all', 'All'], ['expense', 'Expenses'], ['material', 'Materials'], ['labor', 'Labor'], ['payment', 'Client paid']];
    return `<div class="wrap" style="gap:12px"><label class="field"><span class="sr">Search records</span><input id="search" type="search" placeholder="Search name, category, check no." value="${esc(app.search)}" autocomplete="off"></label>
      <div class="chips" role="group" aria-label="Show">${chips.map(([k, n]) => `<button data-act="filter" data-filter="${k}" aria-pressed="${app.filter === k}">${n}</button>`).join('')}</div><div id="results">${results()}</div></div>`;
  },

  money() {
    const loans = of('loan').filter(inProject);
    const accounts = of('account').sort((a, b) => a.name.localeCompare(b.name));
    const t = L.total(app.records, app.project);
    const draws = of('draw').filter(inProject).sort(newest);
    const bank = of('bankentry').sort(newest);
    return `<div class="wrap">
      <section><div class="head"><h2>Loans</h2><button class="link" data-act="new" data-kind="loan">Add loan</button></div>
        ${loans.map(l => {
          const left = L.loanLeft(app.records, l), drawn = l.amountCents - left;
          return `<article class="card"><div class="row"><h3>${esc(l.lender)}</h3><span class="tag">${l.approved ? 'Approved' : 'Waiting for approval'}</span></div>
            ${app.project ? '' : `<p class="soft">${esc(nameOf(l.projectId))}</p>`}
            ${l.approved ? `<div><span class="num" style="font-size:30px">${usdShort(left)}</span> left to draw</div><div class="track"><i style="width:${drawn / l.amountCents * 100}%"></i></div><div class="row soft"><span>${usdShort(drawn)} drawn</span><span>${usdShort(l.amountCents)} approved</span></div>` : `<div><span class="num" style="font-size:30px">${usdShort(l.amountCents)}</span> requested</div>`}
            <div class="btns">${l.approved && left > 0 ? `<button class="btn" data-act="new" data-kind="draw" data-loan="${esc(l.id)}">Add a draw</button>` : ''}<button class="btn plain" data-act="edit" data-id="${esc(l.id)}">Edit loan</button></div></article>`;
        }).join('') || '<p class="soft">No loans yet. Add one to track the approved amount, each draw and what is left.</p>'}
        ${draws.length ? `<ul class="list" style="margin-top:12px">${draws.map((r, i) => row(r, i, true)).join('')}</ul>` : ''}</section>
      <section><div class="head"><h2>Bank and cash</h2><button class="link" data-act="new" data-kind="account">Add account</button></div>
        ${accounts.length ? `<ul class="list">${accounts.map((a, i) => { const b = L.balance(app.records, a); return `<li style="--i:${i}"><button class="item" data-act="edit" data-id="${esc(a.id)}"><b>${esc(a.name)}</b><span class="num ${b < 0 ? 'bad' : ''}">${usd(b)}</span></button></li>`; }).join('')}</ul>
          <button class="link" data-act="new" data-kind="bankentry">Add a deposit or withdrawal</button>` : '<p class="soft">Add your checking account or cash box by nickname. When you pick it on an expense or payment, its balance updates here.</p>'}
        ${bank.length ? `<ul class="list">${bank.slice(0, 10).map((r, i) => row(r, i, true)).join('')}</ul>` : ''}</section>
      <section><div class="head"><h2>How you paid</h2></div>${Object.keys(t.byMethod).length ? bars(Object.fromEntries(Object.entries(t.byMethod).map(([k, v]) => [k[0].toUpperCase() + k.slice(1), v]))) : '<p class="soft">Cash, card and check totals show here once you add an expense.</p>'}</section>
    </div>`;
  },

  more() {
    const s = settings(), e = app.email;
    const sample = app.records.some(r => r.sample);
    const when = d => new Date(d).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
    return `<div class="wrap">
      <section><div class="head"><h2>Projects</h2><button class="link" data-act="new" data-kind="project">Add project</button></div>
        <ul class="list">${projects().map((p, i) => { const t = L.total(app.records, p.id); return `<li style="--i:${i}"><button class="item" data-act="edit" data-id="${esc(p.id)}"><b>${esc(p.name)}</b><span class="num">${usdShort(p.contractCents || 0)}</span><small>${esc([p.client, p.done && 'finished'].filter(Boolean).join(', '))}</small><small>${usdShort(t.contractRemaining)} left</small></button></li>`; }).join('')}</ul></section>
      <section class="card"><h2>Weekly email</h2>
        <p>${s.emailOn && s.emails.length ? `Every ${DAYS[s.emailDay]} at ${hourText(s.emailHour)} to ${esc(s.emails.join(', '))}.` : 'Off. Turn it on to get last week’s spending, balances and a spreadsheet of every entry by email.'}</p>
        ${!store.canEmail ? '<p><b>This test version can’t send email.</b> The installed version sends it by itself with these settings.</p>'
          : !e ? '' : !e.configured ? '<p class="bad">The server has no mail account yet, so nothing will be sent. The README shows how to add one.</p>'
          : `${e.lastError ? `<p class="bad">The last try failed: ${esc(e.lastError)}</p>` : ''}<p class="soft">${[e.lastSentAt && `Last sent ${when(e.lastSentAt)}.`, e.nextAt && `Next one ${when(e.nextAt)}.`].filter(Boolean).join(' ')}</p>`}
        <div class="btns"><button class="btn" data-act="email">Email settings</button>${store.canEmail && e?.configured && s.emails.length ? '<button class="btn plain" data-act="email-now">Send it now</button>' : ''}</div></section>
      <section><div class="head"><h2>Categories</h2><button class="link" data-act="categories">Edit list</button></div><p class="soft">${esc(categories().join(', '))}</p></section>
      <section><div class="head"><h2>Your data</h2></div><p class="soft">Download every record as a spreadsheet file for your accountant or as a backup.</p>
        <div class="btns" style="margin-top:12px"><button class="btn plain" data-act="export">Download spreadsheet</button>${sample ? '<button class="btn danger" data-act="sample-off">Remove sample data</button>' : ''}</div></section>
    </div>`;
  },
};

const hourText = h => `${h % 12 || 12} ${h < 12 ? 'am' : 'pm'}`;

function results() {
  const q = app.search.trim().toLowerCase();
  const kinds = app.filter === 'all' ? ['expense', 'material', 'labor', 'payment', 'draw'] : [app.filter];
  const list = app.records.filter(r => kinds.includes(r.kind) && inProject(r)
    && (!q || [...describe(r), r.category, r.note, r.checkNo, r.method, nameOf(r.projectId), usd(L.cost(r))].join(' ').toLowerCase().includes(q))).sort(newest);
  if (!list.length) return `<p class="empty soft">${q ? `Nothing matches “${esc(app.search.trim())}”.` : 'Nothing here yet. Tap the yellow button to add a record.'}</p>`;

  let html = '';
  if (app.filter === 'material') {
    const stock = {};
    for (const r of list) {
      const s = (stock[`${r.item.toLowerCase()}|${r.unit}`] ??= { item: r.item, unit: r.unit, left: 0 });
      s.left += r.qty - r.usedQty;
    }
    const left = Object.values(stock).filter(s => s.left > 0.004);
    html += `<section class="card"><h3>Left on site</h3>${left.length ? left.map(s => `<div class="row"><span>${esc(s.item)}</span><span class="num">${qtyText(s.left)} ${esc(s.unit)}</span></div>`).join('') : '<p class="soft">Everything you bought is used up.</p>'}</section>`;
  }
  const sum = list.filter(L.isCost).reduce((s, r) => s + L.cost(r), 0);
  if (sum && (q || app.filter !== 'all')) html += `<p class="sum" style="margin-top:16px"><span>${list.length} ${list.length === 1 ? 'record' : 'records'}</span><span class="num">${usd(sum)}</span></p>`;

  // Long books stay quick: draw the newest 200 and let search reach the rest.
  let day = '', i = 0;
  for (const r of list.slice(0, 200)) {
    if (r.date !== day) { html += `${day ? '</ul>' : ''}<h3 class="day">${dayText(r.date)}</h3><ul class="list">`; day = r.date; }
    html += row(r, i++);
  }
  return html + '</ul>' + (list.length > 200 ? `<p class="soft">Showing the newest 200 of ${list.length}. Search to find older ones.</p>` : '');
}

function lockedScreen() {
  return `<div class="wrap"><form class="empty" id="key-form"><h2>${store.canEmail ? 'Unlock your records' : 'Records not available'}</h2><p>${esc(app.locked)}</p>
    ${store.canEmail ? '<label class="field" style="width:100%"><span>Access key</span><input id="key" type="password" autocomplete="current-password" required></label><button class="btn">Unlock</button>' : ''}</form></div>`;
}

const endedScreen = () => `<div class="wrap"><div class="empty"><h2>The test period has ended</h2><p>This test version worked until ${longDay(store.lastDay)}. To keep using Fortunepeak, contact the person who sent you this link and agree to the terms for the full version.</p>
  ${app.records.some(r => r.date) ? '<p>You can still download what you entered.</p><button class="btn" data-act="export">Download my records</button>' : ''}</div></div>`;

function render(enter = false) {
  $('.tabs').hidden = $('.pick').hidden = !!store.ended;
  if (store.ended) { closeSheet(); $('#notice').hidden = true; $('#view').innerHTML = endedScreen(); return; }
  if (app.project && app.ready && !byId(app.project)) { app.project = ''; pref.set('project', ''); }
  const pick = $('#project-pick');
  pick.innerHTML = `<option value="">All projects</option>${projects().map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}`;
  pick.value = app.project;
  pick.disabled = !projects().length;
  document.querySelectorAll('.tabs [data-tab]').forEach(b => (b.dataset.tab === app.tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));

  const notice = app.offline ? (app.waiting ? `No connection. ${app.waiting} ${app.waiting === 1 ? 'change is' : 'changes are'} saved on this phone and will be sent later.` : 'No connection. You may be seeing older records.')
    : app.records.some(r => r.sample) ? 'You’re looking at sample data. Remove it under More.' : store.installable ? `Test version, works until ${longDay(store.lastDay)}. Records stay on this phone only.` : '';
  $('#notice').hidden = !notice;
  $('#notice').textContent = notice;

  const view = $('#view');
  if (!enter && document.activeElement?.id === 'search') { $('#results').innerHTML = results(); return; } // don't close the keyboard
  if (app.locked && document.activeElement?.id === 'key') return;
  view.classList.toggle('enter', enter);
  view.innerHTML = app.locked ? lockedScreen() : !app.ready ? `<p class="loading">${app.offline ? 'Can’t reach your records. Still trying…' : 'Opening your records…'}</p>` : screens[app.tab]();
}

function go(tab) {
  app.tab = tab;
  render(true);
  scrollTo(0, 0);
  if (tab === 'more') loadEmail();
}

async function loadEmail() {
  if (!store.canEmail) return;
  try { app.email = await store.emailStatus(); if (app.tab === 'more') render(); } catch { /* the notice already says there's no connection */ }
}

/* ---------- forms ---------- */
const F = {
  project: { k: 'projectId', label: 'Project', type: 'select', options: () => projects().map(p => [p.id, p.name]), required: true },
  date: { k: 'date', label: 'Date', type: 'date', required: true },
  category: { k: 'category', label: 'Category', type: 'select', options: r => [...new Set([...categories(), r.category].filter(Boolean))].map(c => [c, c]), required: true },
  method: { k: 'method', label: 'Paid by', type: 'seg', options: [['cash', 'Cash'], ['card', 'Card'], ['check', 'Check']], required: true },
  checkNo: { k: 'checkNo', label: 'Check number', type: 'text', max: 30, when: v => v.method === 'check' && v.paid !== false },
  account: (label = 'From account') => ({ k: 'accountId', label, type: 'select', options: () => [['', 'None'], ...of('account').map(a => [a.id, a.name])], when: v => of('account').length > 0 && v.paid !== false }),
  note: { k: 'note', label: 'Note', type: 'area', max: 500 },
  amount: (label = 'Amount') => ({ k: 'amountCents', label, type: 'money', required: true }),
};

const FORMS = {
  project: [{ k: 'name', label: 'Project name', type: 'text', required: true, max: 100 }, { k: 'contractCents', label: 'Contract cost', type: 'money', zero: true }, { k: 'client', label: 'Client', type: 'text', max: 100 }, { k: 'address', label: 'Address', type: 'text', max: 200 }, { k: 'done', label: 'This project is finished', type: 'check', editOnly: true }],
  expense: [F.amount(), F.category, F.method, F.checkNo, { k: 'vendor', label: 'Paid to', type: 'text', max: 100, list: () => seen('vendor') }, F.date, F.project, F.account(), F.note],
  material: [{ k: 'item', label: 'Item', type: 'text', required: true, max: 100, list: () => seen('item') }, [{ k: 'qty', label: 'Quantity bought', type: 'number', required: true }, { k: 'unit', label: 'Unit', type: 'text', max: 20, hint: 'ft, bags, pcs' }], [{ k: 'unitCents', label: 'Price each', type: 'money', zero: true, required: true }, { k: 'taxCents', label: 'Tax', type: 'money', zero: true }], { type: 'sum' }, F.category, F.method, F.checkNo, { k: 'usedQty', label: 'Used so far', type: 'number', zero: true }, { k: 'vendor', label: 'Supplier', type: 'text', max: 100, list: () => seen('vendor') }, F.date, F.project, F.account(), F.note],
  labor: [{ k: 'worker', label: 'Worker', type: 'text', required: true, max: 100, list: () => seen('worker') }, [{ k: 'hours', label: 'Hours', type: 'number', required: true }, { k: 'rateCents', label: 'Rate per hour', type: 'money', required: true }], { type: 'sum' }, F.category, F.date, F.project, { k: 'paid', label: 'Already paid', type: 'check' }, { ...F.method, when: v => v.paid }, F.checkNo, F.account(), F.note],
  payment: [F.amount('Amount the client paid'), F.method, F.checkNo, F.date, F.project, F.account('Into account'), F.note],
  loan: [{ k: 'lender', label: 'Bank or lender', type: 'text', required: true, max: 100 }, F.amount('Loan amount'), F.project, { k: 'approved', label: 'Loan is approved', type: 'check' }, { k: 'approvedOn', label: 'Approved on', type: 'date', when: v => v.approved }],
  draw: [{ k: 'loanId', label: 'Loan', type: 'select', required: true, options: () => of('loan').filter(l => l.approved).map(l => [l.id, `${l.lender}, ${nameOf(l.projectId)}`]) }, F.amount('Draw amount'), { type: 'left' }, F.date, F.account('Into account'), F.note],
  account: [{ k: 'name', label: 'Nickname', type: 'text', required: true, max: 60, hint: 'Checking, Cash box' }, { k: 'openingCents', label: 'Balance today', type: 'money', zero: true, minus: true }],
  bankentry: [{ k: 'in', label: 'Direction', type: 'seg', options: [['in', 'Money in'], ['out', 'Money out']], required: true }, F.amount(), { ...F.account('Account'), required: true, options: () => of('account').map(a => [a.id, a.name]) }, F.date, { ...F.note, label: 'What for' }],
};
const flat = kind => FORMS[kind].flat().filter(f => f.k);
const seen = key => [...new Set(app.records.filter(r => r[key]).sort(newest).map(r => r[key]))].slice(0, 30);

function starter(kind, extra) {
  const open = projects().filter(p => !p.done);
  const last = byId(pref.get('last-project'));
  const r = { kind, id: newId(), createdAt: Date.now(), date: isoDay(), method: pref.get('method') || 'card', projectId: app.project || (last?.kind === 'project' ? last.id : '') || open[0]?.id || '', approvedOn: isoDay(), in: true, ...(kind === 'labor' && { paid: false }), ...extra };
  if (kind === 'draw') r.loanId ||= of('loan').find(l => l.approved && inProject(l) && L.loanLeft(app.records, l) > 0)?.id;
  if (kind === 'bankentry') r.accountId = of('account')[0]?.id;
  return r;
}

const shown = (f, v) => (v === undefined || v === null ? '' : f.type === 'money' ? (v === 0 && !f.minus ? '' : (v / 100).toFixed(2).replace(/\.00$/, '')) : f.k === 'in' ? (v === false || v === 'out' ? 'out' : 'in') : v);

function fieldHtml(f, r, isNew) {
  if (Array.isArray(f)) return `<div class="two">${f.map(x => fieldHtml(x, r, isNew)).join('')}</div>`;
  if (f.type === 'sum') return '<p class="sum" aria-live="polite"><span>Total</span><output class="num" id="sum">$0.00</output></p>';
  if (f.type === 'left') return '<p class="soft" id="left" aria-live="polite"></p>';
  if (f.editOnly && isNew) return '';
  const v = shown(f, r[f.k]), id = `f-${f.k}`, err = `<span class="err" id="e-${f.k}" hidden></span>`, req = `aria-describedby="e-${f.k}"`;
  if (f.type === 'check') return `<label class="check" data-f="${f.k}"><input type="checkbox" id="${id}" ${v ? 'checked' : ''}>${f.label}</label>`;
  if (f.type === 'seg') return `<fieldset class="field" data-f="${f.k}"><legend>${f.label}</legend><div class="seg">${f.options.map(([k, n]) => `<label><input type="radio" name="${f.k}" id="${id}-${k}" value="${k}" ${v === k ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div>${err}</fieldset>`;
  const attrs = `id="${id}" ${req} ${f.max ? `maxlength="${f.max}"` : ''} autocomplete="off"`;
  const input = f.type === 'select' ? `<select ${attrs}>${f.options(r).map(([k, n]) => `<option value="${esc(k)}" ${k === v ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>`
    : f.type === 'area' ? `<textarea ${attrs}>${esc(v)}</textarea>`
    : f.type === 'money' ? `<span class="money"><input ${attrs} inputmode="${f.minus ? 'text' : 'decimal'}" placeholder="0.00" value="${esc(v)}"></span>`
    : f.type === 'number' ? `<input ${attrs} inputmode="decimal" placeholder="0" value="${esc(v)}">`
    : `<input ${attrs} type="${f.type}" value="${esc(v)}" ${f.hint ? `placeholder="${f.hint}"` : ''} ${f.list ? `list="l-${f.k}"` : ''}>${f.list ? `<datalist id="l-${f.k}">${f.list().map(x => `<option value="${esc(x)}">`).join('')}</datalist>` : ''}`;
  return `<label class="field" data-f="${f.k}"><span>${f.label}</span>${input}${err}</label>`;
}

/** What's typed right now. Amounts and numbers stay null when they can't be read. */
function readForm(kind, base) {
  const r = { ...base };
  for (const f of flat(kind)) {
    const el = f.type === 'seg' ? $(`[name="${f.k}"]:checked`, sheet) : $(`#f-${f.k}`, sheet);
    if (!el && f.type !== 'seg') continue;
    r[f.k] = f.type === 'check' ? el.checked
      : f.type === 'money' ? (el.value.trim() === '' && f.zero && !f.required ? 0 : L.parseMoney(el.value))
      : f.type === 'number' ? (el.value.trim() === '' ? (f.zero ? 0 : null) : /^\d*\.?\d{0,2}$/.test(el.value.trim().replace(/,/g, '')) ? Number(el.value.trim().replace(/,/g, '')) : null)
      : f.type === 'seg' ? el?.value || ''
      : el.value.trim();
  }
  return r;
}

const sheet = $('#sheet');

function openSheet(html, from) {
  const box = from?.getBoundingClientRect?.();
  const wasOpen = sheet.open;
  sheet.innerHTML = html;
  if (!wasOpen) sheet.showModal();
  if (box?.width) {
    // M5: the sheet grows out of the button that opened it.
    const at = sheet.getBoundingClientRect();
    sheet.style.setProperty('--ox', `${box.left + box.width / 2 - at.left}px`);
    sheet.style.setProperty('--oy', `${box.top + box.height / 2 - at.top}px`);
  }
  sheet.scrollTop = 0;
}
const closeX = '<button type="button" class="x" data-act="close" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>';
const frame = (title, body, footer, id) => `<form class="sheet" id="${id}" novalidate><header><h2 id="sheet-title">${title}</h2>${closeX}</header>${body}<footer>${footer}</footer></form>`;

function openForm(record, isNew, from) {
  const { kind } = record;
  app.sheet = { type: 'record', record, isNew };
  openSheet(frame(`${isNew ? 'Add' : 'Edit'} ${NAMES[kind].toLowerCase()}`, FORMS[kind].map(f => fieldHtml(f, record, isNew)).join(''),
    `${isNew ? '' : '<button type="button" class="btn danger" data-act="delete">Delete</button>'}<button class="btn">Save</button>`, 'record-form'), from);
  refreshForm();
}

/** Shows and hides fields and keeps the running total right while the person types. */
function refreshForm() {
  const { record } = app.sheet, v = readForm(record.kind, record);
  for (const f of flat(record.kind)) { const el = $(`[data-f="${f.k}"]`, sheet); if (el && f.when) el.hidden = !f.when(v); }
  if ($('#sum', sheet)) $('#sum', sheet).textContent = usd(record.kind === 'labor' ? L.times(v.hours || 0, v.rateCents || 0) : L.times(v.qty || 0, v.unitCents || 0) + (v.taxCents || 0));
  if ($('#left', sheet)) { const loan = byId(v.loanId); $('#left', sheet).textContent = loan ? `${usd(L.loanLeft(app.records, loan, record.id) - (v.amountCents || 0))} left after this draw` : ''; }
}

function problems(r) {
  const bad = {};
  for (const f of flat(r.kind)) {
    const el = $(`[data-f="${f.k}"]`, sheet);
    if (!el || el.hidden) continue;
    const v = r[f.k];
    if (f.type === 'money' && (v === null || v > 1e11 || (v < 0 && !f.minus))) bad[f.k] = 'Enter an amount like 1,250.00.';
    else if (f.type === 'money' && f.required && !f.zero && v === 0) bad[f.k] = 'Enter an amount above $0.';
    else if (f.type === 'number' && (v === null || (!f.zero && v <= 0))) bad[f.k] = 'Enter a number, like 7.5.';
    else if (f.required && f.type === 'date' && !/^20\d\d-/.test(v)) bad[f.k] = 'Pick a date.';
    else if (f.required && (v === '' || v === undefined)) bad[f.k] = f.type === 'select' || f.type === 'seg' ? 'Pick one.' : 'Fill this in.';
  }
  if (r.kind === 'labor' && r.hours > 1000) bad.hours = 'That’s over 1,000 hours.';
  if (r.kind === 'material' && !bad.usedQty && r.usedQty > r.qty) bad.usedQty = `You only bought ${qtyText(r.qty || 0)}.`;
  if (r.kind === 'draw' && !bad.amountCents && byId(r.loanId)) {
    const left = L.loanLeft(app.records, byId(r.loanId), r.id);
    if (r.amountCents > left) bad.amountCents = `Only ${usd(left)} is left on this loan.`;
  }
  if (r.kind === 'loan' && byId(r.id)) {
    const drawn = byId(r.id).amountCents - L.loanLeft(app.records, byId(r.id));
    if (r.amountCents < drawn && !bad.amountCents) bad.amountCents = `${usd(drawn)} is already drawn, so the loan can’t be less.`;
    else if (drawn && !r.approved) bad.amountCents = 'Money has been drawn, so this loan has to stay approved.';
    else if (drawn && r.projectId !== byId(r.id).projectId) bad.projectId = 'This loan has draws, so it can’t move to another project.';
  }
  return bad;
}

function submitRecord() {
  const { record, isNew } = app.sheet;
  const r = readForm(record.kind, record);
  if (r.kind === 'bankentry') r.in = r.in === 'in';
  const bad = problems(r);
  sheet.querySelectorAll('.err').forEach(e => { e.hidden = true; });
  sheet.querySelectorAll('[aria-invalid]').forEach(e => e.removeAttribute('aria-invalid'));
  for (const [k, text] of Object.entries(bad)) { const e = $(`#e-${k}`, sheet); if (e) { e.textContent = text; e.hidden = false; } $(`#f-${k}`, sheet)?.setAttribute('aria-invalid', 'true'); }
  const first = Object.keys(bad)[0];
  if (first) { ($(`#f-${first}`, sheet) || $(`[name="${first}"]`, sheet))?.focus(); return; }

  // Keep only the fields this kind of record has.
  const clean = { kind: r.kind, id: r.id, createdAt: r.createdAt || Date.now(), ...(r.sample && { sample: true }) };
  for (const f of flat(r.kind)) { const el = $(`[data-f="${f.k}"]`, sheet); clean[f.k] = el?.hidden ? (f.type === 'check' ? false : f.type === 'date' ? null : '') : r[f.k] ?? (f.type === 'check' ? false : ''); }
  if (r.kind === 'draw') clean.projectId = byId(r.loanId).projectId;
  if (clean.method) pref.set('method', clean.method);
  if (clean.projectId) pref.set('last-project', clean.projectId);

  store.put(clean);
  closeSheet();
  toast(isNew ? `${NAMES[r.kind]} added` : 'Changes saved');
}

function removeCurrent(from) {
  const id = app.sheet.record.id, record = byId(id);
  if (!record) return closeSheet();
  const gone = L.withDependents(app.records, id);
  if (gone.length > 1) {
    app.sheet = { type: 'confirm', id };
    openSheet(frame(`Delete ${esc(record.name || record.lender)}?`, `<p>This also deletes ${gone.length - 1} ${gone.length === 2 ? 'record that belongs' : 'records that belong'} to it. You can’t undo this.</p>`,
      `<button type="button" class="btn plain" data-act="close">Keep it</button><button class="btn danger">Delete all ${gone.length}</button>`, 'confirm-form'), from);
    return;
  }
  store.remove(gone);
  closeSheet();
  toast(`${NAMES[record.kind]} deleted`, 'Undo', () => store.put({ ...record }));
}

function closeSheet() { app.sheet = null; if (sheet.open) sheet.close(); }

function openAddMenu(from) {
  if (!projects().length) return openForm(starter('project'), true, from);
  app.sheet = { type: 'menu' };
  const items = [['expense', 'Expense', 'Anything you paid for'], ['material', 'Materials', 'Bought for the job'], ['labor', 'Labor hours', 'Who worked, how long'], ['payment', 'Client payment', 'Money you received'],
    of('loan').some(l => l.approved) ? ['draw', 'Loan draw', 'Money from the bank'] : ['loan', 'Loan', 'Approved amount'], ['project', 'Project', 'A new job']];
  openSheet(`<div class="sheet"><header><h2 id="sheet-title">What are you adding?</h2>${closeX}</header><div class="menu">${items.map(([k, n, s]) => `<button type="button" data-act="new" data-kind="${k}">${n}<small>${s}</small></button>`).join('')}</div></div>`, from);
}

function openPay(from) {
  const owed = {};
  of('labor').filter(r => !r.paid && inProject(r)).forEach(r => { (owed[r.worker] ??= []).push(r); });
  app.sheet = { type: 'pay' };
  openSheet(frame('Pay workers', `<p>Pick who you paid. Their unpaid hours will be marked as paid.</p><div>${Object.entries(owed).map(([w, list], i) =>
    `<label class="check"><input type="checkbox" id="pay-${i}" value="${esc(w)}"><span style="flex:1">${esc(w)}<br><small class="soft">${qtyText(list.reduce((s, r) => s + r.hours, 0))} hours</small></span><span class="num" style="font-size:20px">${usd(list.reduce((s, r) => s + L.cost(r), 0))}</span></label>`).join('')}</div>
    <span class="err" id="e-pay" hidden>Pick at least one worker.</span>${[{ ...F.method }, F.checkNo, F.account()].filter(f => f.k !== 'accountId' || of('account').length).map(f => fieldHtml(f, { method: pref.get('method') || 'cash' }, true)).join('')}`, '<button class="btn">Mark as paid</button>', 'pay-form'), from);
  $('[data-f="checkNo"]', sheet).hidden = $('[name=method]:checked', sheet)?.value !== 'check';
}

function submitPay() {
  const who = new Set([...sheet.querySelectorAll('[id^="pay-"]:checked')].map(e => e.value));
  if (!who.size) { $('#e-pay').hidden = false; return; }
  const method = $('[name=method]:checked', sheet).value;
  const list = of('labor').filter(r => !r.paid && inProject(r) && who.has(r.worker));
  list.forEach(r => store.put({ ...r, paid: true, method, checkNo: method === 'check' ? $('#f-checkNo').value.trim() : '', accountId: $('#f-accountId')?.value || '' }));
  closeSheet();
  toast(`${usd(list.reduce((s, r) => s + L.cost(r), 0))} marked as paid`, 'Undo', () => list.forEach(r => store.put(r)));
}

function openEmail(from) {
  const s = settings();
  const zones = [...new Set([s.timeZone, 'America/New_York', 'America/Chicago', 'America/Denver', 'America/Phoenix', 'America/Los_Angeles', 'America/Anchorage', 'Pacific/Honolulu'])];
  app.sheet = { type: 'email' };
  openSheet(frame('Weekly email', `<label class="check"><input type="checkbox" id="s-on" ${s.emailOn ? 'checked' : ''}>Send it every week</label>
    <label class="field"><span>Send to (one address per line)</span><textarea id="s-emails" inputmode="email" autocapitalize="off" placeholder="you@company.com">${esc(s.emails.join('\n'))}</textarea><span class="err" id="e-emails" hidden></span></label>
    <div class="two"><label class="field"><span>Day</span><select id="s-day">${DAYS.map((d, i) => `<option value="${i}" ${i === s.emailDay ? 'selected' : ''}>${d}</option>`).join('')}</select></label>
    <label class="field"><span>Time</span><select id="s-hour">${Array.from({ length: 24 }, (_, h) => `<option value="${h}" ${h === s.emailHour ? 'selected' : ''}>${hourText(h)}</option>`).join('')}</select></label></div>
    <label class="field"><span>Time zone</span><select id="s-zone">${zones.map(z => `<option ${z === s.timeZone ? 'selected' : ''}>${esc(z)}</option>`).join('')}</select></label>
    <label class="field"><span>Company name on the email</span><input id="s-company" maxlength="100" value="${esc(s.company)}"></label>
    <p class="soft">Each email covers the seven days before it goes out.</p>`, '<button class="btn">Save</button>', 'email-form'), from);
}

function submitEmail() {
  const emails = [...new Set($('#s-emails').value.split(/[\s,;]+/).filter(Boolean))], on = $('#s-on').checked;
  const wrong = emails.find(e => !/^[^@\s,;<>"()]+@[^@\s,;<>"().]+(\.[^@\s,;<>"().]+)+$/.test(e));
  const text = wrong ? `“${wrong}” isn’t a full email address.` : on && !emails.length ? 'Add at least one address.' : emails.length > 10 ? 'Ten addresses is the most.' : '';
  if (text) { $('#e-emails').textContent = text; $('#e-emails').hidden = false; $('#s-emails').focus(); return; }
  store.put({ ...settings(), emails, emailOn: on, emailDay: +$('#s-day').value, emailHour: +$('#s-hour').value, timeZone: $('#s-zone').value, company: $('#s-company').value.trim() });
  closeSheet();
  toast('Email settings saved');
  if (store.canEmail) store.sync().then(loadEmail);
}

function openCategories(from) {
  app.sheet = { type: 'categories' };
  openSheet(frame('Categories', `<label class="field"><span>One per line</span><textarea id="c-list" rows="14">${esc(categories().join('\n'))}</textarea><span class="err" id="e-list" hidden></span></label><p class="soft">Records you already saved keep their category.</p>`, '<button class="btn">Save</button>', 'categories-form'), from);
}

function submitCategories() {
  const list = [...new Set($('#c-list').value.split('\n').map(s => s.trim()).filter(Boolean))];
  const text = !list.length ? 'Keep at least one category.' : list.length > 60 ? 'Sixty categories is the most.' : list.some(c => c.length > 60) ? 'Keep each name under 60 letters.' : '';
  if (text) { $('#e-list').textContent = text; $('#e-list').hidden = false; return; }
  store.put({ ...settings(), categories: list });
  closeSheet();
  toast('Categories saved');
}

async function exportCsv() {
  const head = ['Date', 'Project', 'Type', 'Category', 'Description', 'Quantity or hours', 'Price or rate', 'Amount', 'Paid by', 'Check no', 'Note'];
  const rows = app.records.filter(r => r.date).sort(newest).map(r => {
    const m = c => (c / 100).toFixed(2);
    return [r.date, nameOf(r.projectId), NAMES[r.kind], r.category, r.kind === 'expense' ? r.vendor : describe(r)[0], r.qty ?? r.hours, r.kind === 'material' || r.kind === 'labor' ? m(r.unitCents ?? r.rateCents) : '', m(L.cost(r)), paidText({ ...r, checkNo: '' }), r.checkNo, r.note];
  });
  if (!rows.length) return toast('There are no records to download yet');
  try { await store.saveFile(`fortunepeak-${isoDay()}.csv`, '\ufeff' + [head, ...rows].map(r => r.map(L.csvCell).join(',')).join('\r\n')); }
  catch { toast('The file wasn’t downloaded'); }
}

/* ---------- sample data ---------- */
async function addSample() {
  const ago = n => { const d = new Date(); d.setDate(d.getDate() - n); return isoDay(d); };
  const P = newId(), P2 = newId(), A = newId(), C = newId(), N = newId();
  const e = (kind, days, rest) => ({ kind, id: newId(), createdAt: Date.now() - days * 1000, date: ago(days), projectId: P, note: '', accountId: A, method: 'card', checkNo: '', ...rest });
  const list = [
    { kind: 'project', id: P, name: 'Oak Street house', client: 'Sample client', address: '', contractCents: 24800000, done: false },
    { kind: 'project', id: P2, name: 'Garage remodel', client: 'Sample client', address: '', contractCents: 3650000, done: false },
    { kind: 'account', id: A, name: 'Checking', openingCents: 1850000 }, { kind: 'account', id: C, name: 'Cash box', openingCents: 150000 },
    { kind: 'loan', id: N, projectId: P, lender: 'Sample Bank', amountCents: 15000000, approved: true, approvedOn: ago(30) },
    e('draw', 20, { loanId: N, amountCents: 4500000 }), e('payment', 24, { amountCents: 6200000, method: 'check', checkNo: '2207' }), e('payment', 6, { projectId: P2, amountCents: 1200000, method: 'check', checkNo: '318' }),
    e('expense', 22, { category: 'Permits & fees', vendor: 'City permit office', amountCents: 184000, method: 'check', checkNo: '1041' }),
    e('expense', 17, { category: 'Concrete', vendor: 'Ready-mix delivery', amountCents: 1168000, method: 'check', checkNo: '1042' }),
    e('material', 12, { category: 'Framing', item: '2x6 studs', unit: 'pcs', qty: 640, usedQty: 512, unitCents: 789, taxCents: 41659, vendor: 'Lumber yard' }),
    e('material', 5, { category: 'Plumbing', item: 'PEX pipe', unit: 'ft', qty: 800, usedQty: 350, unitCents: 62, taxCents: 4092, vendor: 'Plumbing supply' }),
    e('expense', 4, { category: 'Plumbing', vendor: 'Rough-in subcontractor', amountCents: 720000, method: 'check', checkNo: '1043' }),
    e('material', 3, { category: 'Electrical', item: '12/2 wire', unit: 'ft', qty: 1000, usedQty: 250, unitCents: 71, taxCents: 5858, vendor: 'Electrical supply' }),
    e('labor', 9, { category: 'Framing', worker: 'Sample worker A', hours: 40, rateCents: 3400, paid: true, method: 'check', checkNo: '1044' }),
    e('labor', 2, { category: 'Framing', worker: 'Sample worker A', hours: 38.5, rateCents: 3400, paid: false, method: '', accountId: '' }),
    e('labor', 1, { category: 'Electrical', worker: 'Sample worker B', hours: 16, rateCents: 4800, paid: false, method: '', accountId: '' }),
    e('expense', 1, { projectId: P2, category: 'Equipment rental', vendor: 'Tool rental', amountCents: 21500, method: 'cash', accountId: C }),
  ].map(r => ({ createdAt: Date.now(), ...r, sample: true }));
  for (const r of list) await store.put(r);
}

/* ---------- small things ---------- */
let toastTimer;
function toast(text, label, act) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(text)}</span>${label ? `<button type="button">${label}</button>` : ''}`;
  if (label) $('button', t).onclick = () => { t.hidden = true; act(); };
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, label ? 8000 : 3000);
}

const acts = {
  'add-menu': b => openAddMenu(b),
  close: () => closeSheet(),
  new: b => openForm(starter(b.dataset.kind, b.dataset.loan && { loanId: b.dataset.loan }), true, b),
  edit: b => { const r = byId(b.dataset.id); if (r) openForm({ ...r }, false, b); },
  delete: b => removeCurrent(b),
  filter: b => { app.filter = b.dataset.filter; render(); $(`[data-filter="${app.filter}"]`)?.focus(); },
  pay: b => openPay(b),
  email: b => openEmail(b),
  'email-now': async b => { b.disabled = true; try { await store.emailNow(); toast('Email sent'); } catch (e) { toast(e.message); } b.disabled = false; loadEmail(); },
  categories: b => openCategories(b),
  export: () => exportCsv(),
  sample: async b => { b.disabled = true; await addSample(); },
  'sample-off': async b => { b.disabled = true; await store.remove(app.records.filter(r => r.sample)); toast('Sample data removed'); },
};

document.addEventListener('click', e => {
  const b = e.target.closest('[data-act],[data-tab]');
  if (e.target === sheet) return closeSheet(); // tapped outside
  if (!b) return;
  if (b.dataset.tab) go(b.dataset.tab); else acts[b.dataset.act](b);
});
document.addEventListener('input', e => {
  if (e.target.id === 'search') { app.search = e.target.value; $('#results').innerHTML = results(); }
  if (app.sheet?.type === 'record') {
    if (e.target.id === 'f-worker' && !$('#f-rateCents').value) { // same worker, same rate and trade as last time
      const last = of('labor').filter(r => r.worker === e.target.value).sort(newest)[0];
      if (last) { $('#f-rateCents').value = shown({ type: 'money' }, last.rateCents); $('#f-category').value = last.category; }
    }
    refreshForm();
  }
  if (app.sheet?.type === 'pay') $('[data-f="checkNo"]', sheet).hidden = $('[name=method]:checked', sheet)?.value !== 'check';
});
document.addEventListener('submit', e => {
  e.preventDefault();
  ({ 'record-form': submitRecord, 'pay-form': submitPay, 'email-form': submitEmail, 'categories-form': submitCategories,
    'confirm-form': () => { store.remove(L.withDependents(app.records, app.sheet.id)); closeSheet(); toast('Deleted'); },
    'key-form': () => { const k = $('#key'); if (!k?.value) return; k.blur(); app.locked = ''; app.ready = false; render(); store.setKey(k.value); } })[e.target.id]?.();
});
$('#project-pick').addEventListener('change', e => { app.project = e.target.value; pref.set('project', app.project); render(true); });
sheet.addEventListener('close', () => { app.sheet = null; });

/* ---------- start ---------- */
function start(kept = {}) {
  if (kept.tab in screens) app.tab = kept.tab;
  render();
  store.start({
    change(records, { ready, waiting }) {
      Object.assign(app, { records, waiting, locked: '', offline: false });
      const first = ready && !app.ready;
      app.ready ||= ready;
      render(first);
      if (first && kept.sheet?.type === 'record') openForm(kept.sheet.record, kept.sheet.isNew);
    },
    locked(text) { app.locked = text; render(); },
    offline() { app.offline = true; render(); },
    error: text => toast(text),
  });
}
if (store.installable) { // lock an app that was left open past the last day
  document.addEventListener('visibilitychange', () => store.ended && render());
  setInterval(() => store.ended && !$('.tabs').hidden && render(), 60000);
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ tab: app.tab, sheet: app.sheet?.type === 'record' ? { ...app.sheet, record: readForm(app.sheet.record.kind, app.sheet.record) } : null }));
if (hot?.ready) hot.ready(start); else start(hot?.data ?? {});

// Not in the claude.ai preview: home-screen icon and opening without a signal.
if (store.canEmail || store.installable) {
  document.head.append(Object.assign(document.createElement('link'), { rel: 'manifest', href: 'manifest.webmanifest' }), Object.assign(document.createElement('link'), { rel: 'apple-touch-icon', href: 'icon-192.png' }));
  navigator.serviceWorker?.register('sw.js').catch(() => { /* works online without it */ });
}
