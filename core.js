/* MT STOCK – calculation engine. Pure functions, no DOM, no storage.
   Quantities are whole numbers of thousandths, so decimals never drift. */
(function (g) {
  'use strict';
  const SCALE = 1000;
  const MAX_QTY = 999999999999; // 999,999,999.999
  const NAMES = ['Ms','Ca','L2','Bk','Kt','P','Xx','Ld','Pvc','Ap','Ap2','Bc','Nylon','Ridal','Buttal','Lt','Rc','Oc','Gb','Aa','Aw','Ma','Ly','202','Bc','Mc','Bt','Sl'];
  const defaultQualities = () => NAMES.map((name, i) => ({ id: 'q' + String(i + 1).padStart(2, '0'), name, order: i + 1, startQty: 0 }));

  /* "" -> 0; invalid -> null */
  function parseQty(text) {
    const s = String(text == null ? '' : text).trim();
    if (s === '') return 0;
    const m = /^(\d{1,9})(?:\.(\d{1,3}))?$|^\.(\d{1,3})$/.exec(s);
    if (!m) return null;
    return Number(m[1] || 0) * SCALE + Number(((m[2] || m[3] || '') + '000').slice(0, 3));
  }
  /* Quantity calculator: + - × ÷ and brackets, normal precedence.
     Works in exact fractions; only the final answer is rounded (to 3 decimals). */
  function calc(text) {
    const src = String(text == null ? '' : text).replace(/\s+/g, '').replace(/[×xX]/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
    if (src === '') return { value: 0, isExpr: false, rounded: false };
    const bad = error => ({ error });
    if (src.length > 100) return bad('The calculation is too long.');
    const tokens = src.match(/\d+(?:\.\d*)?|\.\d+|[-+*/()]|./g);
    let pos = 0, depth = 0;
    const stop = msg => { const e = new Error(msg); e.calc = true; throw e; };
    const gcd = (a, b) => { if (a < 0n) a = -a; while (b) [a, b] = [b, a % b]; return a || 1n; };
    const frac = (n, d) => { if (d < 0n) { n = -n; d = -d; } const g = gcd(n, d); return [n / g, d / g]; };
    function factor() {
      const t = tokens[pos++];
      if (t === undefined) stop('The calculation is incomplete.');
      if (t === '(') { if (++depth > 20) stop('Too many brackets.'); const v = expr(); if (tokens[pos++] !== ')') stop('A closing bracket is missing.'); depth--; return v; }
      if (!/^(\d|\.\d)/.test(t)) stop(/^[-+*/)]$/.test(t) ? 'Check the calculation near “' + t + '”.' : 'Use only numbers and + − × ÷ (no commas).');
      const [whole, dec = ''] = t.split('.');
      if (whole.length > 12 || dec.length > 6) stop('A number is too long.');
      return frac(BigInt((whole || '0') + dec), 10n ** BigInt(dec.length));
    }
    function term() {
      let a = factor();
      while (tokens[pos] === '*' || tokens[pos] === '/') {
        const op = tokens[pos++], b = factor();
        if (op === '/' && b[0] === 0n) stop('Cannot divide by zero.');
        a = op === '*' ? frac(a[0] * b[0], a[1] * b[1]) : frac(a[0] * b[1], a[1] * b[0]);
      }
      return a;
    }
    function expr() {
      let a = term();
      while (tokens[pos] === '+' || tokens[pos] === '-') {
        const op = tokens[pos++], b = term();
        a = frac(a[0] * b[1] + (op === '+' ? 1n : -1n) * b[0] * a[1], a[1] * b[1]);
      }
      return a;
    }
    try {
      const [n, d] = expr();
      if (pos < tokens.length) stop(/^[()]$/.test(tokens[pos]) ? 'Check the brackets.' : 'Use only numbers and + − × ÷ (no commas).');
      if (n < 0n) stop('The result is negative. A quantity cannot be below zero.');
      const isExpr = !/^(\d+\.?\d*|\.\d+)$/.test(src);
      const scaled = n * 1000n, q = scaled / d, r = scaled % d;
      if (!isExpr && r) stop('Use no more than 3 decimal places.');
      const value = q + (2n * r >= d ? 1n : 0n);
      if (value > BigInt(MAX_QTY)) stop('The number is too large.');
      return { value: Number(value), isExpr, rounded: r !== 0n };
    } catch (e) { if (e.calc) return bad(e.message); throw e; }
  }
  const grouper = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
  function fmt(v) {
    const a = Math.abs(v), frac = a % SCALE;
    let s = grouper.format((a - frac) / SCALE);
    if (frac) s += '.' + String(frac).padStart(3, '0').replace(/0+$/, '');
    return (v < 0 ? '-' : '') + s;
  }
  const plain = v => { const a = Math.abs(v), f = a % SCALE; return (v < 0 ? '-' : '') + (a - f) / SCALE + (f ? '.' + String(f).padStart(3, '0').replace(/0+$/, '') : ''); };

  const pad = n => String(n).padStart(2, '0');
  const localISO = (d = new Date()) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const showDate = iso => iso.slice(8, 10) + '-' + iso.slice(5, 7) + '-' + iso.slice(0, 4);
  function validDate(s) {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    const [y, m, d] = s.split('-').map(Number), t = new Date(Date.UTC(y, m - 1, d));
    return y >= 2000 && y <= 2100 && t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
  }
  const lastDay = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();

  /* per quality: Map(date -> {in,out}) */
  function movements(entries) {
    const byQ = new Map();
    for (const e of entries) {
      if (!byQ.has(e.qualityId)) byQ.set(e.qualityId, new Map());
      const days = byQ.get(e.qualityId);
      const d = days.get(e.date) || { in: 0, out: 0 };
      d.in += e.inQty; d.out += e.outQty;
      days.set(e.date, d);
    }
    return byQ;
  }
  /* per quality: ordered daily rows {date,opening,in,out,closing}. Independent running balance each. */
  function ledger(qualities, entries) {
    const mv = movements(entries), out = new Map();
    for (const q of qualities) {
      const days = mv.get(q.id) || new Map();
      let bal = q.startQty || 0;
      const rows = [...days.keys()].sort().map(date => {
        const d = days.get(date), opening = bal;
        bal = opening + d.in - d.out;
        return { date, opening, in: d.in, out: d.out, closing: bal };
      });
      out.set(q.id, { start: q.startQty || 0, rows });
    }
    return out;
  }
  /* closing balance at end of `date` (omit date for all entries) */
  function balanceAt(L, qid, date) {
    const l = L.get(qid); let bal = l.start;
    for (const r of l.rows) { if (date && r.date > date) break; bal = r.closing; }
    return bal;
  }
  /* opening carried forward from everything before `from`, plus movements inside [from,to] */
  function period(L, qid, from, to) {
    const l = L.get(qid); let opening = l.start, i = 0, o = 0, count = 0;
    for (const r of l.rows) {
      if (r.date < from) opening = r.closing;
      else if (r.date <= to) { i += r.in; o += r.out; count++; }
    }
    return { opening, in: i, out: o, closing: opening + i - o, days: count };
  }
  /* One table cell pair = every saved entry of a quality on a date. */
  function cellState(list) {
    const s = { in: 0, out: 0, remarks: '' };
    const notes = [];
    for (const e of list.slice().sort((a, b) => a.createdAt - b.createdAt)) { s.in += e.inQty; s.out += e.outQty; if (e.remarks) notes.push(e.remarks); }
    s.remarks = notes.join('\n');
    s.sig = JSON.stringify([s.in, s.out, s.remarks]);
    return s;
  }
  const totals = list => list.reduce((t, r) => ({ opening: t.opening + r.opening, in: t.in + r.in, out: t.out + r.out, closing: t.closing + r.closing }), { opening: 0, in: 0, out: 0, closing: 0 });

  /* First date where a change would push a balance below zero (or further below).
     Balances are checked at the close of each day. */
  function findNegative(qBefore, eBefore, qAfter, eAfter) {
    const A = ledger(qBefore, eBefore), B = ledger(qAfter, eAfter);
    for (const q of qAfter) {
      const a = A.get(q.id), b = B.get(q.id);
      if (b.start < 0 && b.start < a.start) return { quality: q, date: null, balance: b.start };
      const dates = [...new Set(a.rows.concat(b.rows).map(r => r.date))].sort();
      let i = 0, j = 0, x = a.start, y = b.start;
      for (const date of dates) {
        if (a.rows[i] && a.rows[i].date === date) x = a.rows[i++].closing;
        if (b.rows[j] && b.rows[j].date === date) y = b.rows[j++].closing;
        if (y < 0 && y < x) return { quality: q, date, balance: y };
      }
    }
    return null;
  }

  g.Core = { cellState, calc, SCALE, MAX_QTY, NAMES, defaultQualities, parseQty, fmt, plain, localISO, showDate, validDate, lastDay, ledger, balanceAt, period, totals, findNegative };
})(typeof window !== 'undefined' ? window : globalThis);
