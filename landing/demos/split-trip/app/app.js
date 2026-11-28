(() => {
  'use strict';

  const PEOPLE = [
    { name: 'Maya', color: '#d4623f' },
    { name: 'Leo', color: '#2c6cc0' },
    { name: 'Sofia', color: '#c98a12' },
    { name: 'Tom', color: '#2f8a62' },
    { name: 'Priya', color: '#8a55b5' },
  ];
  const NAMES = PEOPLE.map((p) => p.name);
  const STORE_KEY = 'lisbon-tab:expenses:v1';
  const PAYER_KEY = 'lisbon-tab:payer';
  const ME_KEY = 'lisbon-tab:me';
  const SHARE_PARAM = 'list';
  const MAX_TITLE = 80;
  const MAX_CENTS = 100000000;

  const everyoneBut = (name) => NAMES.filter((n) => n !== name);
  const SEED_BASE = Date.UTC(2026, 10, 26, 12);
  const SEED = [
    ['seed-airbnb', 'Airbnb in Alfama, 4 nights', 96000, 'Maya', NAMES],
    ['seed-time-out', 'Dinner at Time Out Market', 18650, 'Leo', NAMES],
    ['seed-tram-28', 'Tram 28 tickets', 2950, 'Sofia', ['Sofia', 'Tom', 'Priya']],
    ['seed-sintra-car', 'Car rental for Sintra', 28400, 'Priya', everyoneBut('Leo')],
    ['seed-pena', 'Pena Palace tickets', 8000, 'Priya', everyoneBut('Leo')],
    ['seed-nata', 'Pastéis de nata', 1440, 'Tom', NAMES],
    ['seed-fado', 'Fado night', 13500, 'Sofia', ['Maya', 'Leo', 'Sofia']],
  ].map(([id, title, cents, payer, forWhom], i) => {
    const at = SEED_BASE + i * 60000;
    return { id, title, cents, payer, for: [...forWhom], at, upd: at };
  });

  const euro = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' });
  const $ = (id) => document.getElementById(id);

  const els = {
    total: $('total'),
    count: $('count'),
    me: $('me'),
    balances: $('balances'),
    balancesHint: $('balances-hint'),
    settleOpen: $('settle-open'),
    settleLabel: $('settle-label'),
    settle: $('settle'),
    settleSummary: $('settle-summary'),
    transfers: $('transfers'),
    settleCopy: $('settle-copy'),
    list: $('list'),
    empty: $('empty'),
    add: $('add'),
    sheet: $('sheet'),
    form: $('form'),
    sheetTitle: $('sheet-title'),
    title: $('f-title'),
    amount: $('f-amount'),
    payer: $('f-payer'),
    forWhom: $('f-for'),
    all: $('f-all'),
    error: $('f-error'),
    del: $('f-delete'),
    save: $('f-save'),
    share: $('share'),
    shareOpen: $('share-open'),
    shareLink: $('share-link'),
    shareCopy: $('share-copy'),
    shareSend: $('share-send'),
    toast: $('toast'),
  };

  let expenses = [];
  let me = null;
  let transfers = [];
  let editingId = null;
  let deleteArmed = false;
  let toastTimer = 0;

  function storageGet(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  function storageSet(key, value) {
    try {
      localStorage.setItem(key, value);
      return true;
    } catch {
      return false;
    }
  }

  function makeId() {
    if (window.crypto && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    const rand = new Uint32Array(3);
    crypto.getRandomValues(rand);
    return Date.now().toString(36) + '-' + Array.from(rand, (n) => n.toString(36)).join('');
  }

  function clean(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const id = typeof raw.id === 'string' ? raw.id.slice(0, 64) : '';
    const title = typeof raw.title === 'string' ? raw.title.trim().slice(0, MAX_TITLE) : '';
    const cents = Number(raw.cents);
    const forWhom = Array.isArray(raw.for) ? NAMES.filter((n) => raw.for.includes(n)) : [];
    const at = Number(raw.at);
    const upd = Number(raw.upd);
    if (!id || !Number.isFinite(at) || !Number.isFinite(upd)) return null;
    if (raw.del === true) return { id, del: true, at, upd };
    if (!title || !Number.isInteger(cents) || cents <= 0 || cents > MAX_CENTS) return null;
    if (!NAMES.includes(raw.payer) || forWhom.length === 0) return null;
    return { id, title, cents, payer: raw.payer, for: forWhom, at, upd };
  }

  function load() {
    const raw = storageGet(STORE_KEY);
    if (raw === null) return SEED.map((e) => ({ ...e, for: [...e.for] }));
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.map(clean).filter(Boolean) : [];
    } catch {
      return [];
    }
  }

  function save() {
    if (!storageSet(STORE_KEY, JSON.stringify(expenses))) {
      showToast('Could not save on this device. Private browsing?');
    }
  }

  function merge(incoming) {
    const byId = new Map(expenses.map((e) => [e.id, e]));
    let added = 0;
    let changed = 0;
    for (const item of incoming) {
      const local = byId.get(item.id);
      if (!local) {
        byId.set(item.id, item);
        if (!item.del) added += 1;
      } else if (item.upd > local.upd) {
        byId.set(item.id, item);
        changed += 1;
      }
    }
    expenses = [...byId.values()];
    return { added, changed };
  }

  function visible() {
    return expenses.filter((e) => !e.del).sort((a, b) => b.at - a.at);
  }

  function person(name) {
    return PEOPLE.find((p) => p.name === name);
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function avatar(name, size) {
    const node = el('span', 'avatar avatar-' + size, name.charAt(0));
    node.style.setProperty('--c', person(name).color);
    node.setAttribute('aria-hidden', 'true');
    return node;
  }

  function joinNames(names) {
    if (names.length <= 1) return names.join('');
    return names.slice(0, -1).join(', ') + ' & ' + names[names.length - 1];
  }

  function forLabel(names) {
    if (names.length === NAMES.length) return 'everyone';
    if (names.length === NAMES.length - 1) {
      return 'everyone except ' + NAMES.find((n) => !names.includes(n));
    }
    return joinNames(names);
  }

  function money(cents) {
    return euro.format(cents / 100);
  }

  function computeBalances(items) {
    const rows = new Map(NAMES.map((n) => [n, { name: n, paid: 0, share: 0 }]));
    for (const e of items) {
      rows.get(e.payer).paid += e.cents;
      const base = Math.floor(e.cents / e.for.length);
      let extra = e.cents - base * e.for.length;
      for (const n of NAMES) {
        if (!e.for.includes(n)) continue;
        rows.get(n).share += base + (extra > 0 ? 1 : 0);
        if (extra > 0) extra -= 1;
      }
    }
    return [...rows.values()].map((r) => ({ ...r, net: r.paid - r.share }));
  }

  function tone(net) {
    if (net > 0) return 'up';
    if (net < 0) return 'down';
    return 'even';
  }

  function signed(net) {
    if (net > 0) return '+' + money(net);
    if (net < 0) return '−' + money(-net);
    return money(0);
  }

  const STANDING = {
    up: { word: 'gets back', you: 'You get back' },
    down: { word: 'owes', you: 'You owe' },
    even: { word: 'all square', you: 'You’re all square' },
  };

  function renderMe(rows) {
    const row = rows.find((r) => r.name === me);
    if (!row) {
      els.me.className = 'me me-empty';
      els.me.replaceChildren(el('span', 'me-text', 'Which one are you? Tap your name under Balances.'));
      return;
    }
    const t = tone(row.net);
    els.me.className = 'me me-' + t;
    const text = el('span', 'me-text', STANDING[t].you);
    const amount = el('strong', 'me-amount', money(Math.abs(row.net)));
    els.me.replaceChildren(avatar(row.name, 'md'), text, amount);
  }

  function renderBalances(rows) {
    const largest = Math.max(1, ...rows.map((r) => Math.abs(r.net)));
    const sorted = [...rows].sort((a, b) => b.net - a.net || NAMES.indexOf(a.name) - NAMES.indexOf(b.name));
    els.balances.replaceChildren(
      ...sorted.map((r) => {
        const t = tone(r.net);
        const isMe = r.name === me;
        const li = el('li');
        const btn = el('button', 'bal' + (isMe ? ' bal-me' : ''));
        btn.type = 'button';
        btn.dataset.name = r.name;
        btn.setAttribute('aria-pressed', String(isMe));
        btn.setAttribute(
          'aria-label',
          `${r.name} ${STANDING[t].word}${t === 'even' ? '' : ' ' + money(Math.abs(r.net))}. Paid ${money(r.paid)}, share ${money(r.share)}`,
        );

        const name = el('span', 'bal-name', r.name);
        if (isMe) name.append(el('span', 'you-tag', 'You'));
        const body = el('span', 'bal-body');
        body.append(name, el('span', 'bal-sub', `paid ${money(r.paid)} · share ${money(r.share)}`));

        const side = el('span', 'bal-side');
        side.append(el('span', 'bal-net bal-' + t, signed(r.net)), el('span', 'bal-word', STANDING[t].word));

        const bar = el('span', 'bal-bar');
        const fill = el('span', 'bal-fill bal-fill-' + t);
        fill.style.setProperty('--w', ((Math.abs(r.net) / largest) * 50).toFixed(2) + '%');
        bar.append(fill);

        btn.append(avatar(r.name, 'lg'), body, side, bar);
        li.append(btn);
        return li;
      }),
    );
    els.balancesHint.textContent = me ? 'Tap a name to switch' : 'Tap your name';
  }

  function byAmountThenName(a, b) {
    return b.amount - a.amount || NAMES.indexOf(a.name) - NAMES.indexOf(b.name);
  }

  function settleGroup(group) {
    const creditors = group.filter((p) => p.net > 0).map((p) => ({ name: p.name, amount: p.net }));
    const debtors = group.filter((p) => p.net < 0).map((p) => ({ name: p.name, amount: -p.net }));
    const out = [];
    while (creditors.length && debtors.length) {
      creditors.sort(byAmountThenName);
      debtors.sort(byAmountThenName);
      const creditor = creditors[0];
      const debtor = debtors[0];
      const cents = Math.min(creditor.amount, debtor.amount);
      out.push({ from: debtor.name, to: creditor.name, cents });
      creditor.amount -= cents;
      debtor.amount -= cents;
      if (creditor.amount === 0) creditors.shift();
      if (debtor.amount === 0) debtors.shift();
    }
    return out;
  }

  function computeTransfers(rows) {
    const people = rows.filter((r) => r.net !== 0);
    const full = (1 << people.length) - 1;
    const sum = new Array(full + 1).fill(0);
    for (let mask = 1; mask <= full; mask++) {
      const low = mask & -mask;
      sum[mask] = sum[mask ^ low] + people[31 - Math.clz32(low)].net;
    }
    const groups = new Array(full + 1).fill(-1);
    const pick = new Array(full + 1).fill(0);
    groups[0] = 0;
    for (let mask = 1; mask <= full; mask++) {
      if (sum[mask] !== 0) continue;
      const low = mask & -mask;
      for (let sub = mask; sub; sub = (sub - 1) & mask) {
        if (!(sub & low) || sum[sub] !== 0 || groups[mask ^ sub] < 0) continue;
        if (groups[mask ^ sub] + 1 > groups[mask]) {
          groups[mask] = groups[mask ^ sub] + 1;
          pick[mask] = sub;
        }
      }
    }
    const out = [];
    for (let mask = full; mask && pick[mask]; mask ^= pick[mask]) {
      out.push(...settleGroup(people.filter((_, i) => pick[mask] & (1 << i))));
    }
    return out.sort((a, b) => b.cents - a.cents || NAMES.indexOf(a.from) - NAMES.indexOf(b.from));
  }

  function transferCount(n) {
    return n === 1 ? '1 transfer' : `${n} transfers`;
  }

  function renderSettle() {
    const n = transfers.length;
    els.settleLabel.textContent = n ? `Settle up · ${transferCount(n)}` : 'Everyone’s square';
    els.settleSummary.textContent = n
      ? `${transferCount(n)} clear every balance. Pay these and everyone is square.`
      : 'Everyone is all square. Nothing to pay.';
    els.settleCopy.hidden = n === 0;
    els.transfers.replaceChildren(
      ...transfers.map((t) => {
        const li = el('li', 'transfer' + (me && (t.from === me || t.to === me) ? ' transfer-me' : ''));
        const from = el('span', 'transfer-person');
        from.append(avatar(t.from, 'sm'), el('span', 'transfer-name', t.from === me ? 'You' : t.from));
        const to = el('span', 'transfer-person');
        to.append(avatar(t.to, 'sm'), el('span', 'transfer-name', t.to === me ? 'You' : t.to));
        const arrow = el('span', 'transfer-arrow', 'pays');
        li.append(from, arrow, to, el('span', 'transfer-amount', money(t.cents)));
        li.setAttribute('aria-label', `${t.from} pays ${t.to} ${money(t.cents)}`);
        return li;
      }),
    );
  }

  function settleText() {
    const lines = transfers.map((t) => `${t.from} → ${t.to}: ${money(t.cents)}`);
    return ['Lisbon settle-up', ...lines].join('\n');
  }

  async function copyText(text, container) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {}
    const area = el('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    container.append(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {}
    area.remove();
    return ok;
  }

  async function copySettle() {
    const ok = await copyText(settleText(), els.settle);
    showToast(ok ? 'Copied. Paste it in the group chat.' : 'Could not copy on this browser.');
  }

  function setMe(name) {
    me = me === name ? null : name;
    if (me) storageSet(ME_KEY, me);
    else {
      try {
        localStorage.removeItem(ME_KEY);
      } catch {}
    }
    render();
  }

  function renderItem(e) {
    const li = el('li', 'item');
    const btn = el('button', 'item-btn');
    btn.type = 'button';
    btn.dataset.id = e.id;
    btn.setAttribute('aria-label', `${e.title}, ${euro.format(e.cents / 100)}, paid by ${e.payer} for ${forLabel(e.for)}. Edit`);

    const body = el('span', 'item-body');
    const meta = el('span', 'item-meta');
    meta.append(el('strong', '', e.payer), document.createTextNode(' paid · for ' + forLabel(e.for)));
    body.append(el('span', 'item-title', e.title), meta);

    const side = el('span', 'item-side');
    const stack = el('span', 'stack');
    e.for.forEach((n) => stack.append(avatar(n, 'xs')));
    side.append(el('span', 'item-amount', euro.format(e.cents / 100)), stack);

    btn.append(avatar(e.payer, 'lg'), body, side);
    li.append(btn);
    return li;
  }

  function render() {
    const items = visible();
    const total = items.reduce((sum, e) => sum + e.cents, 0);
    els.total.textContent = euro.format(total / 100);
    els.count.textContent = items.length === 1 ? '1 expense' : `${items.length} expenses`;
    const rows = computeBalances(items);
    renderMe(rows);
    renderBalances(rows);
    transfers = computeTransfers(rows);
    renderSettle();
    els.list.replaceChildren(...items.map(renderItem));
    els.empty.hidden = items.length > 0;
  }

  function chip(type, groupName, name) {
    const label = el('label', 'chip');
    const input = el('input');
    input.type = type;
    input.name = groupName;
    input.value = name;
    label.style.setProperty('--c', person(name).color);
    label.append(input, avatar(name, 'sm'), el('span', 'chip-name', name));
    return label;
  }

  function buildChips() {
    els.payer.replaceChildren(...NAMES.map((n) => chip('radio', 'payer', n)));
    els.forWhom.replaceChildren(...NAMES.map((n) => chip('checkbox', 'for', n)));
  }

  function selectedFor() {
    return [...els.forWhom.querySelectorAll('input:checked')].map((i) => i.value);
  }

  function selectedPayer() {
    const checked = els.payer.querySelector('input:checked');
    return checked ? checked.value : null;
  }

  function setFor(names) {
    els.forWhom.querySelectorAll('input').forEach((i) => {
      i.checked = names.includes(i.value);
    });
    syncAllButton();
  }

  function setPayer(name) {
    els.payer.querySelectorAll('input').forEach((i) => {
      i.checked = i.value === name;
    });
  }

  function syncAllButton() {
    els.all.textContent = selectedFor().length === NAMES.length ? 'Clear' : 'Everyone';
  }

  function parseAmount(text) {
    let s = text.replace(/[\s€]/g, '');
    if (s.includes(',') && s.includes('.')) {
      s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    } else {
      s = s.replace(',', '.');
    }
    if (!/^\d+(\.\d{0,2})?$/.test(s)) return null;
    const cents = Math.round(parseFloat(s) * 100);
    return cents > 0 && cents <= MAX_CENTS ? cents : null;
  }

  function formatAmountInput(cents) {
    return (cents / 100).toFixed(2);
  }

  function setError(message) {
    els.error.textContent = message;
  }

  function disarmDelete() {
    deleteArmed = false;
    els.del.textContent = 'Delete';
    els.del.classList.remove('armed');
  }

  function openSheet(expense) {
    editingId = expense ? expense.id : null;
    disarmDelete();
    setError('');
    els.sheetTitle.textContent = expense ? 'Edit expense' : 'New expense';
    els.save.textContent = expense ? 'Save changes' : 'Add expense';
    els.del.hidden = !expense;
    els.title.value = expense ? expense.title : '';
    els.amount.value = expense ? formatAmountInput(expense.cents) : '';
    const rememberedPayer = storageGet(PAYER_KEY);
    setPayer(expense ? expense.payer : NAMES.includes(rememberedPayer) ? rememberedPayer : NAMES[0]);
    setFor(expense ? expense.for : NAMES);
    els.sheet.showModal();
    if (!expense) els.title.focus();
  }

  function closeDialog(dialog) {
    if (dialog.open) dialog.close();
  }

  function submit(event) {
    event.preventDefault();
    const title = els.title.value.trim();
    const cents = parseAmount(els.amount.value);
    const payer = selectedPayer();
    const forWhom = selectedFor();

    if (!title) {
      setError('Add a short description.');
      els.title.focus();
      return;
    }
    if (cents === null) {
      setError('Enter an amount in euros, like 12.50.');
      els.amount.focus();
      return;
    }
    if (!payer) {
      setError('Pick who paid.');
      return;
    }
    if (forWhom.length === 0) {
      setError('Pick at least one person it was for.');
      return;
    }

    const now = Date.now();
    if (editingId) {
      const current = expenses.find((e) => e.id === editingId);
      const upd = Math.max(now, current.upd + 1);
      expenses = expenses.map((e) =>
        e.id === editingId ? { id: e.id, title, cents, payer, for: forWhom, at: e.at, upd } : e,
      );
      showToast('Expense updated');
    } else {
      expenses.push({ id: makeId(), title, cents, payer, for: forWhom, at: now, upd: now });
      showToast('Expense added');
    }
    storageSet(PAYER_KEY, payer);
    save();
    render();
    closeDialog(els.sheet);
  }

  function removeEditing() {
    if (!deleteArmed) {
      deleteArmed = true;
      els.del.textContent = 'Tap again to delete';
      els.del.classList.add('armed');
      return;
    }
    const current = expenses.find((e) => e.id === editingId);
    const upd = Math.max(Date.now(), current.upd + 1);
    expenses = expenses.map((e) => (e.id === editingId ? { id: e.id, del: true, at: e.at, upd } : e));
    save();
    render();
    closeDialog(els.sheet);
    showToast('Expense deleted');
  }

  function showToast(message) {
    els.toast.textContent = message;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove('show'), 2600);
  }

  function toBase64Url(bytes) {
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function fromBase64Url(text) {
    const b64 = text.replace(/-/g, '+').replace(/_/g, '/');
    const binary = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
    return Uint8Array.from(binary, (c) => c.charCodeAt(0));
  }

  async function pipeThrough(bytes, stream) {
    const out = new Blob([bytes]).stream().pipeThrough(stream);
    return new Uint8Array(await new Response(out).arrayBuffer());
  }

  function packRecord(e) {
    if (e.del) return [e.id, e.at, e.upd];
    const mask = NAMES.reduce((m, n, i) => (e.for.includes(n) ? m | (1 << i) : m), 0);
    return [e.id, e.at, e.upd, e.title, e.cents, NAMES.indexOf(e.payer), mask];
  }

  function unpackRecord(r) {
    if (!Array.isArray(r)) return null;
    const [id, at, upd, title, cents, payerIndex, mask] = r;
    if (r.length === 3) return clean({ id, at, upd, del: true });
    return clean({
      id,
      at,
      upd,
      title,
      cents,
      payer: NAMES[payerIndex],
      for: NAMES.filter((_, i) => mask & (1 << i)),
    });
  }

  async function encodeShare() {
    const json = JSON.stringify({ v: 1, e: expenses.map(packRecord) });
    const bytes = new TextEncoder().encode(json);
    if (typeof CompressionStream === 'function') {
      try {
        return 'z' + toBase64Url(await pipeThrough(bytes, new CompressionStream('deflate-raw')));
      } catch {}
    }
    return 'j' + toBase64Url(bytes);
  }

  async function decodeShare(text) {
    const kind = text.charAt(0);
    let bytes = fromBase64Url(text.slice(1));
    if (kind === 'z') bytes = await pipeThrough(bytes, new DecompressionStream('deflate-raw'));
    else if (kind !== 'j') throw new Error('Unknown format');
    const data = JSON.parse(new TextDecoder().decode(bytes));
    if (!data || data.v !== 1 || !Array.isArray(data.e)) throw new Error('Unknown format');
    return data.e.map(unpackRecord).filter(Boolean);
  }

  function baseUrl() {
    return location.href.split('#')[0];
  }

  async function openShare() {
    els.shareLink.value = baseUrl() + '#' + SHARE_PARAM + '=' + (await encodeShare());
    els.shareSend.hidden = typeof navigator.share !== 'function';
    els.share.showModal();
  }

  async function copyShare() {
    const link = els.shareLink.value;
    try {
      await navigator.clipboard.writeText(link);
      showToast('Link copied. Paste it in the group chat.');
    } catch {
      els.shareLink.focus();
      els.shareLink.select();
      showToast('Link selected. Copy it from the box.');
    }
  }

  async function sendShare() {
    try {
      await navigator.share({ title: 'Lisbon Tab', text: 'Our Lisbon expenses', url: els.shareLink.value });
      closeDialog(els.share);
    } catch (err) {
      if (err && err.name !== 'AbortError') copyShare();
    }
  }

  async function importFromHash() {
    const prefix = '#' + SHARE_PARAM + '=';
    if (!location.hash.startsWith(prefix)) return;
    const payload = location.hash.slice(prefix.length);
    history.replaceState(null, '', baseUrl());
    try {
      const { added, changed } = merge(await decodeShare(payload));
      save();
      render();
      if (added === 0 && changed === 0) showToast('Already up to date');
      else {
        const parts = [];
        if (added) parts.push(added === 1 ? '1 new expense' : `${added} new expenses`);
        if (changed) parts.push(changed === 1 ? '1 update' : `${changed} updates`);
        showToast('Merged ' + parts.join(' and '));
      }
    } catch {
      showToast('That link looks broken. Ask for a fresh one.');
    }
  }

  function bind() {
    els.add.addEventListener('click', () => openSheet(null));
    els.list.addEventListener('click', (event) => {
      const btn = event.target.closest('.item-btn');
      if (!btn) return;
      const expense = expenses.find((e) => e.id === btn.dataset.id);
      if (expense) openSheet(expense);
    });
    els.balances.addEventListener('click', (event) => {
      const btn = event.target.closest('.bal');
      if (btn) setMe(btn.dataset.name);
    });
    els.settleOpen.addEventListener('click', () => els.settle.showModal());
    els.settleCopy.addEventListener('click', copySettle);
    els.form.addEventListener('submit', submit);
    els.form.addEventListener('input', () => setError(''));
    els.forWhom.addEventListener('change', syncAllButton);
    els.all.addEventListener('click', () => {
      setFor(selectedFor().length === NAMES.length ? [] : NAMES);
      setError('');
    });
    els.del.addEventListener('click', removeEditing);
    els.del.addEventListener('blur', disarmDelete);
    els.shareOpen.addEventListener('click', openShare);
    els.shareCopy.addEventListener('click', copyShare);
    els.shareSend.addEventListener('click', sendShare);

    document.querySelectorAll('dialog').forEach((dialog) => {
      dialog.addEventListener('click', (event) => {
        if (event.target === dialog) closeDialog(dialog);
      });
      dialog.querySelectorAll('[data-close]').forEach((btn) => {
        btn.addEventListener('click', () => closeDialog(dialog));
      });
    });

    window.addEventListener('hashchange', importFromHash);
    window.addEventListener('storage', (event) => {
      if (event.key !== STORE_KEY) return;
      expenses = load();
      render();
    });
  }

  function registerWorker() {
    if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  expenses = load();
  if (storageGet(STORE_KEY) === null) save();
  me = NAMES.includes(storageGet(ME_KEY)) ? storageGet(ME_KEY) : null;
  buildChips();
  bind();
  render();
  importFromHash();
  registerWorker();
})();
