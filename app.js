/* MT STOCK – user interface */
(function () {
  'use strict';
  const C = Core, F = C.fmt;
  let S = null, L = null;           // data + ledger
  const ui = { phoneView: 'cards', details: true, totals: false, mm: C.localISO().slice(5, 7), yy: C.localISO().slice(0, 4), cardDate: '', cardQ: '', regMonth: null, stockSearch: '', entrySearch: '', entryLimit: 50, tab: 'daily', date: C.localISO(), month: C.localISO().slice(0, 7), year: +C.localISO().slice(0, 4), repQ: '', qFrom: '', qTo: '', qSearch: '', trashSearch: '', noteSearch: '', lastDate: null };
  const channel = 'BroadcastChannel' in window ? new BroadcastChannel('mtstock') : null;
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const mq = window.matchMedia('(max-width: 800px), (max-height: 500px) and (pointer: coarse)');

  const ICON = {
    home: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10', stock: 'M3 4h18v16H3zM3 10h18M3 15h18M9 4v16', add: 'M12 5v14M5 12h14',
    reports: 'M4 20V10M10 20V4M16 20v-7M3 20h18', notes: 'M6 3h9l4 4v14H6zM9 11h7M9 15h7', calc: 'M6 3h12v18H6zM9 7h6M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01', trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
    edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4', back: 'M15 5l-7 7 7 7'
  };
  const icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[n]}"/></svg>`;

  const remember = (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} };
  try { if (localStorage.getItem('mtstock-view') === 'table') ui.phoneView = 'table'; } catch (_) {}
  /* ---------- helpers ---------- */
  const qById = id => S.qualities.find(q => q.id === id);
  /* The list contains "Bc" twice: a small list-position tag tells identical names apart. */
  const dupTag = q => S.qualities.filter(x => x.name === q.name).length > 1 ? '#' + q.order : '';
  const qLabel = q => q.name + (dupTag(q) ? ' ' + dupTag(q) : '');
  const qHtml = q => esc(q.name) + (dupTag(q) ? ` <span class="tag" title="Position ${q.order} in the quality list">${dupTag(q)}</span>` : '');
  const num = v => v ? F(v) : '<span class="dash">–</span>';
  const bal = v => `<span class="${v < 0 ? 'neg' : ''}">${F(v)}</span>`;
  const qOptions = (sel, first) => `<option value="">${first}</option>` + S.qualities.map(q => `<option value="${q.id}"${q.id === sel ? ' selected' : ''}>${esc(qLabel(q))}</option>`).join('');
  const stamp = t => { if (!t) return '–'; const d = new Date(t); return C.showDate(C.localISO(d)) + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); };
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const regDate = iso => iso.slice(8, 10) + ' ' + MON[+iso.slice(5, 7) - 1] + ' ' + iso.slice(0, 4);
  const detailsBtn = () => `<button type="button" class="btn toggle" id="detailsBtn" aria-pressed="${ui.details}">${ui.details ? 'HIDE' : 'SHOW'} IN / OUT DETAILS</button>`;
  const monthName = m => new Date(+m.slice(0, 4), +m.slice(5, 7) - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  const hasStock = qid => L.get(qid).rows.length > 0 || L.get(qid).start !== 0;
  const fileStamp = () => { const d = new Date(); return C.localISO(d) + '_' + String(d.getHours()).padStart(2, '0') + String(d.getMinutes()).padStart(2, '0'); };

  /* ---------- feedback ---------- */
  let toastTimer;
  function toast(msg, action, fn, ms) {
    const t = $('#toast');
    t.innerHTML = `<span>${esc(msg)}</span>${action ? `<button class="btn small light" id="toastBtn">${esc(action)}</button>` : ''}<button class="x" aria-label="Dismiss">×</button>`;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, ms || (action ? 20000 : 4000));
    $('.x', t).onclick = () => { t.hidden = true; };
    if (action) $('#toastBtn').onclick = () => { t.hidden = true; fn(); };
  }
  function dialog({ title, body = '', ok = 'OK', cancel = 'Cancel', danger = false, validate }) {
    return new Promise(res => {
      const d = document.createElement('dialog');
      d.innerHTML = `<form method="dialog" novalidate><h2>${esc(title)}</h2><div class="dbody">${body}</div><p class="error" role="alert"></p><div class="actions">${cancel ? `<button type="button" class="btn light" data-c>${esc(cancel)}</button>` : ''}<button type="submit" class="btn ${danger ? 'danger' : ''}">${esc(ok)}</button></div></form>`;
      document.body.appendChild(d);
      const done = v => { d.close(); d.remove(); res(v); };
      $('form', d).onsubmit = async e => {
        e.preventDefault();
        if (!validate) return done(true);
        try { const v = await validate(d); done(v === undefined ? true : v); } catch (err) { $('.error', d).textContent = err.message; }
      };
      if (cancel) $('[data-c]', d).onclick = () => done(false);
      d.addEventListener('cancel', e => { e.preventDefault(); done(false); });
      d.showModal();
      if (danger && cancel) $('[data-c]', d).focus();
    });
  }
  const alertBox = (title, msg) => dialog({ title, body: `<p>${esc(msg)}</p>`, cancel: null });
  function showError(e) {
    if (!(e && e.userError)) console.error(e);
    if (e && e.userError) return alertBox('Not saved', e.message);
    const full = e && e.name === 'QuotaExceededError';
    return alertBox('Storage error', (full ? 'The device storage is full. Free some space and try again.' : 'The data could not be read or saved: ' + (e && e.message || e)) + ' Your last change was NOT saved.');
  }

  async function reload() { S = await DB.readAll(); L = C.ledger(S.qualities, S.entries); }
  async function changed() { await reload(); if (channel) channel.postMessage('changed'); }

  /* ---------- actions ---------- */
  async function removeEntry(id) {
    const e = S.entries.find(x => x.id === id); if (!e) return;
    const yes = await dialog({ title: 'Delete this entry?', ok: 'Delete', danger: true, body: `${entryFacts(e, qLabel(qById(e.qualityId)))}<p>It will move to Deleted Records and balances will be recalculated.</p>` });
    if (!yes) return;
    try {
      await DB.deleteEntry(id); await changed(); render();
      toast('Entry deleted.', 'Undo', () => restore(id, 'Deletion undone. Entry restored.'));
    } catch (err) { showError(err); }
  }
  async function restore(id, msg) {
    try { await DB.restoreEntry(id); await changed(); render(); toast(msg || 'Entry restored.'); }
    catch (err) { showError(err); }
  }
  const entryFacts = (e, name) => `<dl class="facts"><dt>Date</dt><dd>${C.showDate(e.date)}</dd><dt>Quality</dt><dd>${esc(name)}</dd><dt>IN</dt><dd>${F(e.inQty)}</dd><dt>OUT</dt><dd>${F(e.outQty)}</dd><dt>Remarks</dt><dd class="pre">${esc(e.remarks) || '–'}</dd></dl>`;

  function exportSheets(kind, sheets, base) {
    try {
      Exporter.download(kind === 'xlsx' ? Exporter.xlsx(sheets) : Exporter.pdf(sheets), `${base}.${kind}`);
      const odd = kind === 'pdf' && sheets.some(s => /[^\x20-\x7E\xA0-\xFF–—]/.test(JSON.stringify([s.title, s.subtitle, s.head, s.rows]).replace(/\\[nrt]/g, ' ')));
      toast(odd ? 'PDF created. Some non-English characters show as "?" in PDF; use Excel to keep them.' : `${kind === 'xlsx' ? 'Excel' : 'PDF'} file created.`, null, null, odd ? 9000 : 4000);
    } catch (err) { alertBox('Export failed', err.message); }
  }

  /* ---------- Home ---------- */
  function pageHome() {
    const today = C.localISO(), m = today.slice(0, 7), y = today.slice(0, 4);
    const sum = (from, to) => C.totals(S.qualities.map(q => C.period(L, q.id, from, to)));
    const d = sum(today, today), mo = sum(m + '-01', m + '-31'), yr = sum(y + '-01-01', y + '-12-31');
    const available = S.qualities.reduce((t, q) => t + C.balanceAt(L, q.id), 0);
    const active = S.qualities.filter(q => C.balanceAt(L, q.id) !== 0).length;
    const last = S.meta.lastBackup, dirty = Math.max(0, ...S.entries.map(e => e.updatedAt), ...S.notes.map(n => n.updatedAt), ...S.trash.map(t => t.deletedAt));
    const remind = dirty && (!last || (dirty > last && Date.now() - last > 7 * 864e5));
    const period = (title, when, x, a, b) => `<div class="card period"><h2>${title}</h2><p>${when}</p><div class="pair"><div class="stat"><div class="label">${a} IN</div><div class="value">${F(x.in)}</div></div><div class="stat"><div class="label">${b} OUT</div><div class="value out">${F(x.out)}</div></div></div></div>`;
    const quick = (href, ic, title, sub) => `<a class="card quick" href="${href}"><span class="qicon">${icon(ic)}</span><span><b>${title}</b><small>${sub}</small></span></a>`;
    return `<div class="pagehead"><div><h1>Dashboard</h1><p class="muted">${new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p></div><a class="btn" href="#stock">${icon('stock')} Open Stock Table</a></div>
    ${remind ? `<div class="notice">${last ? 'Your last backup was ' + stamp(last) + '.' : 'You have not made a backup yet.'} <a href="#settings">Back up now</a></div>` : ''}
    <div class="hero stats"><div class="stat"><div class="label">Total available stock</div><div class="value">${bal(available)}</div><div class="sub">All qualities, now</div></div>
    <div class="stat side"><div class="label">Active qualities</div><div class="value">${active}</div><div class="sub">with stock on hand, of ${S.qualities.length}</div></div></div>
    <div class="grid periods">${period('Today', C.showDate(today), d, "Today's", "Today's")}${period('This month', monthName(m), mo, 'Monthly', 'Monthly')}${period('This year', 'Year ' + y, yr, 'Annual', 'Annual')}</div>
    <div class="grid quicks">${quick('#stock', 'stock', 'Stock Table', 'Enter IN and OUT')}${quick('#reports', 'reports', 'Summary &amp; Totals', 'Daily, monthly, annual')}${quick('#notes', 'notes', 'My Notes', 'Write and search notes')}${quick('#settings', 'edit', 'Backup &amp; Settings', 'Keep your data safe')}</div>`;
  }

  /* ---------- Pending changes (draft) ----------
     Typing never touches saved records. It is held here, written to this device on every keystroke,
     and becomes real only through SAVE CHANGES. */
  const DRAFT_KEY = 'mtstock-draft';
  const emptyDraft = () => ({ at: 0, cells: {}, dates: [] });
  let draftS = emptyDraft(), draftTimer = null, draftWarned = false, saveBusy = false;

  const savedList = key => { const [d, q] = key.split('|'); return S.entries.filter(e => e.date === d && e.qualityId === q); };
  const savedState = key => C.cellState(savedList(key));
  const fieldText = (state, f) => f === 'remarks' ? state.remarks : state[f] ? C.plain(state[f]) : '';
  /* value of a cell including pending typing; an unfinished/invalid sum keeps the saved figure */
  function cellValue(key, base) {
    const d = draftS.cells[key], v = { in: base.in, out: base.out, remarks: base.remarks, bad: false };
    if (!d) return v;
    for (const f of ['in', 'out']) if (d[f] !== undefined) { const r = C.calc(d[f]); if (r.error) v.bad = true; else v[f] = r.value; }
    if (d.remarks !== undefined) v.remarks = d.remarks;
    return v;
  }
  function effectiveEntries() {
    const keys = new Set(Object.keys(draftS.cells));
    if (!keys.size) return S.entries;
    const grouped = new Map([...keys].map(k => [k, []]));
    const rest = S.entries.filter(e => { const g = grouped.get(e.date + '|' + e.qualityId); if (g) g.push(e); return !g; });
    for (const [key, list] of grouped) {
      const [date, qualityId] = key.split('|'), v = cellValue(key, C.cellState(list));
      if (v.in || v.out) rest.push({ id: 'draft:' + key, date, qualityId, inQty: v.in, outQty: v.out, remarks: v.remarks, createdAt: 0 });
    }
    return rest;
  }
  const savedDates = () => new Set((S.meta.dates || []).concat(S.entries.map(e => e.date)));
  const tableDates = () => [...new Set([...savedDates(), ...draftS.dates, ...Object.keys(draftS.cells).map(k => k.slice(0, 10))])].sort();
  const newDates = () => { const have = savedDates(); return draftS.dates.filter(d => !have.has(d)); };
  const pendingCount = () => Object.keys(draftS.cells).length + newDates().length;
  const invalidKeys = () => Object.keys(draftS.cells).filter(k => ['in', 'out'].some(f => draftS.cells[k][f] !== undefined && C.calc(draftS.cells[k][f]).error));

  function writeDraft(now) {
    draftS.at = Date.now();
    let local = true;
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(draftS)); } catch (_) { local = false; }   // immediate copy
    clearTimeout(draftTimer);
    const store = () => DB.setMeta('draft', JSON.parse(JSON.stringify(draftS))).then(() => { if (channel) channel.postMessage('draft'); }).catch(e => {
      if (!local && !draftWarned) { draftWarned = true; alertBox('Draft could not be stored', 'This device could not keep a copy of your unsaved typing (' + e.message + '). Keep the app open and press SAVE CHANGES now.'); }
    });
    if (now) return store();
    draftTimer = setTimeout(store, 200);
  }
  function loadDraft() {
    let local = null;
    try { local = JSON.parse(localStorage.getItem(DRAFT_KEY)); } catch (_) {}
    const stored = S.meta.draft;
    const pick = [local, stored].filter(d => d && d.cells && Array.isArray(d.dates)).sort((a, b) => b.at - a.at)[0];
    draftS = emptyDraft();
    if (!pick) return;
    draftS.at = pick.at;
    draftS.dates = pick.dates.filter(C.validDate);
    for (const [k, v] of Object.entries(pick.cells)) {
      const [d, q] = k.split('|');
      if (C.validDate(d) && qById(q) && v && typeof v.was === 'string') draftS.cells[k] = v;
    }
  }
  function setField(key, field, text) {
    const base = savedState(key), d = draftS.cells[key] || { was: base.sig };
    const same = field === 'remarks' ? text.trim() === base.remarks : text.trim() === fieldText(base, field);
    if (same) delete d[field]; else d[field] = text;
    if (d.in === undefined && d.out === undefined && d.remarks === undefined) delete draftS.cells[key];
    else draftS.cells[key] = d;
    writeDraft();
  }
  async function clearDraft() { draftS = emptyDraft(); await writeDraft(true); }

  async function saveChanges() {
    if (saveBusy || !pendingCount()) return;
    if (document.activeElement && document.activeElement.dataset.cell) document.activeElement.blur();
    const bad = invalidKeys();
    if (bad.length) {
      await alertBox('Nothing saved yet', `Correct the highlighted cell${bad.length > 1 ? 's' : ''} first (${bad.length}). First: ${qLabel(qById(bad[0].split('|')[1]))} on ${C.showDate(bad[0].slice(0, 10))}.`);
      return goToCell(bad[0], 'in');
    }
    const build = () => Object.keys(draftS.cells).map(key => {
      const [date, qualityId] = key.split('|'), v = cellValue(key, savedState(key));
      return { date, qualityId, inQty: v.in, outQty: v.out, remarks: v.remarks, was: draftS.cells[key].was };
    });
    const emptied = build().filter(c => !c.inQty && !c.outQty && savedList(c.date + '|' + c.qualityId).length);
    if (emptied.length && !await dialog({ title: 'Some saved entries were emptied', ok: 'Save', danger: true, body: `<p>${emptied.length} saved entr${emptied.length > 1 ? 'ies' : 'y'} now ${emptied.length > 1 ? 'have' : 'has'} no IN or OUT. The original will move to Deleted Records:</p><ul>${emptied.map(c => `<li>${esc(qLabel(qById(c.qualityId)))} · ${C.showDate(c.date)}</li>`).join('')}</ul>` })) return;
    saveBusy = true; paintStatus();
    clearTimeout(draftTimer);
    try {
      const count = pendingCount();
      let at;
      try { at = await DB.saveBatch(build(), newDates(), false); }
      catch (e) {
        if (!e.conflicts) throw e;
        await reload();
        const list = e.conflicts.map(c => { const s = savedState(c.date + '|' + c.qualityId); return `<li>${esc(qLabel(qById(c.qualityId)))} ${C.showDate(c.date)}: saved now IN ${F(s.in)} / OUT ${F(s.out)}; yours IN ${F(c.inQty)} / OUT ${F(c.outQty)}</li>`; }).join('');
        if (!await dialog({ title: 'Saved data changed', ok: 'Save my values', danger: true, body: `<p>These cells were changed (another window, delete or restore) after you started typing:</p><ul>${list}</ul>` })) return;
        at = await DB.saveBatch(build(), newDates(), true);
      }
      draftS = emptyDraft(); draftS.at = at;
      try { localStorage.setItem(DRAFT_KEY, JSON.stringify(draftS)); } catch (_) {}
      await changed();
      render();
      toast(`Saved successfully. ${count} change${count > 1 ? 's' : ''} stored.`);
    } catch (e) {
      writeDraft();
      if (e.userError) alertBox('Nothing was saved', e.message + ' Your pending changes are kept.'); else showError(e);
    } finally { saveBusy = false; paintStatus(); }
  }
  async function discardChanges() {
    const n = pendingCount(); if (!n) return;
    if (!await dialog({ title: 'Discard unsaved changes?', ok: 'Discard', danger: true, body: `<p>${n} unsaved change${n > 1 ? 's' : ''} will be thrown away. Saved records are not affected.</p>` })) return;
    await clearDraft(); render(); toast('Unsaved changes discarded.');
  }

  /* ---------- single saved entries (quality history, day list) ---------- */
  function entryRow(e, withQuality = true, withDate = false) {
    return `<li><div class="einfo">${withDate ? `<b>${C.showDate(e.date)}</b> ` : ''}${withQuality ? `<a href="#quality/${e.qualityId}" class="qname">${qHtml(qById(e.qualityId))}</a>` : ''}<span class="io">IN <b>${F(e.inQty)}</b></span><span class="io">OUT <b>${F(e.outQty)}</b></span>${e.remarks ? `<div class="remarks">${esc(e.remarks)}</div>` : ''}</div>
      <div class="eact"><button class="btn small light" data-edit="${e.id}">${icon('edit')} Edit in table</button><button class="btn small danger-light" data-del="${e.id}">${icon('trash')} Delete</button></div></li>`;
  }

  /* ---------- Delete from the table ---------- */
  /* One window for a date row: tick exactly the values to delete. Nothing is ticked unless asked for. */
  async function deleteRow(date, presetQid) {
    const keys = [...new Set(S.entries.filter(e => e.date === date).map(e => e.date + '|' + e.qualityId).concat(Object.keys(draftS.cells).filter(k => k.startsWith(date + '|'))))];
    const items = S.qualities.map(q => {
      const key = date + '|' + q.id;
      if (!keys.includes(key)) return null;
      const base = savedState(key), now = cellValue(key, base), d = draftS.cells[key] || {};
      const values = ['in', 'out'].filter(f => base[f] || d[f] !== undefined).map(f => ({ f, text: d[f] !== undefined && C.calc(d[f]).error ? d[f] : F(d[f] !== undefined ? now[f] : base[f]), unsaved: d[f] !== undefined }));
      return values.length ? { q, key, values } : null;
    }).filter(Boolean);

    if (!items.length) {
      if (!await dialog({ title: 'Delete row ' + C.showDate(date) + '?', ok: 'Delete row', danger: true, body: '<p>This row has no values.</p>' })) return;
      try {
        for (const k of keys) delete draftS.cells[k];
        draftS.dates = draftS.dates.filter(d => d !== date);
        await writeDraft(true); await DB.removeDate(date); await changed(); selected = null; render(); toast('Row deleted.');
      } catch (e) { showError(e); }
      return;
    }
    const preset = presetQid && items.some(i => i.q.id === presetQid);
    const rows = items.map(i => `<div class="pick"><b>${qHtml(i.q)}</b>${i.values.map(v => `<label><input type="checkbox" data-pick="${i.key}|${v.f}"${preset && i.q.id === presetQid ? ' checked' : ''}><span>${v.f.toUpperCase()} <b>${esc(v.text)}</b>${v.unsaved ? '<small>unsaved</small>' : ''}</span></label>`).join('')}</div>`).join('');
    const chosen = await new Promise(resolve => {
      const done = dialog({
        title: 'Delete – ' + C.showDate(date), ok: 'Delete selected', danger: true,
        body: `<label class="pickall"><input type="checkbox" id="pickAll"><span>Whole row</span></label><div class="picks">${rows}</div>`,
        validate: d => {
          const list = $$('[data-pick]:checked', d).map(x => x.dataset.pick);
          if (!list.length) throw new Error('Select a value to delete.');
          resolve({ list, whole: list.length === $$('[data-pick]', d).length });
        }
      });
      const dlg = $$('dialog').pop(), all = $('#pickAll', dlg), boxes = $$('[data-pick]', dlg), btn = $('button[type=submit]', dlg);
      const sync = () => { const n = boxes.filter(b => b.checked).length; all.checked = n === boxes.length; all.indeterminate = n > 0 && n < boxes.length; btn.disabled = !n; btn.innerHTML = icon('trash') + (n === boxes.length ? ' Delete whole row' : n ? ` Delete selected (${n})` : ' Delete selected'); };
      all.onchange = () => { boxes.forEach(b => { b.checked = all.checked; }); sync(); };
      boxes.forEach(b => { b.onchange = sync; });
      sync();
      done.then(ok => { if (!ok) resolve(null); });
    });
    if (!chosen) return;

    const picks = new Map();
    for (const p of chosen.list) {
      const [d, qid, f] = p.split('|'), key = d + '|' + qid;
      if (!picks.has(key)) picks.set(key, { date: d, qualityId: qid, fields: [] });
      picks.get(key).fields.push(f);
    }
    const hadSaved = [...picks].some(([k, p]) => { const b = savedState(k); return p.fields.some(f => b[f]); });
    const typedBefore = JSON.parse(JSON.stringify(draftS));
    try {
      const token = hadSaved || chosen.whole ? await DB.deleteValues([...picks.values()], chosen.whole ? date : null) : null;
      await reload();
      for (const [k, p] of picks) {
        const d = draftS.cells[k]; if (!d) continue;
        for (const f of p.fields) delete d[f];
        if (chosen.whole || (d.in === undefined && d.out === undefined && d.remarks === undefined)) delete draftS.cells[k]; else d.was = savedState(k).sig;
      }
      if (chosen.whole) draftS.dates = draftS.dates.filter(d => d !== date);
      await writeDraft(true); await changed(); selected = null; render();
      const message = chosen.whole ? 'Row deleted.' : 'Deleted.';
      if (token && token.originals.length) toast(message, 'Undo', async () => {
        try {
          await DB.undoDelete(token); await reload();
          for (const k of picks.keys()) if (typedBefore.cells[k] && !draftS.cells[k]) draftS.cells[k] = Object.assign(typedBefore.cells[k], { was: savedState(k).sig });
          await writeDraft(true); await changed(); render(); toast('Restored.');
        } catch (e) { showError(e); }
      });
      else toast(message);
    } catch (e) { if (e.userError) alertBox('Not deleted', e.message); else showError(e); }
  }

  /* ---------- Master Stock Table ---------- */
  let selected = null;               // {date, qid, field}
  const TOTAL = 'all';
  const periodRange = () => {
    if (ui.mm === '00') return [ui.yy + '-01-01', ui.yy + '-12-31'];
    return [`${ui.yy}-${ui.mm}-01`, `${ui.yy}-${ui.mm}-${String(C.lastDay(+ui.yy, +ui.mm)).padStart(2, '0')}`];
  };
  const periodName = () => ui.mm === '00' ? 'Year ' + ui.yy : monthName(`${ui.yy}-${ui.mm}`);
  const shownDates = () => { const [a, b] = periodRange(); return tableDates().filter(d => d >= a && d <= b); };

  /* every figure on screen, from saved data + pending typing */
  function model() {
    const entries = effectiveEntries(), E = C.ledger(S.qualities, entries), [from, to] = periodRange(), dates = shownDates();
    const rows = new Map(dates.map(d => [d, new Map()]));
    const colTotals = new Map(), dayTotals = new Map(dates.map(d => [d, { in: 0, out: 0, bal: 0 }]));
    for (const q of S.qualities) {
      const l = E.get(q.id); let i = 0, bal = l.start, seen = l.start !== 0;
      for (const date of dates) {
        let r = null;
        while (i < l.rows.length && l.rows[i].date <= date) { if (l.rows[i].date === date) r = l.rows[i]; bal = l.rows[i].closing; seen = true; i++; }
        rows.get(date).set(q.id, { in: r ? r.in : 0, out: r ? r.out : 0, bal: seen ? bal : null, moved: !!r });
        const t = dayTotals.get(date); t.in += r ? r.in : 0; t.out += r ? r.out : 0; t.bal += bal;
      }
      colTotals.set(q.id, C.period(E, q.id, from, to));
    }
    const cards = C.totals([...colTotals.values()]);
    return { E, entries, dates, rows, colTotals, dayTotals, cards };
  }

  function inputHtml(date, qid, f, label) {
    const key = date + '|' + qid, d = draftS.cells[key], typed = d && d[f] !== undefined;
    const base = savedState(key), value = typed ? d[f] : fieldText(base, f);
    const cls = 'cell' + (typed ? ' dirty' : '') + (typed && C.calc(d[f]).error ? ' invalid' : '');
    return `<input class="${cls}" data-cell="${key}|${f}" value="${esc(value)}" inputmode="text" enterkeyhint="next" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="–" size="${Math.max(4, value.length)}" aria-label="${esc(label)} ${f.toUpperCase()} ${C.showDate(date)}">`;
  }
  const balHtml = v => v === null ? '<span class="dash">–</span>' : bal(v);

  function tableHtml(m) {
    const full = ui.details, tot = ui.totals;
    const qth = q => `<th${full ? ' colspan="3"' : ''} class="qhead" data-qcol="${q.id}"><a href="#quality/${q.id}" title="Open ${esc(qLabel(q))} history">${qHtml(q)}</a></th>`;
    const addBtn = '<button type="button" class="adddate" data-adddate>+ ADD DATE</button>';
    const head = `<tr><th class="datecol"${full ? ' rowspan="2"' : ''}><span class="dh">Date</span>${addBtn}</th>${S.qualities.map(qth).join('')}${tot ? `<th${full ? ' colspan="3"' : ''} class="qhead totcol">TOTAL ALL</th>` : ''}</tr>
      ${full ? `<tr>${S.qualities.map(() => '<th class="sub qs">IN</th><th class="sub">OUT</th><th class="sub">BALANCE</th>').join('')}${tot ? '<th class="sub qs">IN</th><th class="sub">OUT</th><th class="sub">BALANCE</th>' : ''}</tr>` : ''}`;
    const body = m.dates.map(date => {
      const cells = S.qualities.map(q => {
        const c = m.rows.get(date).get(q.id), k = date + '|' + q.id;
        const balance = `<td class="balcell${c.moved ? '' : ' carried'}" data-bal="${k}"${full ? '' : ' tabindex="0"'}>${balHtml(c.bal)}</td>`;
        return full ? `<td class="qs in">${inputHtml(date, q.id, 'in', qLabel(q))}</td><td class="in">${inputHtml(date, q.id, 'out', qLabel(q))}</td>${balance}` : balance;
      }).join('');
      const t = m.dayTotals.get(date);
      const totals = !tot ? '' : (full ? `<td class="qs totcol" data-day-in="${date}">${num(t.in)}</td><td class="totcol" data-day-out="${date}">${num(t.out)}</td>` : '') + `<td class="balcell totcol" data-day-bal="${date}">${bal(t.bal)}</td>`;
      const isNew = !savedDates().has(date);
      return `<tr data-row="${date}"><th class="datecol${isNew ? ' isnew' : ''}" scope="row"><div class="datewrap"><button type="button" class="bin" data-delrow="${date}" title="Delete" aria-label="Delete values on ${C.showDate(date)}">${icon('trash')}</button><button type="button" class="datebtn" data-movedate="${date}" title="Change date" aria-label="Change date ${C.showDate(date)}"><span>${C.showDate(date)}</span>${icon('edit')}</button></div></th>${cells}${totals}</tr>`;
    }).join('');
    const sumCells = x => (full ? `<td class="qs" data-sum="in|${x}"></td><td data-sum="out|${x}"></td>` : '') + `<td class="balcell" data-sum="bal|${x}"></td>`;
    const span = (S.qualities.length + (tot ? 1 : 0)) * (full ? 3 : 1);
    const foot = `<tr class="addrow"><th class="datecol">${addBtn}</th><td colspan="${span}"><span>${m.dates.length ? '' : 'No dates yet'}</span></td></tr>
      ${tot ? `<tr class="totrow"><th class="datecol">TOTAL</th>${S.qualities.map(q => sumCells(q.id)).join('')}${sumCells(TOTAL)}</tr>` : ''}`;
    return `<table><thead>${head}</thead><tbody>${body}</tbody><tfoot>${foot}</tfoot></table>`;
  }

  function cardEntryHtml(m) {
    const dates = m.dates;
    if (!dates.includes(ui.cardDate)) ui.cardDate = dates[dates.length - 1] || '';
    const bar = `<div class="datebar"><label>Date<select id="cardDate"${dates.length ? '' : ' disabled'}>${dates.length ? dates.slice().reverse().map(d => `<option value="${d}"${d === ui.cardDate ? ' selected' : ''}>${C.showDate(d)}</option>`).join('') : '<option>No dates yet</option>'}</select></label>${ui.cardDate ? `<button type="button" class="bin big" data-delrow="${ui.cardDate}" title="Delete" aria-label="Delete values on this date">${icon('trash')}</button>` : '<span></span>'}${ui.cardDate ? `<button type="button" class="btn light changedate" data-movedate="${ui.cardDate}">${icon('edit')} Change date</button>` : ''}<button type="button" class="btn adddate-big" data-adddate>+ ADD DATE</button></div>`;
    if (!ui.cardDate) return bar + '<div class="empty">No dates yet</div>';
    return `${bar}<div class="two"><label>Quality<select id="cardQ">${qOptions(ui.cardQ, 'All qualities')}</select></label><label>Search<input type="search" id="cardSearch" placeholder="Quality name" value="${esc(ui.stockSearch)}"></label></div>
      <div class="grid cards" id="cards">${cardsHtml(m)}</div>`;
  }
  function cardsHtml(m) {
    const date = ui.cardDate, term = ui.stockSearch.trim().toLowerCase();
    const list = S.qualities.filter(q => (!ui.cardQ || q.id === ui.cardQ) && qLabel(q).toLowerCase().includes(term));
    return list.map(q => {
      const c = m.rows.get(date).get(q.id), k = date + '|' + q.id;
      const fields = ui.details ? `<label>IN${inputHtml(date, q.id, 'in', qLabel(q))}</label><label>OUT${inputHtml(date, q.id, 'out', qLabel(q))}</label>` : '';
      return `<div class="card ecard${ui.details ? '' : ' simple'}"><div class="ehead"><h3>${qHtml(q)}</h3><a href="#quality/${q.id}">History</a></div><div class="efields">${fields}<div class="ebal"><span>BALANCE</span><b data-bal="${k}">${bal(c.bal === null ? 0 : c.bal)}</b></div></div></div>`;
    }).join('') || '<div class="empty">No quality matches.</div>';
  }

  const phoneCards = () => mq.matches && ui.phoneView === 'cards';
  const viewSwitch = () => `<div class="viewswitch" role="group" aria-label="View">${['cards', 'table'].map(v => `<button type="button" data-view="${v}" aria-pressed="${ui.phoneView === v}">${v === 'table' ? 'Table view' : 'Card view'}</button>`).join('')}</div>`;

  function pageStock() {
    const m = model();
    const thisYear = +C.localISO().slice(0, 4);
    const ys = tableDates().map(d => +d.slice(0, 4)).concat(thisYear, +ui.yy);
    const years = []; for (let y = Math.max(...ys); y >= Math.min(...ys, thisYear - 5); y--) years.push(y);
    const months = `<option value="00"${ui.mm === '00' ? ' selected' : ''}>Whole year</option>` + Array.from({ length: 12 }, (_, i) => { const v = String(i + 1).padStart(2, '0'); return `<option value="${v}"${v === ui.mm ? ' selected' : ''}>${new Date(2000, i, 1).toLocaleDateString('en-GB', { month: 'long' })}</option>`; }).join('');
    const tool = (attrs, ic, label, tag = 'button') => `<${tag} class="tool" ${attrs}>${icon(ic)}<span>${label}</span></${tag}>`;
    const card = (id, ic, title, note) => `<div class="card sumcard"><span class="qicon">${icon(ic)}</span><div><div class="label">${title}</div><div class="value" id="${id}"></div></div></div>`;
    return `<div class="controls"><div class="monthsel"><select id="selMonth" aria-label="Month">${months}</select><select id="selYear" aria-label="Year">${years.map(y => `<option${y === +ui.yy ? ' selected' : ''}>${y}</option>`).join('')}</select></div>
    <div class="savebar" id="savebar"><span id="saveStatus" role="status"></span><button type="button" class="btn light" id="discardBtn">Discard Changes</button><button type="button" class="btn savebtn" id="saveBtn">SAVE CHANGES</button></div></div>
    <div class="tools" role="toolbar">
      ${tool('type="button" id="toolCalc"', 'calc', 'Calculator')}
      ${tool(`type="button" id="detailsBtn" aria-pressed="${ui.details}"`, 'stock', (ui.details ? 'HIDE' : 'SHOW') + ' IN / OUT DETAILS')}
      ${tool('href="#reports"', 'reports', 'Reports', 'a')}${tool('href="#home"', 'home', 'Summary', 'a')}
      ${tool('href="#trash"', 'trash', `Deleted Records (${S.trash.length})`, 'a')}${tool('href="#notes"', 'notes', 'My Notes', 'a')}
    </div>
    <div id="negWarn" class="notice bad" hidden></div>
    ${mq.matches ? viewSwitch() : ''}
    ${phoneCards() ? cardEntryHtml(m) : `<div class="register ${ui.details ? 'full' : 'compact'}" id="register">${tableHtml(m)}</div>`}
    <div class="cellbar" id="cellbar" hidden><span id="cellName"></span><button type="button" class="btn small light" id="remarkBtn">Remarks</button><button type="button" class="btn small danger-light" id="delBtn">${icon('trash')} Delete</button></div>
    <h2 class="cardtitle">${periodName()}</h2>
    <div class="grid sumcards">${card('cTotal', 'stock', 'Total Stock', 'Opening stock + Total IN')}${card('cIn', 'add', 'Total IN', 'Received in this period')}${card('cOut', 'reports', 'Total OUT', 'Issued in this period')}${card('cBal', 'home', 'Available Balance', 'Total Stock − Total OUT')}</div>
    <div class="rowbtns"><button type="button" class="btn light" id="totalsBtn" aria-pressed="${ui.totals}">${ui.totals ? 'Hide' : 'Show'} totals in table</button><span class="spacer"></span><button type="button" class="btn light" data-regx="xlsx">Export Excel</button><button type="button" class="btn light" data-regx="pdf">Export PDF</button></div>`;
  }

  function paintStatus() {
    const bar = $('#savebar');
    const n = S ? pendingCount() : 0;
    document.body.classList.toggle('has-pending', n > 0);
    const chip = $('#pendingChip');
    chip.hidden = !n || !!bar; chip.textContent = `${n} unsaved – review`;
    if (!bar) return;
    bar.classList.toggle('pending', n > 0);
    const bad = invalidKeys().length;
    $('#saveStatus').textContent = saveBusy ? 'Saving…' : n ? `${n} unsaved${bad ? ` · ${bad} to correct` : ''}` : 'Saved';
    $('#saveBtn').disabled = !n || saveBusy; $('#discardBtn').disabled = !n || saveBusy;
  }
  /* update every calculated figure without redrawing the table, so the cursor never moves */
  function paintFigures() {
    const m = model();
    $$('[data-bal]').forEach(el => {
      const [d, q] = el.dataset.bal.split('|'), c = m.rows.get(d) && m.rows.get(d).get(q);
      if (!c) return;
      el.innerHTML = phoneCards() ? bal(c.bal === null ? 0 : c.bal) : balHtml(c.bal);
      el.classList.toggle('carried', !c.moved);
      el.classList.toggle('changed', !!draftS.cells[el.dataset.bal]);
    });
    for (const [d, t] of m.dayTotals) for (const k of ['in', 'out', 'bal']) { const el = $(`[data-day-${k}="${d}"]`); if (el) el.innerHTML = k === 'bal' ? bal(t.bal) : num(t[k]); }
    $$('[data-sum]').forEach(el => {
      const [k, q] = el.dataset.sum.split('|'), x = q === TOTAL ? m.cards : m.colTotals.get(q);
      el.innerHTML = k === 'bal' ? bal(x.closing) : F(x[k]);
    });
    const c = m.cards;
    if ($('#cTotal')) { $('#cTotal').innerHTML = bal(c.opening + c.in); $('#cIn').textContent = F(c.in); $('#cOut').textContent = F(c.out); $('#cBal').innerHTML = bal(c.closing); }
    const warn = $('#negWarn');
    if (warn) {
      const n = S.settings.allowNegative ? null : C.findNegative(S.qualities, S.entries, S.qualities, m.entries);
      warn.hidden = !n;
      if (n) warn.textContent = `Check: ${qLabel(n.quality)} would be ${F(n.balance)} on ${C.showDate(n.date)}. SAVE CHANGES will not work until this is corrected.`;
    }
    paintStatus();
  }
  function paintSelection() {
    if (!$('#cellbar')) return;
    $$('.sel').forEach(el => el.classList.remove('sel'));
    const ok = !!selected;
    $('#cellbar').hidden = !ok;
    if (!ok) return;
    const key = selected.date + '|' + selected.qid, v = cellValue(key, savedState(key));
    $('#cellName').innerHTML = `<b>${esc(qLabel(qById(selected.qid)))}</b> · ${C.showDate(selected.date)}${v.remarks ? ` · <i>${esc(v.remarks.slice(0, 60))}</i>` : ''}`;
    const el = $(`[data-cell="${key}|${selected.field}"]`);
    if (el) el.closest('td,label').classList.add('sel');
  }
  function select(key, field) { const [date, qid] = key.split('|'); selected = { date, qid, field }; paintSelection(); }

  function goToCell(key, field = 'in') {
    const [date, qid] = key.split('|');
    ui.yy = date.slice(0, 4); if (ui.mm !== '00') ui.mm = date.slice(5, 7);
    ui.details = true; ui.cardDate = date; ui.cardQ = ''; ui.stockSearch = '';
    selected = { date, qid, field };
    const show = () => {
      render();
      const el = $(`[data-cell="${key}|${field}"]`);
      if (!el) return;
      el.focus({ preventScroll: true });
      el.scrollIntoView({ block: 'center', inline: 'center' });
    };
    if (parseHash().name === 'stock') show(); else { pendingFocus = show; location.hash = '#stock'; }
  }
  let pendingFocus = null;

  function addDate() {
    const today = C.localISO();
    dialog({
      title: 'Add Date', ok: 'Add row', body: `<label>Choose a date<input type="date" id="newDate" min="2000-01-01" max="${today}" value="${today}"></label>`,
      validate: d => {
        const v = $('#newDate', d).value;
        if (!C.validDate(v)) throw new Error('Choose a valid date.');
        if (v > today) throw new Error('The date cannot be in the future.');
        return v;
      }
    }).then(date => {
      if (!date) return;
      const existed = tableDates().includes(date);
      if (!existed) { draftS.dates.push(date); writeDraft(); }
      ui.yy = date.slice(0, 4); if (ui.mm !== '00') ui.mm = date.slice(5, 7);
      ui.cardDate = date; ui.details = true;
      render();
      const row = $(`[data-row="${date}"]`);
      if (row) row.scrollIntoView({ block: 'nearest' });
      const first = $(`[data-cell^="${date}|"]`);
      if (first && !mq.matches) first.focus({ preventScroll: true });
      if (existed) toast(`${C.showDate(date)} is already in the table.`);
    });
  }
  /* ---------- Change the date of a row ---------- */
  const draftKeysOn = date => Object.keys(draftS.cells).filter(k => k.startsWith(date + '|'));
  const hasValues = date => S.entries.some(e => e.date === date) || draftKeysOn(date).length > 0;
  /* move unsaved typing (and an unsaved new row) from one date to another */
  function moveDraft(from, to, keys) {
    for (const k of keys) {
      if (!draftS.cells[k]) continue;
      draftS.cells[to + '|' + k.split('|')[1]] = draftS.cells[k];
      delete draftS.cells[k];
    }
    draftS.dates = draftS.dates.filter(d => d !== from);
    if (!savedDates().has(to) && !draftS.dates.includes(to)) draftS.dates.push(to);
  }
  function showDateRow(date) {
    ui.yy = date.slice(0, 4); if (ui.mm !== '00') ui.mm = date.slice(5, 7);
    ui.cardDate = date; selected = null; render();
    const row = $(`[data-row="${date}"]`);
    if (row) row.scrollIntoView({ block: 'nearest' });
  }
  async function changeDate(from) {
    const today = C.localISO();
    const to = await dialog({
      title: 'Change date', ok: 'Change date',
      body: `<p>Current date: <b>${C.showDate(from)}</b></p><label>New date<input type="date" id="moveTo" min="2000-01-01" max="${today}" value="${from}"></label>`,
      validate: d => {
        const v = $('#moveTo', d).value;
        if (!C.validDate(v)) throw new Error('Choose a valid date.');
        if (v > today) throw new Error('The date cannot be in the future.');
        if (v === from) throw new Error('Choose a different date.');
        return v;
      }
    });
    if (!to) return;
    try {
      await reload();
      const merge = hasValues(from) && hasValues(to);
      if (merge) {
        /* combining is only done on saved figures, so nothing unsaved can be mixed up or lost */
        if (draftKeysOn(from).length || draftKeysOn(to).length) return alertBox('Save first', `${C.showDate(to)} already has entries. Press SAVE CHANGES (or discard) first, then change the date.`);
        const both = S.qualities.filter(q => savedList(from + '|' + q.id).length && savedList(to + '|' + q.id).length);
        const lines = both.map(q => { const a = savedState(from + '|' + q.id), b = savedState(to + '|' + q.id); return `<li><b>${qHtml(q)}</b>: IN ${F(a.in)} + ${F(b.in)} = ${F(a.in + b.in)}, OUT ${F(a.out)} + ${F(b.out)} = ${F(a.out + b.out)}</li>`; }).join('');
        if (!await dialog({ title: C.showDate(to) + ' already has entries', ok: both.length ? 'Add together' : 'Move into that row', danger: true, body: both.length ? `<p>Nothing will be overwritten. These qualities will be added together:</p><ul>${lines}</ul>` : '<p>The two dates use different qualities. Nothing will be overwritten.</p>' })) return;
      }
      const keys = draftKeysOn(from);
      const stored = savedDates().has(from);
      const token = stored ? await DB.moveDate(from, to, merge) : null;
      await reload();
      moveDraft(from, to, keys);
      await writeDraft(true); await changed(); showDateRow(to);
      toast(`Date changed to ${C.showDate(to)}.${pendingCount() ? ' Press SAVE CHANGES to save the unsaved part.' : ''}`, 'Undo', async () => {
        try {
          await reload();
          const movedKeys = keys.map(k => to + '|' + k.split('|')[1]);
          const stillTyped = movedKeys.filter(k => draftS.cells[k]);
          if (!token && stillTyped.length !== movedKeys.length) return alertBox('Cannot undo', 'These values have been saved or changed. Use Change date again.');
          if (!merge && (draftKeysOn(from).length || S.entries.some(e => e.date === from))) return alertBox('Cannot undo', `${C.showDate(from)} has new entries. Use Change date again.`);
          if (token) await DB.undoMove(token);
          await reload();
          moveDraft(to, from, stillTyped);
          if (token && !token.toHadRow) draftS.dates = draftS.dates.filter(d => d !== to);
          await writeDraft(true); await changed(); showDateRow(from); toast('Date change undone.');
        } catch (e) { showError(e); }
      });
    } catch (e) { if (e.userError) alertBox('Date not changed', e.message); else showError(e); }
  }

  async function editRemarks() {
    if (!selected) return;
    const key = selected.date + '|' + selected.qid, v = cellValue(key, savedState(key));
    const ok = await dialog({ title: 'Remarks', ok: 'Keep', body: `<p>${esc(qLabel(qById(selected.qid)))} · ${C.showDate(selected.date)}</p><label>Remarks (optional)<textarea id="rem" rows="4">${esc(v.remarks)}</textarea></label>`, validate: d => { setField(key, 'remarks', $('#rem', d).value); } });
    if (ok) { paintFigures(); paintSelection(); }
  }

  function toggleDetails() {
    const box = $('#register');
    let keep = null;
    if (box && box.scrollLeft > 5) {
      const edge = box.scrollLeft + $('.datecol', box).offsetWidth;
      const th = $$('[data-qcol]', box).find(t => t.offsetLeft + t.offsetWidth > edge + 5);
      keep = th && th.dataset.qcol;
    }
    ui.details = !ui.details; render();
    if (keep && $('#register')) scrollToQuality(keep);
    $('#detailsBtn').focus({ preventScroll: true });
  }
  const scrollToQuality = qid => { const box = $('#register'), th = $(`[data-qcol="${qid}"]`); if (box && th) box.scrollLeft = th.offsetLeft - $('thead .datecol', box).offsetWidth; };

  function toolCalculator() {
    const target = selected && $(`[data-cell="${selected.date}|${selected.qid}|${selected.field}"]`);
    if (target) openCalculator(target, `${qLabel(qById(selected.qid))} ${selected.field.toUpperCase()}, ${C.showDate(selected.date)}`);
    else openCalculator(null, 'no cell selected');
  }

  function bindStock() {
    const view = $('#view');
    $('#selMonth').onchange = e => { ui.mm = e.target.value; selected = null; render(); };
    $('#selYear').onchange = e => { ui.yy = e.target.value; selected = null; render(); };
    $('#detailsBtn').onclick = toggleDetails;
    $('#totalsBtn').onclick = () => { ui.totals = !ui.totals; render(); };
    $('#toolCalc').addEventListener('pointerdown', e => e.preventDefault());   // keep the cell selected
    $('#toolCalc').onclick = toolCalculator;
    $('#saveBtn').onclick = saveChanges;
    $('#discardBtn').onclick = discardChanges;
    $('#remarkBtn').onclick = editRemarks;
    $('#delBtn').onclick = () => selected && deleteRow(selected.date, selected.qid);
    $$('[data-view]').forEach(b => b.onclick = () => { ui.phoneView = b.dataset.view; remember('mtstock-view', ui.phoneView); render(); });
    $$('[data-regx]').forEach(b => b.onclick = () => exportRegister(b.dataset.regx));

    view.addEventListener('click', e => {
      if (e.target.closest('[data-adddate]')) return addDate();
      const dr = e.target.closest('[data-delrow]'); if (dr) return deleteRow(dr.dataset.delrow);
      const mv = e.target.closest('[data-movedate]'); if (mv) return changeDate(mv.dataset.movedate);
      const cb = e.target.closest('td[data-bal]');
      if (cb) { if (!ui.details) goToCell(cb.dataset.bal, 'in'); else select(cb.dataset.bal, 'in'); }
    });
    view.addEventListener('keydown', e => {
      const cb = e.target.closest('td[data-bal]');
      if (cb && e.key === 'Enter' && !ui.details) goToCell(cb.dataset.bal, 'in');
    });
    view.addEventListener('focusin', e => {
      const t = e.target; if (!t.dataset.cell) return;
      const [d, q, f] = t.dataset.cell.split('|'); select(d + '|' + q, f);
      if (!mq.matches) t.select();
      /* keep the cell clear of the fixed Date column and headings */
      const box = t.closest('#register'); if (!box) return;
      const b = box.getBoundingClientRect(), r = t.getBoundingClientRect(), left = b.left + $('thead .datecol', box).offsetWidth, top = b.top + $('thead', box).offsetHeight, bottom = b.bottom - $('tfoot', box).offsetHeight - 4;
      if (r.left < left) box.scrollLeft -= left - r.left + 4; else if (r.right > b.right - 4) box.scrollLeft += r.right - b.right + 20;
      if (r.top < top) box.scrollTop -= top - r.top + 4; else if (r.bottom > bottom) box.scrollTop += r.bottom - bottom + 4;
    });
    view.addEventListener('input', e => {
      const t = e.target;
      if (t.id === 'cardSearch') { ui.stockSearch = t.value; $('#cards').innerHTML = cardsHtml(model()); return paintSelection(); }
      if (!t.dataset.cell) return;
      const [d, q, f] = t.dataset.cell.split('|'), key = d + '|' + q;
      setField(key, f, t.value);
      const typed = draftS.cells[key] && draftS.cells[key][f] !== undefined, r = C.calc(t.value);
      t.classList.toggle('dirty', !!typed); t.classList.toggle('invalid', !!r.error);
      t.size = Math.max(4, t.value.length);
      showHint(t, r);
      paintFigures();
    });
    /* leaving a cell turns a sum such as 25*4 into its answer */
    view.addEventListener('focusout', e => {
      const t = e.target; if (!t.dataset.cell) return;
      const r = C.calc(t.value);
      if (!r.error && r.isExpr) {
        const [d, q, f] = t.dataset.cell.split('|');
        t.value = r.value ? C.plain(r.value) : '0';
        setField(d + '|' + q, f, t.value);
        if (r.rounded) toast('Answer rounded to 3 decimals: ' + F(r.value));
        paintFigures();
      }
      showHint(null);
    });
    view.addEventListener('keydown', e => {
      const t = e.target; if (!t.dataset.cell) return;
      const [d, q, f] = t.dataset.cell.split('|');
      const move = key => { const el = $(`[data-cell="${key}"]`); if (el) el.focus(); else t.blur(); return !!el; };
      const dates = shownDates(), row = dates.indexOf(d);
      if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        if (phoneCards()) { const all = $$('[data-cell]'), n = all[all.indexOf(t) + (e.shiftKey ? -1 : 1)]; if (n) n.focus(); else t.blur(); }
        else move(`${dates[row + (e.shiftKey ? -1 : 1)]}|${q}|${f}`);
      } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !phoneCards()) { e.preventDefault(); const nd = dates[row + (e.key === 'ArrowDown' ? 1 : -1)]; if (nd) move(`${nd}|${q}|${f}`); }
      else if ((e.key === 'ArrowLeft' && t.selectionStart === 0 && t.selectionEnd === 0) || (e.key === 'ArrowRight' && t.selectionStart === t.value.length)) {
        const all = $$('[data-cell]', t.closest('tr') || view), n = all[all.indexOf(t) + (e.key === 'ArrowRight' ? 1 : -1)];
        if (n) { e.preventDefault(); n.focus(); }
      } else if (e.key === 'Escape') {
        e.preventDefault(); const base = savedState(d + '|' + q); t.value = fieldText(base, f); t.dispatchEvent(new Event('input', { bubbles: true }));
      }
    });
    if ($('#cardDate')) {
      $('#cardDate').onchange = e => { ui.cardDate = e.target.value; selected = null; render(); };
      if ($('#cardQ')) $('#cardQ').onchange = e => { ui.cardQ = e.target.value; $('#cards').innerHTML = cardsHtml(model()); paintFigures(); };
    }
    const box = $('#register');
    if (box) box.scrollTop = box.scrollHeight;
    paintFigures(); paintSelection();
  }
  function showHint(input, r) {
    const h = $('#hint');
    if (!input || (!r.error && !r.isExpr)) { h.hidden = true; return; }
    h.textContent = r.error ? r.error : '= ' + F(r.value) + (r.rounded ? ' (rounded)' : '');
    h.className = r.error ? 'bad' : '';
    h.hidden = false;
    const b = input.getBoundingClientRect();
    h.style.left = Math.max(6, Math.min(b.left, innerWidth - h.offsetWidth - 6)) + 'px';
    h.style.top = (b.top > 110 ? b.top - h.offsetHeight - 4 : b.bottom + 4) + 'px';
  }

  function exportRegister(kind) {
    const keepYear = ui.yy, [from, to] = periodRange();
    const dates = [...savedDates()].filter(d => d >= from && d <= to).sort();
    if (!dates.length) return alertBox('Nothing to export', 'There are no saved date rows in ' + periodName() + '.');
    const full = ui.details, per = kind === 'pdf' ? (full ? 6 : 14) : S.qualities.length, sheets = [];
    const data = S.qualities.map(q => { const l = L.get(q.id); return dates.map(date => { let b = l.start, seen = l.start !== 0, hit = null; for (const r of l.rows) { if (r.date > date) break; b = r.closing; seen = true; if (r.date === date) hit = r; } return { in: hit ? hit.in : 0, out: hit ? hit.out : 0, bal: seen ? b : null }; }); });
    for (let s = 0; s < S.qualities.length; s += per) {
      const qs = S.qualities.slice(s, s + per);
      sheets.push({
        name: 'Stock Register', title: 'Master Stock Register', subtitle: `${periodName()}  |  ${full ? 'IN, OUT and balance' : 'Closing balances'}  |  Saved records  |  Created ${stamp(Date.now())}`,
        head: full ? [['Date', ...qs.flatMap(q => [qLabel(q), '', ''])], ['', ...qs.flatMap(() => ['IN', 'OUT', 'BALANCE'])]] : [['Date', ...qs.map(qLabel)]],
        merges: full ? [[0, 0, 1, 0], ...qs.map((_, i) => [0, 1 + i * 3, 0, 3 + i * 3])] : [],
        rows: dates.map((d, j) => [C.showDate(d), ...qs.flatMap((_, i) => { const c = data[s + i][j], b = c.bal === null ? '-' : { n: c.bal }; return full ? [c.in ? { n: c.in } : '-', c.out ? { n: c.out } : '-', b] : [b]; })]),
        widths: [12, ...qs.flatMap(() => full ? [11, 11, 12] : [11])]
      });
    }
    if (pendingCount()) setTimeout(() => toast('Exported saved records only. Unsaved changes are not in the file.', null, null, 7000), 100);
    exportSheets(kind, sheets, `MT-STOCK_register_${full ? 'details' : 'balances'}_${ui.mm === '00' ? keepYear : keepYear + '-' + ui.mm}_${fileStamp()}`);
  }

  /* ---------- Calculator ---------- */
  function openCalculator(input, name) {
    const d = document.createElement('dialog');
    d.className = 'calculator';
    const key = (k, label, aria, cls = '') => `<button type="button" data-k="${k}"${aria ? ` aria-label="${aria}"` : ''} class="${cls}">${label}</button>`;
    d.innerHTML = `<div class="calchead"><h2>Calculator<small>${esc(name)}</small></h2><button type="button" class="calcclose" data-k="close" aria-label="Close">×</button></div>
      <div class="screen" aria-live="polite"><div class="expr"></div><div class="ans"></div></div>
      <div class="keys">${key('clear', 'Clear', '', 'fn')}${key('back', '⌫', 'Backspace', 'fn')}${key('÷', '÷', 'Divide', 'op')}${key('×', '×', 'Multiply', 'op')}
      ${['7', '8', '9'].map(n => key(n, n)).join('')}${key('−', '−', 'Subtract', 'op')}${['4', '5', '6'].map(n => key(n, n)).join('')}${key('+', '+', 'Add', 'op')}
      ${['1', '2', '3'].map(n => key(n, n)).join('')}${key('equals', '=', 'Calculate', 'eq')}${key('0', '0', '', 'zero')}${key('.', '.', 'Decimal point')}</div>
      <button type="button" class="btn big use" data-k="use">Use Result</button>`;
    document.body.appendChild(d);
    const pretty = t => t.replace(/[*xX]/g, '×').replace(/\//g, '÷').replace(/-/g, '−');
    let text = input ? pretty(input.value.trim()) : '', done = '';
    const draw = message => {
      const r = C.calc(text), ans = $('.ans', d);
      $('.expr', d).textContent = done || text || '0';
      ans.className = 'ans' + (message ? ' error' : '');
      ans.textContent = message || (!r.error && (done || r.isExpr) ? '= ' + F(r.value) : '');
    };
    const close = () => { d.close(); d.remove(); };
    function press(k) {
      if (k === 'close') return close();
      if (k === 'use' || k === 'equals') {
        const r = C.calc(text);
        if (r.error) return draw(r.error);
        if (k === 'use') {
          if (!input) return draw('Select an IN or OUT cell in the table first.');
          const value = text ? C.plain(r.value) : '';
          close(); input.value = value; input.dispatchEvent(new Event('input', { bubbles: true })); return;
        }
        done = (text || '0') + (r.rounded ? ' (rounded)' : ''); text = C.plain(r.value); return draw();
      }
      if (k === 'clear') text = '';
      else if (k === 'back') text = text.slice(0, -1);
      else if (/^[+−×÷]$/.test(k)) { if (text) text = text.replace(/[+−×÷]$/, '') + k; }
      else {
        if (done) text = '';                    // a new number after "=" starts afresh
        const last = text.split(/[+−×÷()]/).pop();
        if (k === '.' && last.includes('.')) return;
        if (text.length < 100) text += k === '.' && !last ? '0.' : k;
      }
      done = ''; draw();
    }
    d.onclick = e => { const b = e.target.closest('[data-k]'); if (b) press(b.dataset.k); };
    d.onkeydown = e => {
      const map = { '*': '×', x: '×', '/': '÷', '-': '−', '+': '+', Enter: 'equals', '=': 'equals', Backspace: 'back', Delete: 'clear' };
      const k = /^[0-9.]$/.test(e.key) ? e.key : map[e.key];
      if (k && !(e.key === 'Enter' && e.target.closest('[data-k="use"],[data-k="close"]'))) { e.preventDefault(); press(k); }
    };
    d.addEventListener('cancel', e => { e.preventDefault(); close(); });
    draw(); d.showModal(); $('[data-k="equals"]', d).focus();
  }

  /* ---------- Quality detail ---------- */
  function qualityHistory(qid) {
    const words = ui.qSearch.trim().toLowerCase();
    const rows = L.get(qid).rows.filter(r => (!ui.qFrom || r.date >= ui.qFrom) && (!ui.qTo || r.date <= ui.qTo)).slice().reverse();
    let out = '';
    if (ui.qFrom || ui.qTo) {
      const p = C.period(L, qid, ui.qFrom || '0000-00-00', ui.qTo || '9999-99-99');
      out += `<div class="notice">Selected period: Opening ${F(p.opening)} · IN ${F(p.in)} · OUT ${F(p.out)} · Closing ${F(p.closing)}</div>`;
    }
    let any = false;
    for (const r of rows) {
      const list = S.entries.filter(e => e.qualityId === qid && e.date === r.date && (!words || [C.showDate(e.date), C.plain(e.inQty), C.plain(e.outQty), F(e.inQty), F(e.outQty), e.remarks].join(' ').toLowerCase().includes(words))).sort((a, b) => a.createdAt - b.createdAt);
      if (!list.length) continue;
      any = true;
      if (mq.matches && !ui.details) { out += `<div class="day"><div class="dayhead"><b>${C.showDate(r.date)}</b><span class="b">Balance ${bal(r.closing)}</span></div></div>`; continue; }
      out += `<div class="day"><div class="dayhead"><b>${C.showDate(r.date)}</b><span>Opening ${F(r.opening)}</span><span>IN ${F(r.in)}</span><span>OUT ${F(r.out)}</span><span class="b">Balance ${bal(r.closing)}</span></div><ul class="entries">${list.map(e => entryRow(e, false)).join('')}</ul></div>`;
    }
    return out + (any ? '' : '<div class="empty">No entries found.</div>');
  }
  function pageQuality(params, qid) {
    const q = qById(qid);
    if (!q) return '<div class="empty">Quality not found.</div>';
    const p = C.period(L, qid, '0000-00-00', '9999-99-99');
    const tile = (l, v, c = '') => `<div class="card stat ${c}"><div class="label">${l}</div><div class="value">${v}</div></div>`;
    return `<div class="pagehead"><div><a href="#stock" class="backlink">${icon('back')} Stock</a><h1>${qHtml(q)}</h1></div><div class="rowbtns"><button class="btn" id="enterInTable">Enter in table</button><button class="btn light" id="rename">Rename</button></div></div>
    <div class="grid three">${tile('Total IN', F(p.in))}${tile('Total OUT', F(p.out))}${tile('Available balance', bal(p.closing), 'main')}</div>
    ${p.opening ? `<p class="muted">Includes starting stock of ${F(p.opening)}: ${F(p.opening)} + ${F(p.in)} − ${F(p.out)} = ${F(p.closing)}</p>` : ''}
    <section class="card"><h2>Date-wise history</h2>
    ${mq.matches ? `<div class="rowbtns">${detailsBtn()}</div>${ui.details ? '' : '<p class="muted small-text">Show details to see IN and OUT, or to edit or delete entries.</p>'}` : ''}
    <div class="filters"><label>From<input type="date" id="qFrom" value="${ui.qFrom}"></label><label>To<input type="date" id="qTo" value="${ui.qTo}"></label><label class="grow">Search<input type="search" id="qSearch" placeholder="Remarks, quantity or date" value="${esc(ui.qSearch)}"></label><button class="btn light" id="qClear">Clear</button></div>
    <div id="qHistory">${qualityHistory(qid)}</div></section>`;
  }
  function bindQuality(params, qid) {
    if (!qById(qid)) return;
    const upd = () => { ui.qFrom = $('#qFrom').value; ui.qTo = $('#qTo').value; ui.qSearch = $('#qSearch').value; $('#qHistory').innerHTML = qualityHistory(qid); };
    for (const s of ['#qFrom', '#qTo', '#qSearch']) $(s).oninput = upd;
    $('#qClear').onclick = () => { ui.qFrom = ui.qTo = ui.qSearch = ''; render(); };
    $('#rename').onclick = () => editQuality(qid);
    $('#enterInTable').onclick = () => {
      ui.mm = C.localISO().slice(5, 7); ui.yy = C.localISO().slice(0, 4); ui.details = true;
      pendingFocus = () => { render(); const last = shownDates().pop(); if (mq.matches) { ui.cardQ = qid; ui.cardDate = last || ''; render(); } else if (last) goToCell(last + '|' + qid); else scrollToQuality(qid); };
      location.hash = '#stock';
    };
    if ($('#detailsBtn')) $('#detailsBtn').onclick = () => { ui.details = !ui.details; const y = window.scrollY; render(); window.scrollTo(0, y); };
  }
  async function editQuality(qid) {
    const q = qById(qid);
    const ok = await dialog({
      title: 'Edit quality ' + qLabel(q), ok: 'Save',
      body: `<label>Name<input id="qName" maxlength="30" value="${esc(q.name)}"></label><label>Starting stock (held before your first entry)<input id="qStart" inputmode="decimal" value="${q.startQty ? C.plain(q.startQty) : ''}" placeholder="0"></label><p class="muted small-text">Starting stock is added to the opening balance. It is not counted as IN. Renaming keeps all history.</p>`,
      validate: async d => {
        const start = C.parseQty($('#qStart', d).value);
        if (start === null) throw new Error('Enter a valid starting stock.');
        await DB.saveQuality(qid, $('#qName', d).value, start);
      }
    });
    if (ok) { await changed(); render(); toast('Quality saved.'); }
  }

  /* ---------- Stock Summary & Totals ---------- */
  function reportData() {
    let from, to, title, label;
    if (ui.tab === 'daily') { from = to = ui.date; title = 'Daily Summary'; label = C.showDate(ui.date); }
    else if (ui.tab === 'monthly') { const [y, m] = ui.month.split('-').map(Number); from = ui.month + '-01'; to = ui.month + '-' + String(C.lastDay(y, m)).padStart(2, '0'); title = 'Monthly Summary'; label = monthName(ui.month); }
    else { from = ui.year + '-01-01'; to = ui.year + '-12-31'; title = 'Annual Summary'; label = 'Year ' + ui.year; }
    const qs = S.qualities.filter(q => !ui.repQ || q.id === ui.repQ);
    const rows = qs.map(q => Object.assign({ q }, C.period(L, q.id, from, to)));
    return { title, label, rows, total: C.totals(rows), available: qs.reduce((t, q) => t + C.balanceAt(L, q.id), 0) };
  }
  const closingName = () => ui.tab === 'annual' ? (ui.year >= +C.localISO().slice(0, 4) ? 'Balance to date' : 'Year-end balance') : 'Closing balance';
  function reportBody() {
    const r = reportData(), word = { daily: 'Daily', monthly: 'Monthly', annual: 'Annual' }[ui.tab], cn = closingName();
    const tile = (l, v, c = '') => `<div class="card stat ${c}"><div class="label">${l}</div><div class="value">${v}</div></div>`;
    const tr = (name, x, cls = '') => `<tr class="${cls}"><th scope="row">${name}</th><td data-l="Opening">${F(x.opening)}</td><td data-l="IN">${F(x.in)}</td><td data-l="OUT">${F(x.out)}</td><td data-l="${cn}" class="balcell">${bal(x.closing)}</td></tr>`;
    return `<h2>${r.title} – ${r.label}</h2>
    <div class="grid stats">${tile(word + ' IN total', F(r.total.in))}${tile(word + ' OUT total', F(r.total.out))}${tile(cn, bal(r.total.closing), 'main')}${tile('Overall available stock (now)', bal(r.available))}</div>
    <div class="tablewrap"><table class="rtable"><thead><tr><th>Quality</th><th>Opening</th><th>IN</th><th>OUT</th><th>${cn}</th></tr></thead>
    <tbody>${r.rows.map(x => tr(`<a href="#quality/${x.q.id}">${qHtml(x.q)}</a>`, x, x.in || x.out || x.opening || x.closing ? '' : 'zero')).join('')}${ui.repQ ? '' : tr('Overall total', r.total, 'total')}</tbody></table></div>
    `;
  }
  function pageReports() {
    const thisYear = +C.localISO().slice(0, 4);
    const ys = S.entries.map(e => +e.date.slice(0, 4)).concat(thisYear, ui.year);
    const years = []; for (let y = Math.max(...ys); y >= Math.min(...ys); y--) years.push(y);
    const picker = ui.tab === 'daily' ? `<label>Date<input type="date" id="rDate" value="${ui.date}"></label>`
      : ui.tab === 'monthly' ? `<label>Month<select id="rMon">${Array.from({ length: 12 }, (_, i) => `<option value="${String(i + 1).padStart(2, '0')}"${i + 1 === +ui.month.slice(5) ? ' selected' : ''}>${new Date(2000, i, 1).toLocaleDateString('en-GB', { month: 'long' })}</option>`).join('')}</select></label><label>Year<select id="rMonYear">${[...new Set(years.concat(+ui.month.slice(0, 4)))].sort((a, b) => b - a).map(y => `<option${y === +ui.month.slice(0, 4) ? ' selected' : ''}>${y}</option>`).join('')}</select></label>`
      : `<label>Year<select id="rYear">${years.map(y => `<option${y === ui.year ? ' selected' : ''}>${y}</option>`).join('')}</select></label>`;
    return `<div class="pagehead"><div><h1>Stock Summary &amp; Totals</h1></div></div>
    <div class="tabs" role="tablist">${['daily', 'monthly', 'annual'].map(t => `<button role="tab" aria-selected="${ui.tab === t}" data-tab="${t}">${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div>
    <div class="filters">${picker}<label>Quality<select id="rQ">${qOptions(ui.repQ, 'All qualities')}</select></label><span class="spacer"></span><button class="btn" data-repx="xlsx">Export Excel</button><button class="btn" data-repx="pdf">Export PDF</button></div>
    <div id="report">${reportBody()}</div>`;
  }
  function bindReports() {
    $$('[data-tab]').forEach(b => b.onclick = () => { ui.tab = b.dataset.tab; render(); });
    const upd = () => { $('#report').innerHTML = reportBody(); };
    if ($('#rDate')) $('#rDate').onchange = e => { if (C.validDate(e.target.value)) { ui.date = e.target.value; upd(); } };
    if ($('#rMon')) $('#rMon').onchange = $('#rMonYear').onchange = () => { ui.month = $('#rMonYear').value + '-' + $('#rMon').value; upd(); };
    if ($('#rYear')) $('#rYear').onchange = e => { ui.year = +e.target.value; upd(); };
    $('#rQ').onchange = e => { ui.repQ = e.target.value; upd(); };
    $$('[data-repx]').forEach(b => b.onclick = () => {
      const r = reportData(), cn = closingName(), line = (n, x) => [n, { n: x.opening }, { n: x.in }, { n: x.out }, { n: x.closing }];
      exportSheets(b.dataset.repx, [{
        name: r.title, title: r.title + ' - ' + r.label, subtitle: `${ui.repQ ? 'Quality: ' + qLabel(qById(ui.repQ)) : 'All qualities'}  |  Created ${stamp(Date.now())}${ui.tab === 'annual' ? '  |  Overall available stock now: ' + F(r.available) : ''}`,
        head: [['Quality', 'Opening', 'IN', 'OUT', cn]], rows: r.rows.map(x => line(qLabel(x.q), x)).concat(ui.repQ ? [] : [line('Overall total', r.total)]), boldLast: !ui.repQ, widths: [22, 18, 18, 18, 20]
      }], `MT-STOCK_${ui.tab}_${ui.tab === 'daily' ? ui.date : ui.tab === 'monthly' ? ui.month : ui.year}_${fileStamp()}`);
    });
  }

  /* ---------- Deleted records ---------- */
  function trashList() {
    const t = ui.trashSearch.trim().toLowerCase();
    const list = S.trash.filter(r => { const e = r.entry, q = qById(e.qualityId); return !t || [qLabel(q), C.showDate(e.date), C.plain(e.inQty), C.plain(e.outQty), e.remarks].join(' ').toLowerCase().includes(t); }).sort((a, b) => b.deletedAt - a.deletedAt);
    if (!list.length) return `<div class="empty">${S.trash.length ? 'No deleted records match.' : 'No deleted records.'}</div>`;
    return list.map(r => `<article class="card deleted">${entryFacts(r.entry, qLabel(qById(r.entry.qualityId)))}<p class="muted small-text">Deleted on ${stamp(r.deletedAt)}${r.qualityName && r.qualityName !== qById(r.entry.qualityId).name ? ` · quality was then named “${esc(r.qualityName)}”` : ''}</p><div class="rowbtns"><button class="btn" data-restore="${r.id}">Restore</button><button class="btn danger-light" data-purge="${r.id}">Delete permanently</button></div></article>`).join('');
  }
  function pageTrash() {
    return `<div class="pagehead"><div><a href="#stock" class="backlink">${icon('back')} Stock</a><h1>Deleted Records</h1></div></div>
    <input type="search" id="trashSearch" placeholder="Search deleted records" aria-label="Search deleted records" value="${esc(ui.trashSearch)}"><div class="grid trashgrid" id="trashList">${trashList()}</div>`;
  }
  function bindTrash() {
    $('#trashSearch').oninput = e => { ui.trashSearch = e.target.value; $('#trashList').innerHTML = trashList(); };
    $('#trashList').onclick = async ev => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.restore) restore(b.dataset.restore);
      if (b.dataset.purge) {
        const r = S.trash.find(x => x.id === b.dataset.purge);
        if (r && await dialog({ title: 'Delete permanently?', ok: 'Delete permanently', danger: true, body: `${entryFacts(r.entry, qLabel(qById(r.entry.qualityId)))}<p><b>This cannot be undone.</b></p>` })) {
          try { await DB.purge(r.id); await changed(); render(); toast('Record permanently deleted.'); } catch (e) { showError(e); }
        }
      }
    };
  }

  /* ---------- Notes ---------- */
  let draft = null, base = null, noteTimer = null, noteDirty = false, saveChain = Promise.resolve();
  const noteTitle = n => n.title.trim() || 'Untitled note';
  function noteListHtml(activeId) {
    const t = ui.noteSearch.trim().toLowerCase();
    const list = S.notes.filter(n => !t || (n.title + '\n' + n.body).toLowerCase().includes(t)).sort((a, b) => b.updatedAt - a.updatedAt);
    if (!list.length) return `<div class="empty">${S.notes.length ? 'No notes match.' : 'No notes yet.'}</div>`;
    return list.map(n => `<a href="#notes/${n.id}" class="noteitem${n.id === activeId ? ' active' : ''}"><b>${esc(noteTitle(n))}</b><span>${esc(n.body.slice(0, 90))}</span><small>Created ${stamp(n.createdAt)}<br>Edited ${stamp(n.updatedAt)}</small></a>`).join('');
  }
  function pageNotes(params, id) {
    const n = id ? S.notes.find(x => x.id === id) : null;
    draft = n ? Object.assign({}, n) : null; base = n ? n.updatedAt : null; noteDirty = false;
    return `<div class="pagehead"><div><h1>My Notes</h1></div><button class="btn" id="newNote">${icon('add')} New note</button></div>
    <div class="notes ${n ? 'open' : ''}"><aside><input type="search" id="noteSearch" placeholder="Search notes" aria-label="Search notes" value="${esc(ui.noteSearch)}"><div id="noteList">${noteListHtml(id)}</div></aside>
    ${n ? `<section class="card editor"><a href="#notes" class="backlink onlymobile">${icon('back')} All notes</a>
      <input id="nTitle" class="ntitle" placeholder="Note title" aria-label="Note title" value="${esc(n.title)}">
      <p class="muted small-text">Created ${stamp(n.createdAt)} · Last edited <span id="nEdited">${stamp(n.updatedAt)}</span> · <span id="nStatus">Saved</span></p>
      <div class="rowbtns"><button class="btn small light" data-fmt="# ">Heading</button><button class="btn small light" data-fmt="• ">• Bullet</button><button class="btn small light" id="nPreview">Preview</button><span class="spacer"></span><button class="btn small danger-light" id="nDelete">${icon('trash')} Delete</button></div>
      <textarea id="nBody" placeholder="Write here… Start a line with # for a heading or • for a bullet." aria-label="Note text">${esc(n.body)}</textarea>
      <div id="nView" class="noteview" hidden></div></section>` : '<section class="card editor placeholder"><p class="muted">Select a note, or create a new one. Notes save automatically.</p></section>'}</div>`;
  }
  function noteView(text) {
    let html = '', list = false;
    for (const line of text.split('\n')) {
      const b = /^\s*(?:•|-|\*)\s+(.*)/.exec(line), h = /^#{1,3}\s+(.*)/.exec(line);
      if (b) { if (!list) { html += '<ul>'; list = true; } html += `<li>${esc(b[1])}</li>`; continue; }
      if (list) { html += '</ul>'; list = false; }
      html += h ? `<h3>${esc(h[1])}</h3>` : line.trim() ? `<p>${esc(line)}</p>` : '<br>';
    }
    return html + (list ? '</ul>' : '');
  }
  function flushNote() {
    clearTimeout(noteTimer);
    if (!noteDirty || !draft) return saveChain;
    const target = draft; noteDirty = false;
    saveChain = saveChain.then(async () => {
      try {
        const sent = Object.assign({}, target, { updatedAt: Date.now() });
        const saved = await DB.saveNote(sent, target === draft ? base : target.updatedAt);
        await changed();
        target.updatedAt = saved.updatedAt;
        if (saved.id !== target.id) { target.id = saved.id; target.title = saved.title; toast('This note changed elsewhere, so your text was saved as a separate copy.', null, null, 8000); if (target === draft) { base = saved.updatedAt; location.replace('#notes/' + saved.id); } return; }
        if (target === draft) {
          base = saved.updatedAt;
          if ($('#nStatus')) { $('#nStatus').textContent = noteDirty ? 'Saving…' : 'Saved'; $('#nStatus').className = ''; $('#nEdited').textContent = stamp(saved.updatedAt); $('#noteList').innerHTML = noteListHtml(saved.id); }
        }
      } catch (e) {
        if (target === draft) noteDirty = true;
        if ($('#nStatus')) { $('#nStatus').textContent = 'NOT SAVED'; $('#nStatus').className = 'neg'; }
        showError(e);
      }
    });
    return saveChain;
  }
  const touchNote = () => {
    draft.title = $('#nTitle').value; draft.body = $('#nBody').value; noteDirty = true;
    $('#nStatus').textContent = 'Saving…';
    clearTimeout(noteTimer); noteTimer = setTimeout(flushNote, 300);
  };
  function bindNotes(params, id) {
    $('#newNote').onclick = async () => {
      await flushNote();
      const now = Date.now(), n = { id: DB.uid(), title: '', body: '', createdAt: now, updatedAt: now };
      try { await DB.saveNote(n, null); await changed(); ui.noteSearch = ''; location.hash = '#notes/' + n.id; } catch (e) { showError(e); }
    };
    $('#noteSearch').oninput = e => { ui.noteSearch = e.target.value; $('#noteList').innerHTML = noteListHtml(draft && draft.id); };
    if (!draft) return;
    const body = $('#nBody');
    $('#nTitle').oninput = touchNote; body.oninput = touchNote;
    body.onkeydown = e => {   // Enter continues a bullet list
      if (e.key !== 'Enter' || e.shiftKey || e.isComposing || body.selectionStart !== body.selectionEnd) return;
      const at = body.selectionStart, start = body.value.lastIndexOf('\n', at - 1) + 1, m = /^(\s*(?:•|-) )(.*)$/.exec(body.value.slice(start, at));
      if (!m) return;
      e.preventDefault();
      if (!m[2]) body.setRangeText('', start, at, 'end'); else body.setRangeText('\n' + m[1], at, at, 'end');
      touchNote();
    };
    $$('[data-fmt]').forEach(b => b.onclick = () => {
      if (body.hidden) $('#nPreview').click();
      const at = body.selectionStart, start = body.value.lastIndexOf('\n', at - 1) + 1;
      body.setRangeText(b.dataset.fmt, start, start, 'preserve');
      const pos = at + b.dataset.fmt.length; body.focus(); body.setSelectionRange(pos, pos); touchNote();
    });
    $('#nPreview').onclick = () => {
      const show = $('#nView').hidden;
      $('#nView').hidden = !show; body.hidden = show; $('#nView').innerHTML = noteView(body.value);
      $('#nPreview').textContent = show ? 'Edit text' : 'Preview';
    };
    $('#nDelete').onclick = async () => {
      if (!await dialog({ title: 'Delete this note?', ok: 'Delete', danger: true, body: `<p>“${esc(noteTitle(draft))}” will be deleted.</p>` })) return;
      await flushNote();
      const gone = Object.assign({}, draft);
      try {
        await DB.deleteNote(gone.id); draft = null; noteDirty = false; await changed(); location.hash = '#notes';
        toast('Note deleted.', 'Undo', async () => { try { await DB.saveNote(gone, null); await changed(); render(); } catch (e) { showError(e); } });
      } catch (e) { showError(e); }
    };
  }

  /* ---------- Settings, backup, lock ---------- */
  function pinHash(pin, salt) { /* screen lock only – this is not encryption */
    let h = 2166136261;
    for (let r = 0; r < 2000; r++) for (const ch of salt + pin + r) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(16);
  }
  const checkPin = v => S.meta.lock && pinHash(v, S.meta.lock.salt) === S.meta.lock.hash;
  function askPin(title) {
    if (!S.meta.lock) return Promise.resolve(true);
    return dialog({ title, ok: 'Confirm', body: '<label>Administrator PIN<input type="password" id="pin" inputmode="numeric" autocomplete="off"></label>', validate: d => { if (!checkPin($('#pin', d).value)) throw new Error('Wrong PIN.'); } });
  }
  function pageSettings() {
    const c = S.meta.safetyCopy;
    return `<div class="pagehead"><div><h1>Backup &amp; Settings</h1></div></div>
    <div class="grid settings">
    <section class="card"><h2>Backup</h2><p>One file with all stock entries, deleted records, quality names, starting stock and notes. Keep copies <b>off this device</b> as well (pen drive, email or cloud drive).</p>
      <p class="muted">Unsaved table changes are not part of a backup; save them first. Last backup created: ${S.meta.lastBackup ? stamp(S.meta.lastBackup) : 'never'}</p><button class="btn" id="doBackup">Export backup file</button></section>
    <section class="card"><h2>Restore</h2><p>Load a backup file. It <b>replaces</b> the data now on this device. You will be asked to confirm.</p>
      <input type="file" id="restoreFile" accept=".json,application/json" hidden><button class="btn" id="doRestore">Import backup file…</button>
      ${c ? `<p class="muted">A safety copy of the data as it was before the last restore (${stamp(c.at)}) is kept on this device.</p><button class="btn light" id="undoRestore">Go back to safety copy</button>` : ''}</section>
    <section class="card"><h2>Storage on this device</h2><p>Records: ${S.entries.length} active, ${S.trash.length} deleted, ${S.notes.length} notes.</p><p id="storageInfo" class="muted">Checking…</p><p id="offlineInfo" class="muted"></p></section>
    <section class="card"><h2>Administrator</h2>
      <label class="switch"><input type="checkbox" id="allowNeg"${S.settings.allowNegative ? ' checked' : ''}> <span>Allow negative stock</span></label>
      
      <div class="rowbtns"><button class="btn light" id="setPin">${S.meta.lock ? 'Change PIN' : 'Set administrator PIN'}</button>${S.meta.lock ? '<button class="btn light" id="removePin">Remove PIN</button>' : ''}</div>
      <p class="muted small-text">The PIN protects sign-in after Logout and the negative-stock setting. It is a screen lock and does not encrypt data or backup files.</p></section>
    </div>
    <section class="card"><h2>Qualities</h2>
      <ul class="qlist">${S.qualities.map(q => `<li><span><b>${qHtml(q)}</b><small>Starting stock ${F(q.startQty)}</small></span><button class="btn small light" data-q="${q.id}">Edit</button></li>`).join('')}</ul></section>`;
  }
  function bindSettings() {
    $('#doBackup').onclick = async () => {
      try {
        const text = await DB.makeBackup();
        DB.parseBackup(text); // verify it can be read back
        Exporter.download(new Blob([text], { type: 'application/json' }), `MT-STOCK_backup_${fileStamp()}.json`);
        await DB.setMeta('lastBackup', Date.now()); await changed(); render();
        toast('Backup file created. Check that it is in your Downloads folder.', null, null, 8000);
      } catch (e) { alertBox('Backup failed', e.message || String(e)); }
    };
    const file = $('#restoreFile');
    $('#doRestore').onclick = () => { file.value = ''; file.click(); };
    file.onchange = async () => {
      const f = file.files[0]; if (!f) return;
      file.value = ''; // so the same file can be chosen again
      try {
        const b = DB.parseBackup(await f.text()), d = b.data;
        if (!await askPin('Restore backup')) return;
        const row = (l, a, n) => `<tr><th>${l}</th><td>${a}</td><td>${n}</td></tr>`;
        const when = new Date(b.exportedAt);
        const ok = await dialog({ title: 'Replace current data?', ok: 'Replace my data', danger: true, body: `${pendingCount() ? `<p class="warn"><b>${pendingCount()} unsaved change(s) in the table will also be discarded.</b> To keep them, cancel and press SAVE CHANGES first.</p>` : ''}<p>Backup made: ${isNaN(when) ? 'unknown' : stamp(when.getTime())}</p><table class="compare"><tr><th></th><th>On this device now</th><th>In backup</th></tr>${row('Stock entries', S.entries.length, d.entries.length)}${row('Deleted records', S.trash.length, d.trash.length)}${row('Notes', S.notes.length, d.notes.length)}</table><p>Data now on this device will be replaced. A safety copy is kept so you can go back.</p>` });
        if (!ok) return;
        clearTimeout(draftTimer); await DB.restoreBackup(d); resetDraft(); await changed(); render(); toast('Backup restored successfully.');
      } catch (e) { if (e.userError) alertBox('Restore failed', e.message); else showError(e); }
    };
    if ($('#undoRestore')) $('#undoRestore').onclick = async () => {
      if (!await askPin('Go back to safety copy')) return;
      if (!await dialog({ title: 'Go back to the safety copy?', ok: 'Go back', danger: true, body: '<p>Current data will be replaced by the safety copy. The current data becomes the new safety copy.</p>' })) return;
      try { clearTimeout(draftTimer); await DB.undoRestore(); resetDraft(); await changed(); render(); toast('Safety copy restored.'); } catch (e) { showError(e); }
    };
    $('#allowNeg').onchange = async e => {
      const on = e.target.checked;
      if (!await askPin('Change negative stock setting') || (on && !await dialog({ title: 'Allow negative stock?', ok: 'Allow', body: '<p>OUT entries larger than the available stock will be accepted.</p>' }))) { render(); return; }
      try { await DB.setMeta('settings', Object.assign({}, S.settings, { allowNegative: on })); await changed(); render(); toast(on ? 'Negative stock allowed.' : 'Negative stock blocked.'); } catch (err) { showError(err); }
    };
    $('#setPin').onclick = async () => {
      if (!await askPin('Enter your current PIN')) return;
      const code = Array.from(crypto.getRandomValues(new Uint8Array(8)), n => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n % 32]).join('');
      const ok = await dialog({
        title: 'Set administrator PIN', ok: 'Save PIN',
        body: `<label>New PIN (4–8 digits)<input type="password" id="p1" inputmode="numeric" autocomplete="off"></label><label>Repeat PIN<input type="password" id="p2" inputmode="numeric" autocomplete="off"></label><p>Recovery code (write it down; needed if you forget the PIN):<br><b class="code">${code}</b></p>`,
        validate: async d => {
          const a = $('#p1', d).value;
          if (!/^\d{4,8}$/.test(a)) throw new Error('Use 4 to 8 digits.');
          if (a !== $('#p2', d).value) throw new Error('The PINs do not match.');
          const salt = DB.uid();
          await DB.setMeta('lock', { salt, hash: pinHash(a, salt), recovery: pinHash(code, salt) });
        }
      });
      if (ok) { await changed(); render(); toast('PIN saved.'); }
    };
    if ($('#removePin')) $('#removePin').onclick = async () => { if (await askPin('Remove PIN')) { await DB.setMeta('lock', null); await changed(); render(); toast('PIN removed.'); } };
    $$('[data-q]').forEach(b => b.onclick = () => editQuality(b.dataset.q));
    (async () => {
      let text = 'Data is saved in this browser on this device. Clearing browser or site data will erase it, so keep backups.';
      try {
        if (navigator.storage && navigator.storage.persisted) text += (await navigator.storage.persisted()) ? ' The browser has granted protected (persistent) storage.' : ' The browser has not granted protected storage, so it could remove data if the device runs very low on space.';
        if (navigator.storage && navigator.storage.estimate) { const e = await navigator.storage.estimate(); text += ` Space used: ${(e.usage / 1048576).toFixed(1)} MB.`; }
      } catch (_) {}
      if ($('#storageInfo')) $('#storageInfo').textContent = text;
      if ($('#offlineInfo')) $('#offlineInfo').textContent = location.protocol === 'file:' ? 'Running from a file on this device: no internet is needed. Keep opening the same file, in the same browser, from the same place.' : (navigator.serviceWorker && navigator.serviceWorker.controller) ? 'Offline ready: the app files are stored on this device.' : 'Offline files are not stored yet. Open the app once over HTTPS (or localhost) and reload.';
    })();
  }

  function resetDraft() { draftS = emptyDraft(); draftS.at = Date.now(); remember(DRAFT_KEY, JSON.stringify(draftS)); }

  /* ---------- Profile and help ---------- */
  function showProfile() {
    dialog({ title: 'Profile', ok: 'Close', cancel: null, body: `<div class="who"><span class="avatar">MT</span><span><b>Mohammed Taqi</b><br><span class="muted">Administrator</span></span></div><dl class="facts"><dt>Qualities</dt><dd>${S.qualities.length}</dd><dt>Saved entries</dt><dd>${S.entries.length}</dd><dt>Notes</dt><dd>${S.notes.length}</dd><dt>Last backup</dt><dd>${S.meta.lastBackup ? stamp(S.meta.lastBackup) : 'never'}</dd></dl><p class="muted small-text">Data is kept on this device.</p>` });
  }
  function showHelp() {
    dialog({ title: 'Help', ok: 'Close', cancel: null, body: `<ol><li>Press <b>+ ADD DATE</b> and choose the date.</li><li>Type in the IN and OUT cells. Sums such as <b>25*4</b> or <b>100+50</b> work.</li><li>Balances update as you type. Opening + IN − OUT.</li><li>Press <b>SAVE CHANGES</b> once to save everything.</li></ol><p><b>Keys:</b> Tab moves across, Enter moves down, arrows move around, Esc puts back the saved value.</p><p><b>Delete:</b> tap the dustbin beside a date, tick the values (or Whole row), then delete.</p><p><b>Change date:</b> tap the date in the row.</p><p><b>Starting stock:</b> Settings → Qualities → Edit.</p><p><b>Backup:</b> use Backup Data often and keep the file off this device.</p>` });
  }
  const openSettingsAt = (selector, act) => {
    const run = () => { const el = $(selector); if (el) { el.scrollIntoView({ block: 'center' }); if (act) el.click(); } };
    if (parseHash().name === 'settings') run(); else { pendingFocus = () => { render(); run(); }; location.hash = '#settings'; }
  };

  function showLock() {
    $('#app').hidden = true; $('#view').innerHTML = ''; $('#toast').hidden = true;
    $$('dialog').forEach(d => d.remove());
    const box = $('#lock'); box.hidden = false;
    box.innerHTML = `<form class="card" autocomplete="off"><div class="avatar big-av">MT</div><h1>MT STOCK</h1><p>You are signed out.<br><b>Mohammed Taqi</b></p>${S.meta.lock ? '<label>PIN<input type="password" id="lockPin" inputmode="numeric"></label>' : ''}<p class="error" role="alert"></p><button class="btn big">Sign in</button>${S.meta.lock ? '<button type="button" class="linkbtn" id="forgot">Forgot PIN?</button>' : ''}</form>`;
    const enter = async () => { await DB.setMeta('signedOut', false); await changed(); box.hidden = true; $('#app').hidden = false; render(); };
    $('form', box).onsubmit = async e => {
      e.preventDefault();
      if (S.meta.lock && !checkPin($('#lockPin').value)) { $('.error', box).textContent = 'Wrong PIN.'; return; }
      enter().catch(showError);
    };
    if ($('#forgot')) $('#forgot').onclick = async () => {
      const ok = await dialog({ title: 'Recover access', ok: 'Remove PIN', body: '<label>Recovery code<input id="rc" autocomplete="off"></label>', validate: async d => { if (pinHash($('#rc', d).value.trim().toUpperCase(), S.meta.lock.salt) !== S.meta.lock.recovery) throw new Error('Wrong recovery code.'); await DB.setMeta('lock', null); } });
      if (ok) enter().catch(showError);
    };
  }

  /* ---------- router ---------- */
  const PAGES = { home: [pageHome], stock: [pageStock, bindStock], quality: [pageQuality, bindQuality], reports: [pageReports, bindReports], notes: [pageNotes, bindNotes], trash: [pageTrash, bindTrash], settings: [pageSettings, bindSettings] };
  let navDepth = 0, lastQuality = null;
  const goBack = fallback => { if (navDepth > 0) history.back(); else location.hash = fallback; };
  function parseHash() {
    const [path, query] = location.hash.slice(1).split('?'), [name, arg] = path.split('/');
    return { name: PAGES[name] ? name : 'stock', arg, params: new URLSearchParams(query || '') };
  }
  function render() {
    if (!S || S.meta.signedOut) return;
    const { name, arg, params } = parseHash();
    if (name === 'quality' && arg !== lastQuality) { ui.qFrom = ui.qTo = ui.qSearch = ''; lastQuality = arg; }
    const view = $('#view'), fresh = view.cloneNode(false);   // drops old listeners
    view.replaceWith(fresh);
    fresh.innerHTML = PAGES[name][0](params, arg);
    fresh.className = name === 'stock' ? (mq.matches ? 'phone-stock' : 'wide') : '';
    if (PAGES[name][1]) PAGES[name][1](params, arg);
    const navName = name === 'quality' ? 'stock' : name;
    $$('[data-nav]').forEach(a => a.classList.toggle('active', a.dataset.nav === navName));
    $('#menu').hidden = true; $('#hint').hidden = true;
    paintStatus();
    document.title = 'MT STOCK';
  }

  document.addEventListener('click', e => {
    const ed = e.target.closest('[data-edit]'), del = e.target.closest('[data-del]');
    if (ed) { const en = S.entries.find(x => x.id === ed.dataset.edit); if (en) goToCell(en.date + '|' + en.qualityId, en.inQty ? 'in' : 'out'); }
    else if (del) setTimeout(() => removeEntry(del.dataset.del), 0);
    if (!e.target.closest('#menu') && !e.target.closest('#avatar')) $('#menu').hidden = true;
    if (e.target.closest('#menu a')) $('#menu').hidden = true;
    if (e.target.closest('a[href^="#"]')) $$('dialog').forEach(d => d.remove());
  });

  async function start() {
    $$('[data-icon]').forEach(el => el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon)));
    try { await DB.open(); await reload(); loadDraft(); }
    catch (e) {
      $('#view').innerHTML = `<div class="notice bad"><h2>Storage is not available</h2><p>${esc(e && e.message || e)}</p><p>MT STOCK cannot save data here. Do not use private/incognito mode, check that site storage is allowed and the device has free space, then reload. No data has been erased.</p></div>`;
      return;
    }
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    $('#avatar').onclick = () => { $('#menu').hidden = !$('#menu').hidden; };
    const menu = (id, fn) => { $(id).onclick = () => { $('#menu').hidden = true; fn(); }; };
    menu('#mProfile', showProfile); menu('#mHelp', showHelp);
    menu('#mSettings', () => { location.hash = '#settings'; });
    menu('#mBackup', () => openSettingsAt('#doBackup', true));
    menu('#mRestore', () => openSettingsAt('#doRestore', true));
    $('#pendingChip').onclick = () => { location.hash = '#stock'; };
    $('#logout').onclick = async () => {
      $('#menu').hidden = true;
      if (pendingCount() && !await dialog({ title: 'Logout with unsaved changes?', ok: 'Logout, keep draft', body: `<p>${pendingCount()} change(s) are not saved to your records yet. They stay on this device as a draft.</p>` })) return;
      await flushNote(); if (pendingCount()) await writeDraft(true); try { await DB.setMeta('signedOut', true); await changed(); showLock(); } catch (e) { showError(e); } };
    let route = parseHash().name, currentHash = location.hash, undoing = false, asking = false;
    window.addEventListener('hashchange', async () => {
      const next = parseHash().name;
      if (undoing) { undoing = false; return; }
      /* warn before leaving the table with unsaved typing (the draft is kept either way) */
      if (route === 'stock' && next !== 'stock' && pendingCount() && !S.meta.signedOut) {
        if (asking) return;
        asking = true;
        const target = location.hash;
        const leave = await dialog({ title: 'You have unsaved changes', ok: 'Leave, keep draft', cancel: 'Stay on table', body: `<p>${pendingCount()} change(s) are <b>not saved</b> to your records. Reports will not include them. The draft stays on this device until you save or discard it.</p>` });
        asking = false;
        if (!leave) { pendingFocus = null; undoing = true; location.replace(currentHash || '#stock'); return; }
        if (location.hash !== target) location.hash = target;
      }
      navDepth++;
      route = parseHash().name; currentHash = location.hash;
      await flushNote(); $$('dialog').forEach(d => d.remove());
      if (pendingFocus) { const run = pendingFocus; pendingFocus = null; run(); }
      else { render(); window.scrollTo(0, 0); }
    });
    mq.addEventListener('change', () => { if (['stock', 'quality'].includes(parseHash().name)) render(); });
    window.addEventListener('scroll', () => { $('#hint').hidden = true; }, true);
    if (channel) channel.onmessage = async () => {
      try {
        const wasOut = S.meta.signedOut; await reload();
        if (S.meta.draft && S.meta.draft.at > draftS.at) { draftS = JSON.parse(JSON.stringify(S.meta.draft)); }
        if (S.meta.signedOut) return showLock();
        if (wasOut) { $('#lock').hidden = true; $('#app').hidden = false; return render(); }
        const n = parseHash().name;
        if (n === 'stock' && document.activeElement && document.activeElement.dataset.cell) paintFigures();
        else if (n === 'notes') { if (!noteDirty) render(); }
        else render();
      } catch (e) { showError(e); }
    };
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { flushNote(); if (pendingCount()) writeDraft(true); } else if (parseHash().name === 'home') render(); });
    window.addEventListener('pagehide', flushNote);
    window.addEventListener('beforeunload', e => { if (noteDirty || pendingCount()) { flushNote(); if (pendingCount()) writeDraft(true); e.preventDefault(); e.returnValue = ''; } });
    if (S.meta.signedOut) showLock(); else render();
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !window.MT_STANDALONE) {
      navigator.serviceWorker.register('sw.js').then(reg => {
        const offer = w => toast('An app update is ready. Your data is kept.', 'Update now', async () => { await flushNote(); if (pendingCount()) await writeDraft(true); navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true }); w.postMessage('activate'); }, 60000);
        if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
        reg.addEventListener('updatefound', () => { const w = reg.installing; w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w); }); });
      }).catch(() => toast('Offline caching could not be set up. The app still saves data locally.', null, null, 8000));
    }
  }
  start();
})();
