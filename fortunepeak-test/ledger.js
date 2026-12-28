// The same money math as Fortunepeak.Domain/Ledger.cs. tests/totals.fixture.json is run against both.
export const times = (qty, cents) => Math.floor((Math.round(qty * 100) * cents + 50) / 100);

export const cost = r =>
  r.kind === 'material' ? times(r.qty, r.unitCents) + (r.taxCents || 0)
  : r.kind === 'labor' ? times(r.hours, r.rateCents)
  : r.amountCents || 0;

export const isCost = r => r.kind === 'expense' || r.kind === 'material' || r.kind === 'labor';
export const projectOf = r => (r.kind === 'project' ? r.id : r.projectId || '');

export function total(records, projectId) {
  const t = { contract: 0, received: 0, contractRemaining: 0, spent: 0, materials: 0, labor: 0, otherExpenses: 0, laborOwed: 0,
    budgetLeft: 0, loanApproved: 0, loanDrawn: 0, loanRemaining: 0, byCategory: {}, byMethod: {} };
  const add = (map, key, cents) => { map[key] = (map[key] || 0) + cents; };
  for (const r of records) {
    if (projectId && projectOf(r) !== projectId) continue;
    const c = cost(r);
    if (r.kind === 'project') t.contract += r.contractCents || 0;
    else if (r.kind === 'payment') t.received += c;
    else if (r.kind === 'loan' && r.approved) t.loanApproved += c;
    else if (r.kind === 'draw') t.loanDrawn += c;
    else if (isCost(r)) {
      t[{ expense: 'otherExpenses', material: 'materials', labor: 'labor' }[r.kind]] += c;
      add(t.byCategory, r.category, c);
      if (r.kind === 'labor' && !r.paid) t.laborOwed += c;
      else add(t.byMethod, r.method, c);
    }
  }
  t.spent = t.materials + t.labor + t.otherExpenses;
  t.contractRemaining = t.contract - t.received;
  t.budgetLeft = t.contract - t.spent;
  t.loanRemaining = t.loanApproved - t.loanDrawn;
  return t;
}

export const loanLeft = (records, loan, exceptDrawId) =>
  loan.amountCents - records.filter(r => r.kind === 'draw' && r.loanId === loan.id && r.id !== exceptDrawId).reduce((s, r) => s + r.amountCents, 0);

export const cashEffect = r =>
  r.kind === 'payment' || r.kind === 'draw' ? cost(r)
  : r.kind === 'bankentry' ? (r.in ? cost(r) : -cost(r))
  : isCost(r) && !(r.kind === 'labor' && !r.paid) ? -cost(r)
  : 0;

export const balance = (records, account) =>
  (account.openingCents || 0) + records.filter(r => r.accountId === account.id).reduce((s, r) => s + cashEffect(r), 0);

// Everything that goes when this record is deleted. The server applies the same rule.
export const withDependents = (records, id) =>
  records.filter(r => r.id === id || r.projectId === id || r.loanId === id);

// "1,234.5" → 123450. Returns null when it isn't an amount.
export function parseMoney(text) {
  const m = /^\s*(-?)\$?\s*(\d{1,3}(?:,\d{3})+|\d+)?(?:\.(\d{0,2}))?\s*$/.exec(text);
  if (!m || (m[2] === undefined && !m[3])) return null;
  const cents = Number((m[2] || '0').replace(/,/g, '')) * 100 + Number((m[3] || '').padEnd(2, '0'));
  return m[1] ? -cents : cents;
}

export const csvCell = value => {
  let s = String(value ?? '');
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s; // a leading = + - @ would run as a formula in Excel
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
