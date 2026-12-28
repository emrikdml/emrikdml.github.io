import { DELAYS, FAILS, TOWNS, addDays, can, isOpen, parseNumber, today } from './rules.js';
import { makeStore } from './store.js';
import { T, day, error, reason, rs, setNepali, status, town, when } from './words.js';

// ---- small helpers ----
class Html { constructor(s) { this.s = s; } toString() { return this.s; } }
const esc = v => (v instanceof Html ? v.s : Array.isArray(v) ? v.map(esc).join('') : v === null || v === undefined || v === false ? '' : String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`));
const h = (parts, ...values) => new Html(parts.reduce((out, p, i) => out + esc(values[i - 1]) + p));
const $ = s => document.querySelector(s);
const keep = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } };
const nepalToday = () => today(Date.now());
const pretty = no => `${no.slice(0, 2)} ${no.slice(2, 5)} ${no.slice(5, 8)} ${no.slice(8)}`;

const store = makeStore();
const sheet = $('#sheet');
const S = { view: 'track', nepali: keep('kp.ne') === '1', me: null, needsSetup: false, typed: '', found: null, last4: '', trackError: '', parcels: null, staff: [], sms: null, tab: 'parcels', filter: 'open', search: '', loadError: '' };
setNepali(S.nepali);

let toastTimer;
function toast(text) {
  const t = $('#toast'); t.hidden = true; void t.offsetWidth; t.textContent = text; t.hidden = false;
  // A modal sheet covers the page, so the message has to sit inside it.
  (sheet.open ? sheet : document.body).append(t);
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 4500);
}
function fail(e) {
  if (!e.code) console.error(e);
  if (e.code === 'loggedOut' && S.view !== 'track') { S.me = null; closeSheet(); go('login'); }
  toast(error(e));
}

// ---- header ----
function top() {
  const roles = [['track', T('Receiver', 'पाउने')], ['office', T('Office', 'कार्यालय')], ['rider', T('Rider', 'राइडर')]];
  const work = S.me ? h`<button class="top-btn" data-go="${S.me.isOffice ? 'office' : 'rider'}">${S.me.isOffice ? T('Office', 'कार्यालय') : T('My parcels', 'मेरा सामान')}</button><button class="top-btn" data-do="logOut">${T('Log out', 'लगआउट')}</button>` : h`<button class="top-btn" data-go="login">${T('Staff', 'कर्मचारी')}</button>`;
  $('#top').innerHTML = h`<button class="brand" data-go="track">${T('Kaha Pugyo', 'कहाँ पुग्यो')}</button>
    <button class="top-btn" data-do="language" lang="${S.nepali ? 'en' : 'ne'}">${S.nepali ? 'English' : 'नेपाली'}</button>
    ${store.demo ? h`<nav class="roles" aria-label="${T('See the app as', 'यसरी हेर्नुहोस्')}">${roles.map(([id, name]) => h`<button data-go="${id}" aria-pressed="${String(S.view === id)}">${name}</button>`)}</nav>` : work}`;
}

// ---- tracking page ----
const PLACE = { booked: 0, pickedUp: .2, inTransit: .48, atBranch: .68, outForDelivery: .86, deliveryFailed: .86, delivered: 1, returning: .4, returned: 0, cancelled: 0 };
function headline(p) {
  const late = p.expectedOn < nepalToday();
  const last = [...p.events].reverse().find(e => e.town), end = p.events.at(-1);
  const [big, small] = {
    booked: [T(`Arriving ${day(p.expectedOn)}`, `${day(p.expectedOn)} मा आइपुग्छ`), T('Booked. We haven’t picked it up yet.', 'बुक भयो। सामान उठाउन बाँकी छ।')],
    outForDelivery: [T('Arriving today', 'आज आइपुग्छ'), T('The rider has your parcel. Keep the SMS code ready.', 'राइडरसँग तपाईंको सामान छ। SMS मा आएको कोड तयार राख्नुहोस्।')],
    delivered: [T('Delivered', 'डेलिभर भयो'), when(end.at)],
    deliveryFailed: [T('We couldn’t deliver it', 'डेलिभर हुन सकेन'), T(`${reason(end.reason)}. We will try again.`, `${reason(end.reason)}। हामी फेरि आउनेछौं।`)],
    returning: [T('Going back to the sender', 'पठाउनेकहाँ फर्कँदै छ'), ''], returned: [T('Back with the sender', 'पठाउनेले फिर्ता पायो'), when(end.at)], cancelled: [T('Cancelled', 'रद्द भयो'), when(end.at)],
  }[p.status] ?? [late ? T('Running late', 'ढिला भयो') : p.expectedOn === nepalToday() ? T('Arriving today', 'आज आइपुग्छ') : T(`Arriving ${day(p.expectedOn)}`, `${day(p.expectedOn)} मा आइपुग्छ`),
    p.carrier && end.kind === 'handover' ? T(`With ${p.carrier.name} now.`, `अहिले ${p.carrier.name} सँग छ।`) : p.status === 'atBranch' ? T(`At our ${last.town} office.`, `हाम्रो ${town(last.town)} कार्यालयमा छ।`) : T(`On the way. Last seen in ${last.town}.`, `बाटोमा छ। पछिल्लो पटक ${town(last.town)} मा।`)];
  if (late && p.status === 'booked') return [T('Running late', 'ढिला भयो'), small];
  return [big, small];
}

const ROAD = 'M20 150C70 150 78 118 128 122S196 148 236 116 296 52 384 62';
function road(p) {
  const probe = document.createElementNS('http://www.w3.org/2000/svg', 'path'); probe.setAttribute('d', ROAD);
  const length = probe.getTotalLength(), at = f => probe.getPointAtLength(length * f);
  const f = p ? PLACE[p.status] : .48, here = at(f), a = at(Math.max(0, f - .02)), b = at(Math.min(1, f + .02));
  const angle = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI, back = p && ['returning', 'returned'].includes(p.status);
  const alt = p ? T(`Parcel from ${p.from} to ${p.to}: ${status(p.status)}`, `${town(p.from)} बाट ${town(p.to)}: ${status(p.status)}`) : T('A truck on a mountain road', 'पहाडी बाटोमा ट्रक');
  return h`<svg class="hills" viewBox="0 0 1200 190" preserveAspectRatio="none" aria-hidden="true"><path fill="#ffffff26" d="M0 120 130 40l90 60L400 6l130 100L700 24l120 80L960 14l240 116v60H0Z"/><path fill="var(--deep)" d="M0 150C160 90 280 160 430 126S720 70 860 116s240 10 340-16v90H0Z"/></svg>
  <svg class="road" viewBox="0 0 404 184" role="img" aria-label="${alt}">
    <path d="${ROAD}" fill="none" stroke="#2b0a1c" stroke-width="15" stroke-linecap="round"/>
    <path d="${ROAD}" fill="none" stroke="#ffffff" stroke-width="1.6" stroke-dasharray="7 7" opacity=".7"/>
    <path d="${ROAD}" fill="none" stroke="#ffc22e" stroke-width="5" stroke-linecap="round" pathLength="1" stroke-dasharray="${f || .0001} 2"/>
    <circle cx="20" cy="150" r="7" fill="#fff"/><circle cx="384" cy="62" r="7" fill="${f === 1 ? '#ffc22e' : '#fff'}"/>
    ${p ? h`<text x="12" y="177">${town(p.from)}</text><text x="394" y="90" text-anchor="end">${town(p.to)}</text>` : ''}
    <g class="truck" transform="translate(${here.x.toFixed(1)} ${here.y.toFixed(1)}) rotate(${angle.toFixed(1)}) ${back ? 'scale(-1 1)' : ''}"><g>
      <path d="M-25-29H5V-6h-30Z" fill="#ffc22e" stroke="#2b0a1c" stroke-width="2"/><path d="M-20-24H0v6h-20Z" fill="#b3154a"/><path d="M-20-15H0" stroke="#b3154a" stroke-width="2"/>
      <path d="M6-22h11l8 9v7H6Z" fill="#fff" stroke="#2b0a1c" stroke-width="2"/><path d="M11-18h5l5 5H11Z" fill="#2b0a1c"/>
      <circle cx="-15" cy="-5" r="5.5" fill="#2b0a1c"/><circle cx="15" cy="-5" r="5.5" fill="#2b0a1c"/><circle cx="-15" cy="-5" r="2" fill="#fff"/><circle cx="15" cy="-5" r="2" fill="#fff"/></g></g>
  </svg>`;
}

const eventTitle = (e, p) => e.kind === 'delay' ? T('Delayed', 'ढिलाइ') : e.kind === 'handover' ? T(`Passed to ${p.carrier?.name ?? 'another courier'}`, `${p.carrier?.name ?? 'अर्को कुरियर'} लाई दिइयो`) : e.kind === 'rider' ? `Given to ${e.reason}` : e.kind === 'money' ? (e.reason === 'cashIn' ? 'Cash received at the office' : 'Sender paid') : e.kind === 'note' ? 'Message from the receiver'
  : e.status === 'inTransit' && e.town ? T(`Reached ${e.town}`, `${town(e.town)} पुग्यो`) : status(e.status);
const eventMore = e => [e.kind === 'status' && e.town && e.status !== 'inTransit' && town(e.town), !['rider', 'money'].includes(e.kind) && e.reason && reason(e.reason), e.date && (e.kind === 'note' ? `Wants ${day(e.date)}` : T(`Now expected ${day(e.date)}`, `अब ${day(e.date)} मा`)), when(e.at)].filter(Boolean).join(' · ');
const stops = p => h`<ol class="stops">${[...p.events].reverse().map((e, i) => h`<li style="--i:${i}"><b>${eventTitle(e, p)}</b><span class="soft">${eventMore(e)}</span></li>`)}</ol>`;

function trackPage() {
  const p = S.found, d = p?.details;
  const [big, small] = p ? headline(p) : [T('Where is your parcel?', 'तपाईंको सामान कहाँ पुग्यो?'), T('Type the number from your SMS.', 'SMS मा आएको नम्बर लेख्नुहोस्।')];
  const canAsk = p && isOpen(p) && p.status !== 'returning';
  return h`<div class="hero"><div class="in">
      <h1>${big}</h1><p>${small}</p>
      <form class="find" data-form="find"><label class="sr" for="number">${T('Tracking number', 'ट्र्याकिङ नम्बर')}</label>
        <input id="number" name="no" value="${S.typed}" placeholder="KP 123 456 7897" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="24"><button class="btn sun">${T('Find it', 'खोज्नुहोस्')}</button></form>
      ${S.trackError && h`<p class="err" role="alert">${S.trackError}</p>`}
    </div>${road(p)}</div>
    <div class="wrap">${store.demo && h`<p class="soft" style="margin-bottom:20px">${T('Demo with sample parcels, saved only in this browser. No SMS is sent.', 'यो नमुना हो। सामान नक्कली हुन्, यही ब्राउजरमा मात्र रहन्छन्। SMS जाँदैन।')} <button class="top-btn" style="padding:0" data-do="sample">${T('Open the sample parcel', 'नमुना सामान हेर्नुहोस्')}</button> · <button class="top-btn" style="padding:0" data-do="startOver">${T('Start the demo over', 'नमुना फेरि सुरु गर्नुहोस्')}</button></p>`}
    ${p && h`<div class="cols"><section><h2>${T('Every stop so far', 'अहिलेसम्मको यात्रा')}</h2>${stops(p)}</section>
      <section style="margin:0">${d ? h`<h2>${T('Your parcel', 'तपाईंको सामान')}</h2>
        ${d.due > 0 && d.money === 'due' && h`<div class="pay">${T('To pay at the door', 'ढोकामा तिर्ने रकम')}<b>${rs(d.due)}</b></div>`}
        <dl class="facts"><dt>${T('Number', 'नम्बर')}</dt><dd class="no">${pretty(p.no)}</dd><dt>${T('From', 'पठाउने')}</dt><dd>${d.senderName}</dd><dt>${T('To', 'पाउने')}</dt><dd>${d.receiverName}, ${d.address}, ${town(p.to)}</dd><dt>${T('Inside', 'सामान')}</dt><dd>${d.contents}</dd>
          ${d.riderName && h`<dt>${T('Rider', 'राइडर')}</dt><dd>${d.riderName}<br><a href="tel:+977${d.riderPhone}">${d.riderPhone}</a></dd>`}
          ${p.carrier && h`<dt>${T('Courier', 'कुरियर')}</dt><dd>${p.carrier.name} ${p.carrier.number}</dd>`}
          ${d.receivedBy && h`<dt>${T('Received by', 'बुझ्ने')}</dt><dd>${d.receivedBy}</dd>`}</dl>
        ${canAsk && h`<form class="stack" data-form="note" style="margin-top:24px"><h2>${T('Message for the rider', 'राइडरलाई सन्देश')}</h2>
          <label>${T('Where to leave it, who to call', 'कहाँ छोड्ने, कसलाई फोन गर्ने')}<textarea id="note" name="note" maxlength="200">${d.note}</textarea></label>
          <label>${T('Ask for another day (optional)', 'अर्को दिन चाहिए भने')}<input id="note-day" type="date" name="date" min="${nepalToday()}" max="${addDays(nepalToday(), 14)}"></label><button class="btn main">${T('Send message', 'सन्देश पठाउनुहोस्')}</button></form>`}`
      : h`<h2>${T('Is this parcel yours?', 'यो सामान तपाईंको हो?')}</h2><p class="soft">${T('Enter the last 4 digits of the receiver’s or sender’s phone to see the amount to pay, the address and the rider’s number.', 'तिर्ने रकम, ठेगाना र राइडरको नम्बर हेर्न पाउने वा पठाउनेको फोनको अन्तिम ४ अङ्क लेख्नुहोस्।')}</p>
        <form class="stack" data-form="unlock"><label>${T('Last 4 digits', 'अन्तिम ४ अङ्क')}<input id="last4" name="last4" inputmode="numeric" maxlength="4" autocomplete="off" required></label>
        ${store.demo && h`<p class="soft">${T('For this sample', 'यो नमुनाका लागि')}: ${store.hint(p.no).last4}</p>`}<button class="btn main">${T('Show details', 'विवरण हेर्नुहोस्')}</button></form>`}</section></div>`}</div>`;
}

async function find(no, last4 = '') {
  S.trackError = '';
  try {
    const parsed = parseNumber(no); if (!parsed) throw { code: 'badNumber' };
    S.found = await store.track(parsed, last4); S.typed = pretty(parsed); S.last4 = last4;
    if (!store.demo) history.replaceState(null, '', '?t=' + parsed);
  } catch (e) { S.typed = no; S.found = null; S.last4 = ''; S.trackError = error(e); }
}

// ---- login ----
const loginPage = () => h`<div class="wrap" style="max-width:460px">${S.needsSetup
  ? h`<h1>Create the office login</h1><p class="soft">This is the first start. This login can book parcels and add riders.</p><form class="stack" data-form="setUp"><label>Your name<input id="su-name" name="name" required maxlength="60"></label><label>Mobile number<input id="su-phone" name="phone" inputmode="tel" required></label><label>Password, at least 8 characters<input id="su-pass" name="password" type="password" minlength="8" autocomplete="new-password" required></label><label>Setup key (only if this isn’t the server’s own computer)<input id="su-key" name="setupKey" type="password" autocomplete="off"></label><button class="btn main">Create login</button></form>`
  : h`<h1>${T('Staff login', 'कर्मचारी लगइन')}</h1><form class="stack" data-form="logIn"><label>${T('Mobile number', 'मोबाइल नम्बर')}<input id="li-phone" name="phone" inputmode="tel" autocomplete="username" required></label><label>${T('Password', 'पासवर्ड')}<input id="li-pass" name="password" type="password" autocomplete="current-password" required></label><button class="btn main">${T('Log in', 'लगइन')}</button></form>`}</div>`;

// ---- office ----
const isLate = p => isOpen(p) && p.status !== 'returning' && p.expectedOn < nepalToday();
const FILTERS = {
  open: ['All open', isOpen], booked: ['To pick up', p => p.status === 'booked'], moving: ['On the way', p => ['pickedUp', 'inTransit'].includes(p.status)], branch: ['At local office', p => p.status === 'atBranch'],
  out: ['With riders', p => p.status === 'outForDelivery'], problem: ['Needs attention', p => p.status === 'deliveryFailed' || p.status === 'returning' || isLate(p) || p.codeTries >= 5 || (isOpen(p) && p.events.at(-1).kind === 'note')], done: ['Finished', p => !isOpen(p)],
};
function parcelRows() {
  const q = S.search.trim().toLowerCase(), digits = q.replace(/[\s-]/g, '');
  const list = S.parcels.filter(p => (q ? [p.no.toLowerCase(), p.receiver.phone, p.sender.phone].some(x => x.includes(digits)) || [p.receiver.name, p.sender.name, p.receiver.address].some(x => x.toLowerCase().includes(q)) : FILTERS[S.filter][1](p)));
  if (!list.length) return h`<p class="empty">${q ? 'Nothing matches. Try a phone number or the last digits of the tracking number.' : S.filter === 'open' ? 'No open parcels. Book the first one.' : 'Nothing here right now.'}</p>`;
  return h`<ul class="rows">${list.slice(0, 200).map(p => h`<li><button class="row" data-open="${p.no}"><b>${p.receiver.name}</b><span class="tag ${isLate(p) || p.status === 'deliveryFailed' ? 'warn' : ''}">${isLate(p) ? 'Late: ' : ''}${status(p.status)}</span><span class="soft">${p.sender.town} to ${p.receiver.town}</span><span class="no">${p.due ? rs(p.due) : 'Nothing to collect'}</span></button></li>`)}</ul>${list.length > 200 && h`<p class="soft">Showing 200 of ${list.length}. Search to find the rest.</p>`}`;
}
const group = (list, key) => Object.values(list.reduce((g, p) => ((g[key(p)] ??= []).push(p), g), {}));
const sum = (list, f) => list.reduce((n, p) => n + p[f], 0);
function moneyTab() {
  const riders = group(S.parcels.filter(p => p.money === 'withRider'), p => p.rider?.id), senders = group(S.parcels.filter(p => p.money === 'atOffice' && p.cod > 0), p => p.sender.phone);
  return h`<section><h2>Cash with riders</h2><ul class="rows">${riders.map(l => h`<li class="line"><div><b>${l[0].rider.name}</b><br><span class="soft">${l.length} ${l.length === 1 ? 'parcel' : 'parcels'}: ${l.map(p => p.receiver.name).join(', ')}</span></div><button class="btn main" data-money="cashIn" data-nos="${l.map(p => p.no).join()}">Received ${rs(sum(l, 'due'))}</button></li>`)}</ul>${!riders.length && h`<p class="empty">No rider is holding cash.</p>`}</section>
  <section><h2>To pay senders</h2><p class="soft">The price of the goods. The delivery fee stays with you.</p><ul class="rows">${senders.map(l => h`<li class="line"><div><b>${l[0].sender.name}</b><br><span class="soft">${l[0].sender.phone} · ${l.length} ${l.length === 1 ? 'parcel' : 'parcels'}</span></div><button class="btn main" data-money="payOut" data-nos="${l.map(p => p.no).join()}">Paid ${rs(sum(l, 'cod'))}</button></li>`)}</ul>${!senders.length && h`<p class="empty">No sender is waiting for money.</p>`}</section>`;
}
const teamTab = () => h`<section><div class="bar"><h2>Riders and office</h2><button class="btn main" data-do="addStaff">Add a person</button></div><ul class="rows">${S.staff.map(s => h`<li class="line"><div><b>${s.name}</b><br><span class="soft">${s.isOffice ? 'Office' : 'Rider'} · ${s.phone}${s.active ? '' : ' · switched off'}</span></div><div class="btns" style="flex:0 1 auto">${!store.demo && h`<button class="btn" data-password="${s.id}">New password</button>`}${s.id !== (S.me?.id ?? 'office') && h`<button class="btn" data-active="${s.id}">${s.active ? 'Switch off' : 'Switch on'}</button>`}</div></li>`)}</ul></section>`;
const smsTab = () => h`<section>${!S.sms.ready && h`<p class="note">${store.demo ? 'The demo sends nothing. These are the messages people would get.' : 'SMS isn’t set up, so nothing is sent. Copy a message and send it from your own phone, or add the Sparrow SMS token on the server.'}</p>`}
  <ul class="rows">${S.sms.messages.map((m, i) => h`<li class="line"><div>${m.text}<br><span class="soft">To ${m.to} · ${when(m.at)}${S.sms.ready ? ` · ${m.state}` : ''}${m.error ? ` · ${m.error}` : ''}</span></div><button class="btn" data-copy="${i}">Copy</button></li>`)}</ul>${!S.sms.messages.length && h`<p class="empty">Messages show up here when you book a parcel.</p>`}</section>`;

function officePage() {
  if (!S.parcels) return loading();
  const tabs = { parcels: 'Parcels', money: 'Money', team: 'Team', sms: 'SMS' };
  return h`<div class="wrap"><nav class="tabs" aria-label="Office">${Object.entries(tabs).map(([id, name]) => h`<button data-tab="${id}" ${S.tab === id ? new Html('aria-current="page"') : ''}>${name}</button>`)}</nav>
  ${S.tab === 'money' ? moneyTab() : S.tab === 'team' ? teamTab() : S.tab === 'sms' ? smsTab() : h`<div class="bar"><h1 style="font-size:28px;line-height:1.2">${S.parcels.filter(isOpen).length} open parcels</h1><button class="btn main" data-do="book">Book a parcel</button></div>
    <div class="chips">${Object.entries(FILTERS).map(([id, [name, test]]) => h`<button data-filter="${id}" aria-pressed="${String(S.filter === id)}">${name}<b>${S.parcels.filter(test).length}</b></button>`)}</div>
    <input class="search" id="search" type="search" aria-label="Search parcels" placeholder="Name, phone or tracking number" value="${S.search}"><div id="rows">${parcelRows()}</div>`}</div>`;
}
const loading = () => h`<div class="wrap"><p class="empty">${S.loadError ? h`${S.loadError} <button class="btn" data-do="reload">${T('Try again', 'फेरि प्रयास')}</button>` : T('Loading…', 'खुल्दै छ…')}</p></div>`;

// ---- actions on one parcel ----
const ACTIONS = {
  pickUp: [() => T('Picked up', 'सामान उठाएँ')], assign: ['Send a rider to collect it', 'rider'], arrive: [p => `Arrived in ${p.receiver.town}`], out: ['Send out for delivery', 'rider'],
  depart: ['Reached another town', 'town'], returned: ['Sender has it back'], deliver: [() => T('Delivered', 'डेलिभर भयो'), 'deliver'], fail: [() => T('Couldn’t deliver', 'डेलिभर भएन'), 'fails'],
  delay: ['Report a delay', 'delays'], handOver: ['Give to another courier', 'carrier'], sendBack: ['Send back to the sender', 'sure', 'Nothing will be collected at the door.'], cancel: ['Cancel the booking', 'sure', 'This can’t be undone.'],
};
const label = (type, p) => { const l = ACTIONS[type][0]; return typeof l === 'function' ? l(p) : l; };
const me = () => (S.view === 'rider' ? { isOffice: false, id: S.me?.id ?? 'r1' } : { isOffice: true });
const options = (list, show = x => x) => list.map(x => h`<option value="${x}">${show(x)}</option>`);
function actionForm(p, type) {
  const f = ACTIONS[type][1], act = me();
  const fields = {
    rider: () => { const riders = S.staff.filter(s => !s.isOffice && s.active); return riders.length ? h`<label>Rider<select id="a-rider" name="riderId">${riders.map(r => h`<option value="${r.id}">${r.name}, ${r.phone}</option>`)}</select></label>` : h`<p class="bad">No riders yet. Add one under Team first.</p>`; },
    town: () => h`<label>Where is it now?<select id="a-town" name="town">${options(TOWNS.filter(t => t !== p.receiver.town))}</select></label>`,
    fails: () => h`<fieldset><legend>${T('What happened?', 'के भयो?')}</legend><div class="pick">${FAILS.map(r => h`<label><input type="radio" name="reason" value="${r}" required>${reason(r)}</label>`)}</div></fieldset>`,
    delays: () => h`<label>Why<select id="a-why" name="reason">${options(DELAYS, reason)}</select></label><label>New expected day<input id="a-day" type="date" name="date" min="${nepalToday()}" value="${addDays(nepalToday(), 1)}" required></label>`,
    carrier: () => h`<label>Courier<input id="a-courier" name="carrierName" list="couriers" maxlength="40" required></label><datalist id="couriers"><option>Pathao</option><option>Nepal Can Move</option><option>Upaya</option><option>Nepal Post</option></datalist><label>Their tracking number<input id="a-number" name="carrierNumber" maxlength="40"></label><p class="soft">The receiver sees both. Keep recording where it is here, because this app doesn’t read the other courier’s updates.</p>`,
    sure: () => h`<p>${ACTIONS[type][2]}</p>`,
    deliver: () => h`${p.due > 0 && h`<div class="pay" style="margin:0">${T('Collect', 'उठाउने रकम')}<b>${rs(p.due)}</b></div><fieldset><legend>${T('Paid by', 'भुक्तानी')}</legend><div class="pick"><label><input type="radio" name="method" value="cash" required>${T('Cash', 'नगद')}</label><label><input type="radio" name="method" value="qr">${T('QR to the office', 'कार्यालयको QR')}</label></div></fieldset>`}
      ${act.isOffice ? h`<label>Why is there no code?<input id="a-reason" name="reason" maxlength="120" placeholder="Phone lost, ID checked" required></label>` : h`<label>${T('Code from the receiver’s SMS', 'पाउनेको SMS मा आएको कोड')}<input id="a-code" name="code" inputmode="numeric" maxlength="4" autocomplete="off" required style="font-size:26px;letter-spacing:.2em"></label>${store.demo && h`<p class="soft">${T('For this sample', 'यो नमुनाका लागि')}: ${store.hint(p.no).code}</p>`}`}
      <label>${T('Who took it?', 'कसले बुझ्यो?')}<input id="a-by" name="receivedBy" maxlength="60" value="${p.receiver.name}" required></label>`,
  };
  openSheet(label(type, p), h`<p class="soft">${p.receiver.name}, ${town(p.receiver.town)} · <span class="no">${pretty(p.no)}</span></p><form class="stack" style="margin:0" data-form="act" data-type="${type}" data-no="${p.no}">${fields[f]()}<p class="bad" id="form-error" role="alert" hidden></p>
    <div class="btns">${act.isOffice && h`<button type="button" class="btn" data-open="${p.no}">Back</button>`}<button class="btn main">${f === 'sure' ? label(type, p) : T('Save', 'सुरक्षित गर्नुहोस्')}</button></div></form>`);
}
function parcelSheet(p) {
  const next = Object.keys(ACTIONS).filter(t => !can(p, t, { isOffice: true })), first = { booked: 'pickUp', pickedUp: 'depart', inTransit: 'arrive', atBranch: 'out', outForDelivery: 'deliver', deliveryFailed: 'out', returning: 'returned' }[p.status];
  const money = { none: 'Nothing to collect', due: `${rs(p.due)} to collect`, withRider: `${rs(p.due)} cash with ${p.rider?.name}`, atOffice: `${rs(p.due)} at the office${p.cod ? `, ${rs(p.cod)} owed to the sender` : ''}`, paidOut: `Sender paid ${rs(p.cod)}` }[p.money];
  openSheet(p.receiver.name, h`<div><b class="tag">${status(p.status)}</b> <span class="soft">· expected ${day(p.expectedOn)}</span></div>
    ${p.note && isOpen(p) && h`<p class="note" style="margin:0">The receiver says: ${p.note}</p>`}
    ${next.length > 0 && h`<div class="btns">${[first, ...next.filter(t => t !== first)].filter(Boolean).map(t => h`<button class="btn ${t === first ? 'main' : ''}" data-act="${t}" data-no="${p.no}">${label(t, p)}</button>`)}</div>`}
    <dl class="facts" style="margin:0"><dt>Number</dt><dd class="no">${pretty(p.no)}</dd><dt>To</dt><dd>${p.receiver.address}, ${p.receiver.town}<br><a href="tel:+977${p.receiver.phone}">${p.receiver.phone}</a></dd><dt>From</dt><dd>${p.sender.name}, ${p.sender.address}, ${p.sender.town}<br><a href="tel:+977${p.sender.phone}">${p.sender.phone}</a></dd><dt>Inside</dt><dd>${p.contents}, ${p.weightKg} kg</dd><dt>Money</dt><dd>${money}<br><span class="soft">Fee ${rs(p.fee)}, paid by the ${p.receiverPaysFee ? 'receiver' : 'sender'}</span></dd>
      ${p.rider && h`<dt>Rider</dt><dd>${p.rider.name}, ${p.rider.phone}</dd>`}${p.code && h`<dt>Delivery code</dt><dd>${p.code}${p.codeTries >= 5 ? ' (rider locked out)' : ''}</dd>`}${p.carrier && h`<dt>Courier</dt><dd>${p.carrier.name} ${p.carrier.number}</dd>`}${p.receivedBy && h`<dt>Received by</dt><dd>${p.receivedBy}</dd>`}</dl>
    <div><h2 style="margin-bottom:12px">History</h2>${stops(p)}</div>`);
}
function bookForm() {
  const who = (id, title, townDefault) => h`<fieldset><legend>${title}</legend><div class="two"><label>Name<input id="${id}-name" name="${id}.name" maxlength="80" required></label><label>Mobile<input id="${id}-phone" name="${id}.phone" inputmode="tel" required></label></div>
    <div class="two"><label>Town<select id="${id}-town" name="${id}.town">${TOWNS.map(t => h`<option ${t === townDefault ? 'selected' : ''}>${t}</option>`)}</select></label><label>Address and ward<input id="${id}-address" name="${id}.address" maxlength="200" required></label></div></fieldset>`;
  openSheet('Book a parcel', h`<form class="stack" style="margin:0;gap:24px" data-form="book">${who('sender', 'Sender', 'Kathmandu')}${who('receiver', 'Receiver', 'Pokhara')}
    <fieldset><legend>Parcel</legend><label>What is inside<input id="b-contents" name="contents" maxlength="120" required></label><div class="two"><label>Weight in kg<input id="b-weight" name="weightKg" type="number" min="0.1" max="100" step="0.1" value="1" required></label><label>Expected day<input id="b-day" name="expectedOn" type="date" min="${nepalToday()}" value="${addDays(nepalToday(), 3)}" required></label></div></fieldset>
    <fieldset><legend>Money</legend><div class="two"><label>Collect for the sender, Rs<input id="b-cod" name="cod" type="number" min="0" max="500000" step="1" value="0" required></label><label>Delivery fee, Rs<input id="b-fee" name="fee" type="number" min="0" max="100000" step="1" value="150" required></label></div><label class="check"><input id="b-who" type="checkbox" name="receiverPaysFee" checked>The receiver pays the fee at the door</label></fieldset>
    <p class="bad" id="form-error" role="alert" hidden></p><button class="btn main">Book it</button></form>`);
}

// ---- rider ----
function riderPage() {
  if (!S.parcels) return loading();
  const by = s => S.parcels.filter(p => p.status === s), cash = sum(S.parcels.filter(p => p.money === 'withRider'), 'due');
  const card = (p, i) => { const pick = ['booked', 'pickedUp'].includes(p.status), c = pick ? p.sender : p.receiver; return h`<li class="card" style="--i:${i}"><div><h3>${c.name}</h3><p>${c.address}, ${town(c.town)}</p><p class="soft">${p.contents} · <span class="no">${pretty(p.no)}</span></p></div>
      ${!pick && p.status === 'outForDelivery' && h`<p class="big">${p.due ? T(`Collect ${rs(p.due)}`, `${rs(p.due)} उठाउनुहोस्`) : T('Nothing to collect', 'पैसा उठाउनु पर्दैन')}</p>`}${p.note && !pick && h`<p class="note" style="margin:0">${p.note}</p>`}
      <div class="btns"><a class="btn" href="tel:+977${c.phone}">${T('Call', 'फोन')} ${c.phone}</a><a class="btn" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${c.address}, ${c.town}, Nepal`)}">${T('Map', 'नक्सा')}</a></div>
      <div class="btns">${['pickUp', 'deliver', 'fail'].filter(t => !can(p, t, me())).map(t => h`<button class="btn ${t === 'fail' ? '' : 'main'}" data-act="${t}" data-no="${p.no}">${label(t, p)}</button>`)}</div></li>`; };
  const part = (title, list) => list.length > 0 && h`<section><h2>${title}</h2><ul class="cards">${list.map(card)}</ul></section>`;
  const any = ['outForDelivery', 'booked', 'pickedUp', 'deliveryFailed'].some(s => by(s).length);
  return h`<div class="wrap">${cash > 0 && h`<p class="note">${T(`You are holding ${rs(cash)} in cash. Hand it in at the office.`, `तपाईंसँग ${rs(cash)} नगद छ। कार्यालयमा बुझाउनुहोस्।`)}</p>`}
    ${part(T('Deliver', 'डेलिभर गर्ने'), by('outForDelivery'))}${part(T('Collect from senders', 'पठाउनेबाट उठाउने'), by('booked'))}${part(T('Bring to the office', 'कार्यालयमा ल्याउने'), [...by('pickedUp'), ...by('deliveryFailed')])}
    ${!any && h`<p class="empty">${T('Nothing on your list. New parcels show up here when the office gives them to you.', 'तपाईंको सूची खाली छ। कार्यालयले दिएपछि सामान यहाँ देखिन्छ।')}</p>`}</div>`;
}

// ---- drawing and loading ----
function draw(enter = false) {
  top();
  const v = $('#view');
  v.className = enter ? 'enter' : '';
  v.innerHTML = { track: trackPage, login: loginPage, office: officePage, rider: riderPage }[S.view]();
}
function openSheet(title, body) {
  sheet.innerHTML = h`<div class="sheet-top"><h2 id="sheet-title">${title}</h2><button class="close" data-do="close" aria-label="${T('Close', 'बन्द')}">×</button></div><div class="sheet-in">${body}</div>`;
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
}
function closeSheet() { document.body.append($('#toast')); if (sheet.open) sheet.close(); }
async function load() {
  if (!['office', 'rider'].includes(S.view)) return;
  const view = S.view;
  try {
    const [parcels, staff, sms] = await Promise.all([store.parcels(), view === 'office' ? store.staff() : [], view === 'office' ? store.sms() : null]);
    if (S.view === view) Object.assign(S, { parcels, staff, sms, loadError: '' });
  } catch (e) { S.loadError = error(e); throw e; }
}
async function go(view) {
  if (view !== S.view) { S.parcels = null; S.loadError = ''; }
  S.view = view;
  if (store.demo) store.as(view);
  draw(true); scrollTo(0, 0);
  if (view === 'track') { if (store.demo && S.found) { await find(S.found.no, S.last4); draw(); } return; }
  try { await load(); } catch (e) { fail(e); }
  if (S.view === view) draw(true);
}
const refresh = async () => { try { await load(); } catch (e) { fail(e); } draw(); };

// ---- what people do ----
const DO = {
  language() { S.nepali = !S.nepali; keep('kp.ne', S.nepali ? '1' : '0'); setNepali(S.nepali); S.trackError = ''; draw(); },
  async logOut() { try { await store.logOut(); S.me = null; go('track'); } catch (e) { fail(e); } },
  async sample() { await find(store.sample); draw(true); scrollTo(0, 0); },
  async startOver() { store.reset(); await DO.sample(); },
  close: closeSheet, book: bookForm, reload: refresh,
  addStaff() { openSheet('Add a person', h`<form class="stack" style="margin:0" data-form="addStaff"><label>Name<input id="s-name" name="name" maxlength="60" required></label><label>Mobile<input id="s-phone" name="phone" inputmode="tel" required></label>${!store.demo && h`<label>Password, at least 8 characters<input id="s-pass" name="password" type="password" minlength="8" autocomplete="new-password" required></label>`}<label class="check"><input id="s-office" type="checkbox" name="isOffice">Office login (sees every parcel and the money)</label><p class="bad" id="form-error" role="alert" hidden></p><button class="btn main">Add</button></form>`); },
};
const parcel = no => S.parcels.find(p => p.no === no);
async function act(p, action) {
  try {
    await store.act(p, action); closeSheet();
    toast(T('Saved', 'सुरक्षित भयो'));
    await refresh();
  } catch (e) {
    // Another phone may have changed it, or a wrong try was counted: show what is true now.
    if (e.code === 'stale' || e.code === 'notYours') { closeSheet(); await refresh(); }
    throw e;
  }
}

document.addEventListener('click', async ev => {
  // Sample numbers could belong to real people, so the demo never dials them.
  if (store.demo && ev.target.closest('a[href^="tel:"]')) { ev.preventDefault(); toast(T('Sample number, so the demo doesn’t call it.', 'यो नमुना नम्बर हो, त्यसैले फोन लाग्दैन।')); return; }
  const b = ev.target.closest('button'); if (!b) { if (ev.target === sheet) closeSheet(); return; }
  const d = b.dataset;
  try {
    if (d.go) await go(d.go);
    else if (d.do) await DO[d.do]();
    else if (d.tab) { S.tab = d.tab; draw(true); }
    else if (d.filter) { S.filter = d.filter; S.search = ''; draw(); }
    else if (d.open) parcelSheet(parcel(d.open));
    else if (d.act) { const p = parcel(d.no); if (ACTIONS[d.act][1]) actionForm(p, d.act); else { b.disabled = true; await act(p, { type: d.act }); } }
    else if (d.money) {
      b.disabled = true; let done = 0;
      try { for (const no of d.nos.split(',')) { await store.act(parcel(no), { type: d.money }); done++; } } finally { await refresh(); }
      toast(`Saved for ${done} ${done === 1 ? 'parcel' : 'parcels'}`);
    }
    else if (d.active) { const s = S.staff.find(s => s.id === d.active); await store.setActive(s.id, !s.active); await refresh(); }
    else if (d.password) openSheet('New password for ' + S.staff.find(s => s.id === d.password).name, h`<form class="stack" style="margin:0" data-form="password" data-id="${d.password}"><label>Password, at least 8 characters<input id="p-pass" name="password" type="password" minlength="8" autocomplete="new-password" required></label><p class="soft">They are logged out everywhere and need this one to log in again.</p><p class="bad" id="form-error" role="alert" hidden></p><button class="btn main">Save</button></form>`);
    else if (d.copy) { try { await navigator.clipboard.writeText(S.sms.messages[d.copy].text); toast('Copied'); } catch { toast('Copying is blocked here. Select the text instead.'); } }
  } catch (e) { b.disabled = false; fail(e); }
});

const FORM = {
  async find(v) { await find(v.no); draw(!!S.found); if (!S.found) $('#number').focus(); },
  async unlock(v) { S.found = await store.track(S.found.no, v.last4.trim()); S.last4 = v.last4.trim(); draw(); },
  async note(v) { S.found = await store.leaveNote(S.found.no, S.last4, v.note, v.date); draw(); toast(T('Sent to the office and the rider', 'कार्यालय र राइडरलाई पठाइयो')); },
  async logIn(v) { S.me = (await store.logIn(v.phone, v.password)).me; await go(S.me.isOffice ? 'office' : 'rider'); },
  async setUp(v) { S.me = (await store.setUp(v)).me; S.needsSetup = false; await go('office'); },
  async act(v, form) { const { type, no } = form.dataset; await act(parcel(no), { type, ...v }); },
  async book(v) {
    const who = id => ({ name: v[id + '.name'], phone: v[id + '.phone'], town: v[id + '.town'], address: v[id + '.address'] });
    const p = await store.book({ sender: who('sender'), receiver: who('receiver'), contents: v.contents, weightKg: +v.weightKg, cod: +v.cod, fee: +v.fee, receiverPaysFee: !!v.receiverPaysFee, expectedOn: v.expectedOn });
    S.filter = 'open'; S.search = ''; closeSheet(); await refresh(); parcelSheet(parcel(p.no)); toast(`Booked ${pretty(p.no)}`);
  },
  async addStaff(v) { await store.addStaff({ ...v, isOffice: !!v.isOffice }); closeSheet(); await refresh(); toast('Added'); },
  async password(v, form) { await store.setPassword(form.dataset.id, v.password); closeSheet(); toast('Password changed'); },
};
document.addEventListener('submit', async ev => {
  ev.preventDefault();
  const form = ev.target, button = form.querySelector('.btn.main, .btn.sun'), say = form.querySelector('#form-error');
  if (button.disabled) return;
  button.disabled = true; if (say) say.hidden = true;
  try { await FORM[form.dataset.form](Object.fromEntries(new FormData(form)), form); }
  catch (e) { if (say?.isConnected && sheet.open && e.code !== 'loggedOut') { say.textContent = error(e); say.hidden = false; if (!e.code) console.error(e); } else fail(e); }
  finally { button.disabled = false; }
});
document.addEventListener('input', ev => { if (ev.target.id === 'search') { S.search = ev.target.value; $('#rows').innerHTML = parcelRows(); } });
sheet.addEventListener('close', () => document.body.append($('#toast')));

// Keep the page current, but never while someone is typing or a sheet is open.
setInterval(async () => {
  if (document.hidden || sheet.open || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) || $('#note')?.value !== ($('#note')?.defaultValue)) return;
  try { if (S.view === 'track') { if (!S.found) return; S.found = await store.track(S.found.no, S.last4); } else if (S.view !== 'login') await load(); else return; if (!sheet.open) draw(); }
  catch (e) { if (e.code === 'loggedOut') fail(e); /* otherwise keep showing the last answer */ }
}, 30000);

async function start(saved = {}) {
  const linked = new URLSearchParams(location.search).get('t');
  if (store.demo) { store.as('track'); await find(store.sample); return go(['office', 'rider'].includes(saved.view) ? saved.view : 'track'); }
  draw();
  if (linked) { await find(linked); draw(true); }
  try { const r = await store.me(); S.me = r.me; S.needsSetup = r.needsSetup; if (S.me && !linked) return go(S.me.isOffice ? 'office' : 'rider'); if (S.needsSetup && !linked) return go('login'); top(); } catch (e) { fail(e); }
}
window.claude?.hot?.snapshot?.(() => ({ view: S.view }));
if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start();
