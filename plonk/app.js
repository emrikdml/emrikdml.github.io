import { PRODUCTS, COLOURS, CATEGORIES, DELIVERY, FREE_DELIVERY, byId, image, money } from './data.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const main = $('#main'), bagEl = $('.bag'), toastEl = $('.toast');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- saved in this browser ---------- */
const read = (k, d) => { try { return JSON.parse(localStorage.getItem('plonk.' + k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem('plonk.' + k, JSON.stringify(v)); } catch { /* private mode: keep going in memory */ } };
const state = {
  bag: read('bag', []).filter(l => byId(l.id)?.colours.includes(l.colour)),
  saved: read('saved', []).filter(byId),
  orders: read('orders', []),
};
const keep = k => write(k, state[k]);
const count = () => state.bag.reduce((n, l) => n + l.qty, 0);
const subtotal = () => state.bag.reduce((n, l) => n + l.qty * byId(l.id).price, 0);
const delivery = how => how === 'standard' && subtotal() >= FREE_DELIVERY ? 0 : DELIVERY[how].price;

/* ---------- small pieces ---------- */
const heart = id => `<button class="save" type="button" data-act="save" data-id="${id}" aria-pressed="${state.saved.includes(id)}" aria-label="Save ${byId(id).name}"><svg viewBox="0 0 24 24"><path d="M12 20S4 15 4 9.2A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 8 2.200C20 15 12 20 12 20z"/></svg></button>`;
const pic = (p, c, eager) => `<img src="${image(p.id, c)}" alt="${p.name} in ${COLOURS[c].name.toLowerCase()}" width="900" height="900" ${eager ? '' : 'loading="lazy"'} decoding="async">`;
function tile(p, { colour, cls = '', n = 0 } = {}) {
  const c = colour && p.colours.includes(colour) ? colour : p.colours[0];
  return `<article class="tile ${cls}" style="--n:${Math.min(n, 9)}" data-id="${p.id}">
    <a class="pic" href="#/p/${p.id}?c=${c}" style="--stage:${COLOURS[c].stage}">${pic(p, c, n < 4)}</a>
    ${heart(p.id)}
    <div class="under"><a class="tname" href="#/p/${p.id}?c=${c}">${p.name}</a><span class="price">${money(p.price)}</span>
    <div class="dots">${p.colours.map(k => `<button type="button" class="dot" data-act="tint" data-c="${k}" aria-pressed="${k === c}" aria-label="${p.name} in ${COLOURS[k].name.toLowerCase()}" style="--c:${COLOURS[k].hex}"></button>`).join('')}</div></div>
  </article>`;
}
const stepper = (qty, attrs, label) => `<div class="qty" role="group" aria-label="${label}"><button type="button" ${attrs} data-d="-1" aria-label="One fewer">−</button><output>${qty}</output><button type="button" ${attrs} data-d="1" aria-label="One more">+</button></div>`;

let toastTimer;
function toast(msg) { toastEl.textContent = msg; toastEl.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove('on'), 2400); }
function paintCount(bump) {
  const n = count(); $('[data-count]').textContent = n; $('.bagbtn').setAttribute('aria-label', `Bag, ${n} ${n === 1 ? 'item' : 'items'}`);
  if (bump && !calm) $('.bagbtn').animate([{ transform: 'scale(1)' }, { transform: 'scale(1.14,.86)' }, { transform: 'scale(.97,1.05)' }, { transform: 'scale(1)' }], { duration: 300, easing: 'ease-out' });
}

/* ---------- pages ---------- */
let leave = null;      // tidies up a page's 3D scene
let stage = null;      // the live product, once loaded

function home() {
  const mosaic = [['loaf', 'cobalt', 'big'], ['puff', 'butter', ''], ['mug', 'tomato', ''], ['noon', 'moss', ''], ['gumdrop', 'blush', ''], ['bump', 'milk', ''], ['hum', 'tomato', ''], ['reel', 'sky', 'big right'], ['wiggle', 'cobalt', ''], ['toot', 'moss', '']];
  main.innerHTML = `
  <section class="hero" style="--stage:#FBD55F">
    <div class="herotext"><h1>Things to plonk down at home</h1>
    <p>Lamps, chairs, kettles and vases with a bit of life in them. Tap one to meet it.</p>
    <a class="btn" href="#/shop">Shop everything</a></div>
    <canvas class="shelf" role="img" aria-label="A row of Plonk products: lamps, a kettle, an armchair, a vase, a speaker and a clock"></canvas>
    <div class="shelfstill" aria-hidden="true"></div>
    <a class="met" hidden></a>
  </section>
  <section class="wrap">
    <div class="head"><h2>Our favourites this week</h2><a class="link" href="#/shop">See all ${PRODUCTS.length}</a></div>
    <div class="mosaic">${mosaic.map(([id, c, cls], n) => tile(byId(id), { colour: c, cls, n })).join('')}</div>
  </section>
  <section class="paint" style="--stage:${COLOURS.tomato.stage}">
    <div class="wrap"><h2>Start with a colour</h2>
    <div class="pots" role="group" aria-label="Pick a colour">${Object.entries(COLOURS).map(([k, c]) => `<button type="button" class="pot" data-act="pot" data-c="${k}" aria-pressed="${k === 'tomato'}" style="--c:${c.hex}"><i></i>${c.name}</button>`).join('')}</div>
    <div class="row" data-row></div></div>
  </section>
  <section class="wrap facts">
    <div><h3>Delivery</h3><p>${money(DELIVERY.standard.price)} for 3 to 5 working days, free when you spend ${money(FREE_DELIVERY)}. Next day is ${money(DELIVERY.express.price)}.</p></div>
    <div><h3>Returns</h3><p>Live with it for 60 days. If it doesn't suit the room, send it back and we pay the postage.</p></div>
    <div><h3>Repairs</h3><p>Every lamp, clock and speaker comes with a five-year repair promise. Bulbs are on you.</p></div>
  </section>`;
  pot('tomato');
  const canvas = $('.shelf'), hero = $('.hero');
  let gone = false, stop = null;
  leave = () => { gone = true; stop?.(); };
  import("./stage.js?v=2").then(({ heroShelf }) => {
    if (gone) return;
    stop = heroShelf(canvas, (id, c, x, y) => {
      const p = byId(id), met = $('.met');
      hero.style.setProperty('--stage', COLOURS[c].stage);
      hero.classList.toggle('dark', ['blush', 'milk'].includes(c));
      met.hidden = false;
      const w = hero.clientWidth;
      met.style.left = Math.max(12, Math.min(w - 292, x * w - 140)) + 'px'; met.style.top = Math.max(12, canvas.offsetTop + y - 74) + 'px';
      met.href = `#/p/${id}?c=${c}`;
      met.innerHTML = `<b>${p.name}</b><span>${money(p.price)}</span><em>View</em>`;
      if (!calm) met.animate([{ transform: 'translateY(14px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 240, easing: 'cubic-bezier(.2,.9,.3,1.2)' });
    });
    hero.classList.add('live');
  }).catch(() => {
    // No 3D on this device: show the still images.
    $('.shelfstill').innerHTML = [['toot', 'butter'], ['loaf', 'blush'], ['puff', 'tomato']].map(([i, c]) => `<img src="${image(i, c)}" alt="">`).join('');
    canvas.remove();
  });
}
function pot(c) {
  $$('.pot').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === c));
  $('.paint').style.setProperty('--stage', COLOURS[c].stage);
  $('.paint').classList.toggle('dark', ['blush', 'milk'].includes(c));
  $('[data-row]').innerHTML = PRODUCTS.filter(p => p.colours.includes(c)).map((p, n) => `<a class="mini" style="--n:${n}" href="#/p/${p.id}?c=${c}">${pic(p, c)}<span>${p.name}</span><span>${money(p.price)}</span></a>`).join('');
}

function shop(q) {
  const cat = CATEGORIES[q.get('cat')] ? q.get('cat') : '', sort = q.get('sort') || '', term = q.get('q') || '', colour = COLOURS[q.get('colour')] ? q.get('colour') : '';
  const link = o => { const n = new URLSearchParams(q); for (const [k, v] of Object.entries(o)) v ? n.set(k, v) : n.delete(k); const s = n.toString(); return '#/shop' + (s ? '?' + s : ''); };
  main.innerHTML = `<section class="wrap shop">
    <h1>${cat ? CATEGORIES[cat] : 'Everything'}</h1>
    <div class="filters">
      <div class="chips" role="group" aria-label="Category"><a href="${link({ cat: '' })}" ${cat ? '' : 'aria-current="true"'}>All</a>${Object.entries(CATEGORIES).map(([k, v]) => `<a href="${link({ cat: k })}" ${cat === k ? 'aria-current="true"' : ''}>${v}</a>`).join('')}</div>
      <label class="find"><span class="sr">Search</span><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.500"/></svg><input type="search" placeholder="Search lamps, mugs, vases" value="${esc(term)}" data-find></label>
      <label class="sort"><span class="sr">Sort</span><select data-sort><option value="">Our order</option><option value="low" ${sort === 'low' ? 'selected' : ''}>Price, low to high</option><option value="high" ${sort === 'high' ? 'selected' : ''}>Price, high to low</option><option value="name" ${sort === 'name' ? 'selected' : ''}>Name, A to Z</option></select></label>
      <div class="dots tints" role="group" aria-label="Colour">${Object.entries(COLOURS).map(([k, c]) => `<a class="dot" href="${link({ colour: colour === k ? '' : k })}" ${colour === k ? 'aria-current="true"' : ''} aria-label="${colour === k ? 'Stop showing only' : 'Show only'} ${c.name.toLowerCase()}" style="--c:${c.hex}"></a>`).join('')}</div>
    </div>
    <p class="found" role="status"></p>
    <div class="grid"></div></section>`;
  const fill = t => {
    const s = t.trim().toLowerCase();
    let list = PRODUCTS.filter(p => (!cat || p.cat === cat) && (!colour || p.colours.includes(colour)) && (!s || (p.name + ' ' + p.blurb + ' ' + CATEGORIES[p.cat] + ' ' + p.made).toLowerCase().includes(s)));
    if (sort === 'low') list.sort((a, b) => a.price - b.price); if (sort === 'high') list.sort((a, b) => b.price - a.price); if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name));
    $('.found').textContent = `${list.length} ${list.length === 1 ? 'thing' : 'things'}${colour ? ' in ' + COLOURS[colour].name.toLowerCase() : ''}`;
    $('.grid').innerHTML = list.length ? list.map((p, n) => tile(p, { colour, n })).join('') : `<div class="empty"><h2>Nothing matches that</h2><p>Try a shorter word, or clear the filters and look at all ${PRODUCTS.length}.</p><a class="btn" href="#/shop">Clear filters</a></div>`;
  };
  fill(term);
  $('[data-find]').addEventListener('input', e => { history.replaceState(null, '', link({ q: e.target.value.trim() })); q.set('q', e.target.value.trim()); fill(e.target.value); });
  $('[data-sort]').addEventListener('change', e => { location.hash = link({ sort: e.target.value }); });
}

function product(id, q) {
  const p = byId(id); if (!p) return missing();
  let c = p.colours.includes(q.get('c')) ? q.get('c') : p.colours[0], qty = 1, lit = false;
  const mates = PRODUCTS.filter(x => x.id !== id).sort((a, b) => (b.colours.includes(c) - a.colours.includes(c)) || ((a.cat === p.cat) - (b.cat === p.cat))).slice(0, 4);
  main.innerHTML = `<section class="pdp">
    <div class="stage" style="--stage:${COLOURS[c].stage}">
      <div class="still">${pic(p, c, true)}</div>
      <canvas tabindex="0" role="img" aria-label="${p.name} in 3D. Use the left and right arrow keys to turn it."></canvas>
      ${heart(id)}
      <p class="hint">Drag to turn it round</p>
      ${p.lamp ? '<button class="switch" type="button" data-act="light" aria-pressed="false">Turn it on</button>' : ''}
    </div>
    <div class="info">
      <a class="link back" href="#/shop?cat=${p.cat}">${CATEGORIES[p.cat]}</a>
      <h1>${p.name}</h1>
      <p class="bigprice">${money(p.price)}</p>
      <p class="blurb">${p.blurb}</p>
      <fieldset class="swatches"><legend>Colour: <b data-cname>${COLOURS[c].name}</b></legend>${p.colours.map(k => `<label class="sw" style="--c:${COLOURS[k].hex}"><input type="radio" name="colour" value="${k}" ${k === c ? 'checked' : ''}><i></i><span class="sr">${COLOURS[k].name}</span></label>`).join('')}</fieldset>
      <div class="buy">${stepper(1, 'data-act="pqty"', 'How many')}<button class="btn add" type="button" data-act="add">Add to bag</button></div>
      <p class="note">${p.price >= FREE_DELIVERY ? 'Free standard delivery on this one.' : `Delivery is ${money(DELIVERY.standard.price)}, or free when you spend ${money(FREE_DELIVERY)}.`}</p>
      <dl><dt>Size</dt><dd>${p.size}</dd><dt>Made from</dt><dd>${p.made}</dd><dt>Looking after it</dt><dd>${p.care}</dd></dl>
    </div></section>
    <section class="wrap"><div class="head"><h2>Looks good next to</h2></div><div class="grid four">${mates.map((m, n) => tile(m, { colour: c, n })).join('')}</div></section>`;
  document.title = `${p.name}, ${money(p.price)} at Plonk`;
  const el = $('.stage');
  let gone = false;
  leave = () => { gone = true; stage?.destroy(); stage = null; };
  import("./stage.js?v=2").then(({ productStage }) => {
    if (gone) return;
    stage = productStage($('canvas', el), id, c);
    if (lit) stage.light(true);
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('live')));
  }).catch(() => { $('canvas', el)?.remove(); $('.hint')?.remove(); $('.switch')?.remove(); });
  $('.swatches').addEventListener('change', e => {
    c = e.target.value; $('[data-cname]').textContent = COLOURS[c].name;
    el.style.setProperty('--stage', COLOURS[c].stage); $('.still').innerHTML = pic(p, c, true); stage?.colour(c); if (lit) stage?.light(true);
    history.replaceState(null, '', `#/p/${id}?c=${c}`);
  });
  page = {
    pqty(b) { qty = Math.max(1, Math.min(9, qty + +b.dataset.d)); $('.buy output').textContent = qty; },
    add() { addToBag(id, c, qty); fly($('.still img')); },
    light(b) { lit = !lit; b.setAttribute('aria-pressed', lit); b.textContent = lit ? 'Turn it off' : 'Turn it on'; el.classList.toggle('night', lit); stage?.light(lit); },
  };
}
let page = {};

function addToBag(id, colour, qty) {
  const line = state.bag.find(l => l.id === id && l.colour === colour);
  if (line) line.qty = Math.min(9, line.qty + qty); else state.bag.push({ id, colour, qty });
  keep('bag');
}
// The product drops into the bag button, then the bag opens.
function fly(img) {
  const land = () => { paintCount(true); openBag(); };
  if (calm || !img) return land();
  const a = img.getBoundingClientRect(), b = $('.bagbtn').getBoundingClientRect(), s = Math.min(a.width, 320);
  const g = document.createElement('img'); g.src = img.src; g.alt = ''; g.className = 'fly'; g.style.width = s + 'px';
  const x0 = a.left + a.width / 2 - s / 2, y0 = Math.max(60, a.top + a.height / 2 - s / 2), x1 = b.left + b.width / 2 - s / 2, y1 = b.top + b.height / 2 - s / 2;
  document.body.append(g);
  g.animate([
    { transform: `translate(${x0}px,${y0}px) scale(1)`, easing: 'cubic-bezier(.3,.1,.6,1)' },
    { transform: `translate(${(x0 + x1) / 2}px,${Math.min(y0, y1) - 30}px) scale(.6)`, offset: 0.5, easing: 'cubic-bezier(.5,0,.8,.5)' },
    { transform: `translate(${x1}px,${y1}px) scale(.08)` },
  ], { duration: 300 }).finished.finally(() => { g.remove(); land(); });
}

function saved() {
  const list = state.saved.map(byId);
  main.innerHTML = `<section class="wrap shop"><h1>Saved</h1>${list.length ? `<div class="grid">${list.map((p, n) => tile(p, { n })).join('')}</div>` : `<div class="empty"><h2>Nothing saved yet</h2><p>Tap the heart on anything you like and it will wait for you here.</p><a class="btn" href="#/shop">Shop everything</a></div>`}</section>`;
}

/* ---------- bag ---------- */
const lines = edit => state.bag.map((l, i) => { const p = byId(l.id); return `<li style="--n:${i}"><a class="thumb" href="#/p/${l.id}?c=${l.colour}" style="--stage:${COLOURS[l.colour].stage}">${pic(p, l.colour, true)}</a>
  <div><a class="tname" href="#/p/${l.id}?c=${l.colour}">${p.name}</a><span class="soft">${COLOURS[l.colour].name}</span>${edit ? stepper(l.qty, `data-act="lqty" data-i="${i}"`, `How many ${p.name}`) : `<span class="soft">Quantity ${l.qty}</span>`}</div>
  <div class="end"><span class="price">${money(p.price * l.qty)}</span>${edit ? `<button class="link" type="button" data-act="drop" data-i="${i}" aria-label="Remove ${p.name}">Remove</button>` : ''}</div></li>`; }).join('');
function paintBag(still) {
  const n = subtotal(), left = FREE_DELIVERY - n;
  bagEl.classList.toggle('settled', !!still);
  bagEl.innerHTML = `<div class="baghead"><h2 id="bagtitle">Your bag</h2><button class="close" type="button" data-act="close" aria-label="Close bag"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
  ${state.bag.length ? `<div class="free"><p>${left > 0 ? `Spend ${money(left)} more for free delivery` : 'You get free standard delivery'}</p><div class="track"><i style="transform:scaleX(${Math.min(1, n / FREE_DELIVERY)})"></i></div></div>
  <ul class="lines">${lines(true)}</ul>
  <div class="bagfoot"><p class="sum"><span>Subtotal</span><b>${money(n)}</b></p><a class="btn full" href="#/checkout">Go to checkout</a></div>`
    : `<div class="empty"><h2>Your bag is empty</h2><p>Add something and it will land in here.</p><a class="btn" href="#/shop">Shop everything</a></div>`}`;
}
function openBag() { paintBag(); if (!bagEl.open) bagEl.showModal(); }
function closeBag() {
  if (!bagEl.open || bagEl.classList.contains('closing')) return;
  if (calm) return bagEl.close();
  bagEl.classList.add('closing');
  setTimeout(() => { bagEl.classList.remove('closing'); bagEl.close(); }, 200);
}
bagEl.addEventListener('click', e => { if (e.target === bagEl) closeBag(); });
bagEl.addEventListener('cancel', e => { e.preventDefault(); closeBag(); });

/* ---------- checkout and orders ---------- */
const FIELDS = [
  ['email', 'Email', 'email', 'email', v => /^\S+@\S+\.\S+$/.test(v), 'Enter an email address like sam@home.com'],
  ['name', 'Full name', 'text', 'name', v => v.length > 1, 'Enter a name for the parcel'],
  ['street', 'Street address', 'text', 'street-address', v => v.length > 3, 'Enter a street and number'],
  ['city', 'City', 'text', 'address-level2', v => v.length > 1, 'Enter a city'],
  ['zip', 'ZIP code', 'text', 'postal-code', v => /^[\w -]{3,10}$/.test(v), 'Enter a ZIP code, for example 76039'],
];
function checkout() {
  if (!state.bag.length) { main.innerHTML = `<section class="wrap shop"><div class="empty"><h1>Your bag is empty</h1><p>Add something before you check out.</p><a class="btn" href="#/shop">Shop everything</a></div></section>`; return; }
  let how = 'standard';
  main.innerHTML = `<section class="wrap co"><h1>Checkout</h1><form novalidate>
    <fieldset><legend>Where should it go?</legend>
      <p class="test">This is a test checkout. Made-up details are fine, and nothing leaves this browser. <button type="button" class="link" data-act="sample">Fill in a sample address</button></p>
      <div class="fields">${FIELDS.map(([k, l, t, a]) => `<label class="f-${k}">${l}<input name="${k}" type="${t}" autocomplete="${a}" aria-describedby="e-${k}"><span class="err" id="e-${k}"></span></label>`).join('')}</div></fieldset>
    <fieldset><legend>How fast?</legend><div class="opts">${Object.entries(DELIVERY).map(([k, d]) => `<label class="opt"><input type="radio" name="how" value="${k}" ${k === how ? 'checked' : ''}><i></i><span><b>${d.name}</b>${d.when}</span><span class="price">${delivery(k) ? money(delivery(k)) : 'Free'}</span></label>`).join('')}</div></fieldset>
    <fieldset><legend>Payment</legend><div class="opt solo"><span><b>Test payment</b>No card needed. You won't be charged.</span></div></fieldset>
    <button class="btn full" type="submit">Place test order</button></form>
    <aside class="sumbox"><h2>Your order</h2><ul class="lines">${lines(false)}</ul><div data-totals></div></aside></section>`;
  const totals = () => { const d = delivery(how); $('[data-totals]').innerHTML = `<p class="sum"><span>Subtotal</span><span>${money(subtotal())}</span></p><p class="sum"><span>Delivery</span><span>${d ? money(d) : 'Free'}</span></p><p class="sum total"><span>Total</span><b>${money(subtotal() + d)}</b></p>`; };
  totals();
  const form = $('form'), check = ([k, , , , ok, msg]) => { const i = form.elements[k], good = ok(i.value.trim()); i.setAttribute('aria-invalid', !good); $('#e-' + k).textContent = good ? '' : msg; return good; };
  form.addEventListener('change', e => { if (e.target.name === 'how') { how = e.target.value; totals(); } else { const f = FIELDS.find(f => f[0] === e.target.name); if (f) check(f); } });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const bad = FIELDS.filter(f => !check(f)); if (bad.length) return form.elements[bad[0][0]].focus();
    const o = { no: 'PL-' + (1001 + state.orders.length), at: Date.now(), name: form.elements.name.value.trim(), city: form.elements.city.value.trim(), how, delivery: delivery(how), total: subtotal() + delivery(how), items: state.bag };
    state.orders.unshift(o); state.bag = []; keep('orders'); keep('bag'); paintCount(); location.hash = `#/orders/${o.no}`;
  });
  page = { sample() { const v = { email: 'sam@home.com', name: 'Sam Sample', street: '12 Test Lane', city: 'Euless', zip: '76039' }; FIELDS.forEach(f => { form.elements[f[0]].value = v[f[0]]; check(f); }); } };
}
const day = t => new Date(t).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
function due(o) { const d = new Date(o.at); let n = o.how === 'express' ? 1 : 5; while (n) { d.setDate(d.getDate() + 1); if (d.getDay() % 6) n--; } return d; }
const pile = o => `<div class="pile">${o.items.map((l, i) => `<a href="#/p/${l.id}?c=${l.colour}" style="--stage:${COLOURS[l.colour].stage};--n:${i}">${pic(byId(l.id), l.colour, true)}${l.qty > 1 ? `<b>${l.qty}</b>` : ''}</a>`).join('')}</div>`;
function order(no) {
  const o = state.orders.find(o => o.no === no); if (!o) return missing();
  main.innerHTML = `<section class="wrap done"><h1>Plonk! That's ordered</h1><p class="blurb">Thanks, ${esc(o.name.split(' ')[0])}. Test order ${o.no} would reach ${esc(o.city)} by ${day(due(o))}.</p>${pile(o)}
  <p class="sum total"><span>Total, with ${o.delivery ? money(o.delivery) : 'free'} delivery</span><b>${money(o.total)}</b></p><div class="two"><a class="btn" href="#/shop">Keep shopping</a><a class="btn ghost" href="#/orders">See all orders</a></div></section>`;
}
function orders() {
  main.innerHTML = `<section class="wrap shop"><h1>Orders</h1>${state.orders.length ? `<div class="orders">${state.orders.map(o => `<article><div class="head"><h2><a href="#/orders/${o.no}">${o.no}</a></h2><b>${money(o.total)}</b></div><p class="soft">Ordered ${day(o.at)}. Due by ${day(due(o))}.</p>${pile(o)}</article>`).join('')}</div>` : `<div class="empty"><h2>No orders yet</h2><p>Place a test order and it will show up here. It's free.</p><a class="btn" href="#/shop">Shop everything</a></div>`}</section>`;
}
function missing() { main.innerHTML = `<section class="wrap shop"><div class="empty"><h1>That page isn't here</h1><p>The link may be old or mistyped.</p><a class="btn" href="#/shop">Shop everything</a></div></section>`; }

/* ---------- moving between pages ---------- */
let clicked = null;
function render() {
  leave?.(); leave = null; page = {};
  const [path, qs] = (location.hash.slice(1) || '/').split('?'), q = new URLSearchParams(qs), [, a = '', b] = path.split('/');
  document.title = 'Plonk: lamps, chairs and things for shelves';
  ({ '': home, shop: () => shop(q), p: () => product(b, q), saved, checkout, orders: () => b ? order(b) : orders() }[a] || missing)();
  const tab = { '': 'home', shop: 'shop', p: 'shop', saved: 'saved', orders: 'orders' }[a];
  $$('.tabs a').forEach(t => t.toggleAttribute('aria-current', t.dataset.tab === tab));
  $$('.nav a').forEach(t => t.toggleAttribute('aria-current', a === 'shop' && t.getAttribute('href') === '#/shop' + (q.get('cat') ? '?cat=' + q.get('cat') : '')));
  $('meta[name=theme-color]').content = a ? '#ffffff' : '#FBD55F';
  document.body.dataset.page = a || 'home';
}
let lastPath = null;
function go() {
  const path = location.hash.split('?')[0], same = path === lastPath, first = lastPath === null; lastPath = path;
  if (bagEl.open) closeBag();
  const run = () => { render(); if (!same) scrollTo(0, 0); if (!first && !same) { const h = $('h1', main); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } } };
  const from = clicked; clicked = null;
  if (first || same || calm || !document.startViewTransition) return run();
  // The picture you tapped grows into the product page.
  if (from) from.style.viewTransitionName = 'product';
  const t = document.startViewTransition(() => { if (from) from.style.viewTransitionName = ''; run(); const s = $('.still'); if (from && s) s.style.viewTransitionName = 'product'; });
  t.finished.finally(() => { const s = $('.still'); if (s) s.style.viewTransitionName = ''; });
}
addEventListener('hashchange', go);

const acts = {
  bag: openBag, close: closeBag, pot: b => pot(b.dataset.c),
  save(b) {
    const id = b.dataset.id, on = !state.saved.includes(id);
    state.saved = on ? [id, ...state.saved] : state.saved.filter(x => x !== id); keep('saved');
    $$(`.save[data-id="${id}"]`).forEach(x => x.setAttribute('aria-pressed', on));
    if (on && !calm) $('svg', b).animate([{ transform: 'scale(1)' }, { transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' });
    toast(on ? `${byId(id).name} saved` : `${byId(id).name} removed from saved`);
    if (!on && location.hash.startsWith('#/saved')) saved();
  },
  tint(b) {
    const t = b.closest('.tile'), p = byId(t.dataset.id), c = b.dataset.c;
    $$('.dot', t).forEach(d => d.setAttribute('aria-pressed', d === b));
    $('.pic', t).style.setProperty('--stage', COLOURS[c].stage); $('.pic', t).innerHTML = pic(p, c, true);
    $$('a', t).forEach(a => { a.href = `#/p/${p.id}?c=${c}`; });
  },
  lqty(b) { const l = state.bag[b.dataset.i]; l.qty = Math.min(9, l.qty + +b.dataset.d); if (l.qty < 1) state.bag.splice(b.dataset.i, 1); const s = b.dataset; keep('bag'); paintCount(); paintBag(true); sync(); $(`[data-act="lqty"][data-i="${s.i}"][data-d="${s.d}"]`, bagEl)?.focus(); },
  drop(b) { const [l] = state.bag.splice(b.dataset.i, 1); keep('bag'); paintCount(); paintBag(true); sync(); toast(`${byId(l.id).name} removed`); $('.close', bagEl).focus(); },
  reset() { state.bag = []; state.saved = []; state.orders = []; ['bag', 'saved', 'orders'].forEach(keep); paintCount(); render(); toast('Bag, saved items and test orders cleared'); },
};
const sync = () => { if (location.hash.startsWith('#/checkout')) checkout(); };
document.addEventListener('click', e => {
  if (e.target.closest('.skip')) { e.preventDefault(); main.focus(); return; }
  const a = e.target.closest('a.pic, a.mini'); if (a) clicked = a.classList.contains('mini') ? $('img', a) : a;
  const link = e.target.closest('dialog a'); if (link && link.hash === location.hash) closeBag();
  const b = e.target.closest('[data-act]'); if (b) (page[b.dataset.act] || acts[b.dataset.act])?.(b);
});

paintCount();
go();
