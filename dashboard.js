// Owner dashboard demo for BlendX Automations.
// Mirrors the screens of the EazyVend owner dashboard. All data is sample data kept in the page;
// nothing here talks to a real machine.
(function () {
  'use strict';

  // ------------------------------------------------------------------ helpers
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rupee = (n) => '₹' + Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const rupee0 = (n) => '₹' + Number(n).toLocaleString('en-IN');
  const pad = (n) => String(n).padStart(2, '0');
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const fmtDate = (d) => `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  const fmtShort = (d) => {
    let h = d.getHours(); const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12;
    return `${d.getDate()} ${MONTHS[d.getMonth()]}, ${h}:${pad(d.getMinutes())}${ap}`;
  };
  const isoDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const dayStart = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ICON = {
    edit: '<svg viewBox="0 0 24 24"><path d="M4 20h4l10-10-4-4L4 16zm12-14 2-2 4 4-2 2z"/></svg>',
    info: '<svg viewBox="0 0 24 24"><path d="M11 7h2v2h-2zm0 4h2v6h-2zm1-9a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16z"/></svg>',
    bin: '<svg viewBox="0 0 24 24"><path d="M9 3h6l1 2h4v2H4V5h4zm-3 6h12l-1 12H7z"/></svg>',
    box: '<svg viewBox="0 0 24 24"><path d="m12 2 9 5v10l-9 5-9-5V7zm0 2.3L5.5 8 12 11.6 18.5 8zM5 9.7v6.1l6 3.4v-6.2zm14 0-6 3.3v6.2l6-3.4z"/></svg>',
    search: '<svg viewBox="0 0 24 24"><path d="M10 2a8 8 0 0 1 6.3 12.9l5.4 5.4-1.4 1.4-5.4-5.4A8 8 0 1 1 10 2zm0 2a6 6 0 1 0 0 12 6 6 0 0 0 0-12z"/></svg>',
    down: '<svg viewBox="0 0 24 24"><path d="M11 3h2v10l4-4 1.4 1.4L12 16.8l-6.4-6.4L7 9l4 4zM4 19h16v2H4z"/></svg>',
    receipt: '<svg viewBox="0 0 24 24"><path d="M5 2h14v20l-3-2-2 2-2-2-2 2-2-2-3 2zm3 5v2h8V7zm0 4v2h8v-2z"/></svg>',
    cash: '<svg viewBox="0 0 24 24" style="color:#8fd18e"><path d="M2 6h20v12H2zm2 2v8h16V8zm8 1a3 3 0 1 1 0 6 3 3 0 0 1 0-6z"/></svg>',
    cup: '<svg viewBox="0 0 24 24" style="color:#7fb5ff"><path d="M4 8h13v5a6 6 0 0 1-6 6H10a6 6 0 0 1-6-6zm13 1h1.5a2.5 2.5 0 0 1 0 5H17zM8 2l1 3M12 2l1 3"/></svg>',
    pin: '<svg viewBox="0 0 24 24" width="14" height="14"><path d="M12 2a7 7 0 0 1 7 7c0 5-7 13-7 13S5 14 5 9a7 7 0 0 1 7-7zm0 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"/></svg>',
  };

  // ------------------------------------------------------------------ sample data
  // Drink names and prices follow the real menu; descriptions are shortened.
  const SLOTS = [
    { id: 'A', label: 'Jar A', premix: 'Hot Chocolate',
      cold: { name: 'Chocolate milkshake', price: 85, color: '#7a4a2e', on: true, desc: 'Chocolate + Chill = perfect happiness in a cup. Thick, tasty and made to brighten your mood. NOTE: sugar already added, grab a sachet if you want it sweeter.' },
      hot: { name: 'Hot Chocolate', price: 75, color: '#5b3420', on: true, desc: 'Rich, velvety hot chocolate crafted for pure comfort. NOTE: sugar already added.' } },
    { id: 'B', label: 'Jar B', premix: 'Strawberry Smoothie',
      cold: { name: 'Strawberry Protein Milkshake', price: 89, color: '#e889a6', on: false, desc: 'Fresh, fruity and naturally satisfying. 7g protein in every serving, smooth, creamy and refreshing.' },
      hot: null },
    { id: 'C', label: 'Jar C', premix: 'Coffee',
      cold: { name: 'Cold Coffee', price: 89, color: '#a0703f', on: true, desc: 'Rich coffee swirled into a smooth, icy delight. A perfectly chilled indulgence. NOTE: sugar already added.' },
      hot: { name: 'Hot Coffee (Cappuccino)', price: 49, color: '#6d4a2f', on: true, desc: 'Expertly brewed from rich, aromatic coffee beans for a bold, smooth and warm experience.' } },
    { id: 'D', label: 'Jar D', premix: 'Lemon Tea',
      cold: { name: 'Iced Lemon Tea', price: 59, color: '#e8b54a', on: true, desc: 'A refreshing blend of tea and zesty lemon, served chilled for a crisp, tangy taste.' },
      hot: { name: 'Hot Lemon Tea', price: 45, color: '#c98a2b', on: true, desc: 'Warm, refreshing and full of citrus goodness, the perfect balance of tea and lemon.' } },
    { id: 'E', label: 'Jar E', premix: 'Whey Protein',
      cold: { name: '25g Whey Protein (Real Chocolate)', price: 119, color: '#4a2c1c', on: true, desc: 'High-quality protein for muscle recovery and growth. 25g protein per serving, 5.7g BCAAs, no thickeners, no preservatives.' },
      hot: null },
    { id: 'F', label: 'Jar F', premix: 'Lemon Tea',
      cold: { name: 'Peach and Apricot Iced Tea (New Arrival)', price: 66, color: '#f0904a', on: true, desc: 'A smooth iced tea infused with sweet, fruity peach and apricot. Light, delicious and served chilled.' },
      hot: { name: 'Lemon Tea', price: 0, color: '#d8a640', on: false, desc: 'Light, zesty and soothing, lemon tea refreshes the senses with a perfect citrusy twist.' } },
    { id: 'MA', label: 'Multi Slot A', multi: true, premix: '', cold: null, hot: null },
    { id: 'MB', label: 'Multi Slot B', multi: true, premix: '', cold: null, hot: null },
  ];
  const drinks = () => SLOTS.flatMap((s) => ['cold', 'hot'].filter((k) => s[k]).map((k) => ({ slot: s, kind: k, d: s[k] })));
  let priority = drinks().map((x) => x.d.name);

  // sample machines (not the real fleet)
  const MACHINES = [
    { id: 101, name: 'M101 BlendX Gym BVM6L', city: 'Vellore', locale: 'en', pin: '', ad: '', layout: { type: 'Image', color: '#ffffff' }, seen: 3 },
    { id: 102, name: 'M102 BlendX Campus BVM6L', city: 'Chennai', locale: 'en', pin: '', ad: '', layout: { type: 'Image', color: '#ffffff' }, seen: 6 },
    { id: 103, name: 'M103 BlendX Office BVM6L', city: 'Bengaluru', locale: 'en', pin: '', ad: '', layout: { type: 'Image', color: '#ffffff' }, seen: 2 },
  ];
  const ADS = ['No Video', 'BlendX promo — 15 sec (sample)', 'New flavour: Peach & Apricot (sample)', 'Gym offer banner (sample)'];
  const LANGS = { en: 'English', ta: 'தமிழ் (Tamil)', hi: 'हिन्दी (Hindi)' };

  // seeded random so the sample sales look the same on every visit
  let seed = 42;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const weights = { 'Cold Coffee': 9, 'Chocolate milkshake': 8, 'Iced Lemon Tea': 7, 'Hot Coffee (Cappuccino)': 8, 'Hot Chocolate': 5, '25g Whey Protein (Real Chocolate)': 6, 'Peach and Apricot Iced Tea (New Arrival)': 4, 'Hot Lemon Tea': 3 };
  const HOUR_W = [0, 0, 0, 0, 0, 1, 4, 6, 5, 3, 2, 2, 3, 3, 2, 2, 3, 6, 8, 9, 7, 5, 3, 1];
  const pick = (w) => { const t = Object.values(w).reduce((a, b) => a + b, 0); let r = rnd() * t; for (const [k, v] of Object.entries(w)) { if ((r -= v) < 0) return k; } return Object.keys(w)[0]; };
  const priceOf = (name) => drinks().find((x) => x.d.name === name)?.d.price ?? 0;

  const SALES = [];
  (function makeSales() {
    const today = dayStart(new Date());
    for (let back = 34; back >= 0; back--) {
      const day = new Date(today); day.setDate(day.getDate() - back);
      for (const m of MACHINES) {
        const n = 6 + Math.floor(rnd() * 9);
        for (let i = 0; i < n; i++) {
          let t;
          if (back === 0) {
            // today: spread over the last 10 hours so "Today" always has sample sales
            t = new Date(Date.now() - rnd() * 10 * 3600 * 1000);
          } else {
            const hour = Number(pick(Object.fromEntries(HOUR_W.map((w, h) => [h, w]))));
            t = new Date(day); t.setHours(hour, Math.floor(rnd() * 60));
          }
          if (t > new Date() || t < day) continue;
          const name = pick(weights);
          SALES.push({ name, price: priceOf(name), machine: m.id, time: t, id: 'O48' + String(Math.floor(rnd() * 1e11)).padStart(11, '0') });
        }
      }
    }
    SALES.sort((a, b) => b.time - a.time);
  })();
  const machineById = (id) => MACHINES.find((m) => m.id === Number(id));

  // ------------------------------------------------------------------ routing
  const state = { page: 'summary', machine: null };
  const view = $('#view');
  const chips = $('#chips');
  function go(page, machine) {
    state.page = page;
    if (machine !== undefined) state.machine = machine;
    document.body.classList.remove('menu');
    const homeSide = ['summary', 'sales'].includes(page);
    const sideKey = homeSide ? 'home' : ['support', 'access'].includes(page) ? page : 'machines';
    document.querySelectorAll('.side-link').forEach((b) => { if (b.dataset.go === sideKey) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    chips.innerHTML = homeSide
      ? `<button class="chip ${page === 'summary' ? 'on' : ''}" data-page="summary">SUMMARY</button><button class="chip ${page === 'sales' ? 'on' : ''}" data-page="sales">SALES</button>`
      : sideKey === 'machines' ? '<button class="chip on" data-page="machines">MACHINES</button>' : `<button class="chip on" data-page="${page}">${page.toUpperCase()}</button>`;
    stopLive();
    ({ summary: renderSummary, sales: renderSales, machines: renderMachines, machine: renderMachine, beverages: renderBeverages, support: renderSupport, access: renderAccess })[page]();
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
  }
  document.addEventListener('click', (e) => {
    const side = e.target.closest('.side-link');
    if (side) go(side.dataset.go === 'home' ? 'summary' : side.dataset.go);
    const chip = e.target.closest('.chip[data-page]');
    if (chip) go(chip.dataset.page);
  });
  $('#hamb').addEventListener('click', () => document.body.classList.toggle('menu'));
  $('#scrim').addEventListener('click', () => document.body.classList.remove('menu'));

  // ------------------------------------------------------------------ modal + toast
  const modal = $('#modal');
  function openModal(title, body, buttons) {
    $('#modal-title').textContent = title;
    $('#modal-body').innerHTML = body;
    const foot = $('#modal-foot');
    foot.innerHTML = '';
    for (const [label, cls, fn] of buttons) {
      const b = document.createElement('button');
      b.className = 'btn ' + cls; b.textContent = label;
      b.addEventListener('click', () => { if (fn() !== false) closeModal(); });
      foot.appendChild(b);
    }
    modal.hidden = false;
    $('#modal-body input, #modal-body select, #modal-body textarea, #modal-foot .btn')?.focus();
  }
  function closeModal() { modal.hidden = true; }
  modal.addEventListener('click', (e) => { if (e.target === modal || e.target.closest('[data-close]')) closeModal(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });
  let toastT;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 2600);
  }

  // ------------------------------------------------------------------ HOME › SUMMARY (+ live shakes illustration)
  let liveTimer = null;
  let summaryRange = 'today';
  function stopLive() { clearInterval(liveTimer); liveTimer = null; }
  function renderSummary() {
    const now = new Date();
    const today = dayStart(now);
    const wk = new Date(today); wk.setDate(wk.getDate() - 6);
    const mo = new Date(today.getFullYear(), today.getMonth(), 1);
    const from = { today, week: wk, month: mo }[summaryRange];
    const inRange = (f) => SALES.filter((s) => s.time >= f);
    const rows = inRange(from);
    const byProduct = {};
    for (const s of rows) byProduct[s.name] = (byProduct[s.name] || 0) + s.price;
    const byMachine = {};
    for (const s of rows) byMachine[s.machine] = (byMachine[s.machine] || 0) + s.price;
    const prodList = Object.entries(byProduct).sort((a, b) => b[1] - a[1]);
    const machList = MACHINES.map((m) => [m.name, byMachine[m.id] || 0]);
    const rangeLabel = { today: 'Today', week: 'Last 7 days', month: 'This month' }[summaryRange];

    view.innerHTML = `
      <section class="card">
        <div class="bev-head"><h2 style="margin:0">Shakes served <small>LIVE DEMO · SAMPLE NUMBERS</small></h2>
          <div class="range">${['today', 'week', 'month'].map((r) => `<button class="chip ${r === summaryRange ? 'on' : ''}" data-range="${r}">${{ today: 'Today', week: '7 days', month: 'Month' }[r]}</button>`).join('')}</div></div>
        <div class="counters">
          <div class="counter"><b data-count="${inRange(today).length}" id="c-today">0</b><span>Today</span></div>
          <div class="counter"><b data-count="${inRange(wk).length}" id="c-week">0</b><span>Last 7 days</span></div>
          <div class="counter"><b data-count="${inRange(mo).length}" id="c-month">0</b><span>This month</span></div>
        </div>
        <div class="cups" id="cups" aria-hidden="true"></div>
        <p class="ticker" id="ticker">Waiting for the next order…</p>
      </section>
      <section class="card">
        <h2>Machines <small>${rangeLabel.toUpperCase()}</small></h2>
        ${donut(machList, 'machines')}
        <div class="scroll"><table><thead><tr><th>Machine</th><th class="num">Sales</th></tr></thead><tbody>
          ${machList.map(([n, v]) => `<tr><td>${esc(n)}<small>${MACHINES.find((m) => m.name === n)?.city ?? ''}</small></td><td class="num">${rupee0(v)}</td></tr>`).join('')}
        </tbody></table></div>
        <p style="margin:14px 0 0"><button class="btn" data-page-btn="machines">View Machines</button></p>
      </section>
      <section class="card">
        <h2>Sales Summary <small>${rangeLabel.toUpperCase()}</small></h2>
        ${prodList.length ? donut(prodList, 'products') : '<p class="empty">No Data Available</p>'}
        <div class="scroll"><table><thead><tr><th>Product</th><th class="num">Sales</th></tr></thead><tbody>
          ${prodList.map(([n, v]) => `<tr><td>${esc(n)}</td><td class="num">${rupee0(v)}</td></tr>`).join('') || '<tr><td class="empty" colspan="2">No Data Available</td></tr>'}
        </tbody></table></div>
        <p style="margin:14px 0 0"><button class="btn" data-page-btn="sales">View Sales</button></p>
      </section>`;
    view.querySelectorAll('[data-page-btn]').forEach((b) => b.addEventListener('click', () => go(b.dataset.pageBtn)));
    view.querySelectorAll('[data-range]').forEach((b) => b.addEventListener('click', () => { summaryRange = b.dataset.range; stopLive(); renderSummary(); }));

    requestAnimationFrame(() => {
      view.querySelectorAll('[data-count]').forEach((el) => countUp(el, Number(el.dataset.count)));
      view.querySelectorAll('.donut circle[data-len]').forEach((c) => { c.style.strokeDasharray = `${c.dataset.len} ${DONUT_C}`; });
    });
    // cups that fill as sample orders come in
    const cups = $('#cups');
    const addCup = (color) => {
      const c = document.createElement('div'); c.className = 'cup'; c.innerHTML = `<i style="background:${color}"></i>`;
      cups.appendChild(c); if (cups.children.length > 12) cups.firstChild.remove();
      requestAnimationFrame(() => requestAnimationFrame(() => c.classList.add('full')));
    };
    for (const s of inRange(today).slice(0, 6).reverse()) addCup(colorOf(s.name));
    if (!reduce) {
      liveTimer = setInterval(() => {
        const name = pick(weights);
        const m = MACHINES[Math.floor(rnd() * MACHINES.length)];
        addCup(colorOf(name));
        $('#ticker').innerHTML = `New order: <b>${esc(name)}</b> · ${rupee0(priceOf(name))} · ${esc(m.name.split(' ')[0])} ${esc(m.city)}`;
        ['#c-today', '#c-week', '#c-month'].forEach((id) => { const e2 = $(id); if (e2) e2.textContent = String(Number(e2.textContent) + 1); });
      }, 3500);
    }
  }

  // donut chart (like the real dashboard): SVG ring segments + legend
  const PIE = ['#36a2eb', '#ff6384', '#ff9f40', '#ffcd56', '#4bc0c0', '#9966ff', '#c9cbcf', '#8fd18e', '#f78fb3'];
  const DONUT_C = 2 * Math.PI * 40;
  function donut(list, id) {
    const total = list.reduce((a, [, v]) => a + v, 0) || 1;
    let off = 0;
    const segs = list.map(([n, v], i) => {
      const len = (v / total) * DONUT_C;
      const s = `<circle cx="60" cy="60" r="40" fill="none" stroke="${PIE[i % PIE.length]}" stroke-width="22" data-len="${len.toFixed(2)}" style="stroke-dasharray:0 ${DONUT_C};stroke-dashoffset:${(-off).toFixed(2)}"><title>${esc(n)}: ${rupee0(v)} (${Math.round((v / total) * 100)}%)</title></circle>`;
      off += len;
      return s;
    }).join('');
    return `<div class="donut-wrap"><svg class="donut" viewBox="0 0 120 120" role="img" aria-label="${id} sales split"><g transform="rotate(-90 60 60)">${segs}</g>
        <text x="60" y="57" text-anchor="middle" class="d-total">${rupee0(Math.round(total))}</text><text x="60" y="71" text-anchor="middle" class="d-sub">total sales</text></svg>
      <ul class="legend">${list.map(([n, v], i) => `<li><i style="background:${PIE[i % PIE.length]}"></i>${esc(n)} <b>${Math.round((v / total) * 100)}%</b></li>`).join('')}</ul></div>`;
  }
  function colorOf(name) { return drinks().find((x) => x.d.name === name)?.d.color || '#a0703f'; }

  // ------------------------------------------------------------------ SUPPORT + ACCESS
  function renderSupport() {
    view.innerHTML = `
      <section class="card">
        <h2>Support</h2>
        <p style="color:var(--muted);margin-top:0">Raise a ticket for any machine. In South India, BlendX Automations handles service visits and warranty claims.</p>
        <div class="settings">
          <div class="setting"><h4>Raise a ticket</h4><p>Pick the machine and describe the problem.</p>
            <div style="display:flex;flex-direction:column;gap:8px">
              <select id="t-m">${MACHINES.map((m) => `<option>${esc(m.name)}</option>`).join('')}</select>
              <select id="t-k"><option>Drink not dispensing</option><option>Cup not dropping</option><option>Payment / QR issue</option><option>Screen not responding</option><option>Refill / premix query</option><option>Other</option></select>
              <textarea id="t-d" rows="3" placeholder="Describe the problem"></textarea>
              <button class="btn update" id="t-send" style="align-self:flex-start">Submit ticket</button>
            </div></div>
          <div class="setting"><h4>Contact BlendX support</h4><p>Vellore, Tamil Nadu · South India service</p>
            <div class="row"><a class="btn" href="https://wa.me/919150307120" target="_blank" rel="noopener">WhatsApp</a><a class="btn" href="tel:+919150307120">Call</a><a class="btn" href="mailto:contact@blendx.co.in">Email</a></div></div>
        </div>
        <h2 style="margin-top:20px;font-size:18px">Recent tickets</h2>
        <div class="scroll"><table><thead><tr><th>Ticket</th><th>Machine</th><th>Status</th></tr></thead><tbody id="t-rows"></tbody></table></div>
      </section>`;
    const draw = () => { $('#t-rows').innerHTML = TICKETS.map((t) => `<tr><td>${esc(t.k)}<small>${esc(t.d)}</small></td><td>${esc(t.m)}</td><td>${esc(t.s)}</td></tr>`).join(''); };
    $('#t-send').addEventListener('click', () => {
      TICKETS.unshift({ k: $('#t-k').value, m: $('#t-m').value, d: $('#t-d').value.trim() || 'No description', s: 'Open' });
      $('#t-d').value = ''; draw(); toast('Ticket submitted (demo)');
    });
    draw();
  }
  const TICKETS = [
    { k: 'Refill / premix query', m: MACHINES[0].name, d: 'Need Jar C coffee premix refill', s: 'Resolved' },
    { k: 'Cup not dropping', m: MACHINES[1].name, d: 'Cup stack jammed after refill', s: 'Resolved' },
  ];
  const USERS = [
    { n: 'BlendX Owner', r: 'Owner', a: 'All machines' },
    { n: 'Gym Manager (sample)', r: 'Manager', a: MACHINES[0].name },
    { n: 'Refill Staff (sample)', r: 'Staff', a: 'All machines' },
  ];
  function renderAccess() {
    view.innerHTML = `
      <section class="card">
        <div class="bev-head"><h2>Access</h2><button class="btn update" id="u-add">+ Add user</button></div>
        <p style="color:var(--muted);margin-top:0">Give partners and staff their own login and choose what they can see or change.</p>
        <div class="scroll"><table><thead><tr><th>User</th><th>Role</th><th>Machines</th><th></th></tr></thead><tbody id="u-rows"></tbody></table></div>
        <p style="color:var(--muted);font-size:13px;margin:12px 0 0">Owner: everything · Manager: sales and drinks for their machines · Staff: machine status and refills only.</p>
      </section>`;
    const draw = () => {
      $('#u-rows').innerHTML = USERS.map((u, i) => `<tr><td>${esc(u.n)}</td><td>${esc(u.r)}</td><td>${esc(u.a)}</td><td>${i ? `<button class="btn red" data-del="${i}" aria-label="Remove ${esc(u.n)}">${ICON.bin}<span class="hide-sm">Remove</span></button>` : ''}</td></tr>`).join('');
      $('#u-rows').querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => { USERS.splice(+b.dataset.del, 1); draw(); toast('User removed'); }));
    };
    $('#u-add').addEventListener('click', () => openModal('Add user', `
      <label>Name<input type="text" id="u-n" placeholder="e.g. Branch Manager" /></label>
      <div class="two"><label>Role<select id="u-r"><option>Manager</option><option>Staff</option><option>Owner</option></select></label>
      <label>Machines<select id="u-a"><option>All machines</option>${MACHINES.map((m) => `<option>${esc(m.name)}</option>`).join('')}</select></label></div>`,
      [['Add', 'update', () => { const n = $('#u-n').value.trim(); if (!n) { toast('Please enter a name'); return false; } USERS.push({ n, r: $('#u-r').value, a: $('#u-a').value }); draw(); toast('User added (demo)'); }], ['Cancel', 'red', () => {}]]));
    draw();
  }

  function countUp(el, to) {
    if (reduce) { el.textContent = to; return; }
    const t0 = performance.now();
    const step = (t) => { const k = Math.min((t - t0) / 1200, 1); el.textContent = String(Math.round(to * (1 - (1 - k) ** 3))); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }

  // ------------------------------------------------------------------ HOME › SALES
  const salesFilter = { machine: 'all', from: null, to: null };
  function renderSales() {
    const today = dayStart(new Date());
    if (!salesFilter.from) { salesFilter.from = new Date(today.getFullYear(), today.getMonth(), 1); salesFilter.to = today; }
    view.innerHTML = `
      <section class="card">
        <h2>Recent Sales</h2>
        <div class="stats">
          <div class="stat">${ICON.cash}<div><b id="s-amt">—</b><span>Total Amount</span></div></div>
          <div class="stat">${ICON.cup}<div><b id="s-cnt">—</b><span>Total Drinks</span></div></div>
        </div>
        <div class="filters">
          <label>Machine:<select id="f-m"><option value="all">All Machines</option>${MACHINES.map((m) => `<option value="${m.id}">${esc(m.name)}</option>`).join('')}</select></label>
          <label>From:<input type="date" id="f-from" value="${isoDay(salesFilter.from)}" /></label>
          <label>To:<input type="date" id="f-to" value="${isoDay(salesFilter.to)}" /></label>
          <button class="btn" id="f-show">${ICON.search}Show</button>
          <button class="btn" id="f-dl">${ICON.down}Download</button>
        </div>
        <div class="scroll"><table><thead><tr><th>Product</th><th></th><th></th><th></th><th></th></tr></thead><tbody id="s-rows"></tbody></table></div>
      </section>`;
    $('#f-m').value = salesFilter.machine;
    const apply = () => {
      salesFilter.machine = $('#f-m').value;
      const f = $('#f-from').value, t = $('#f-to').value;
      if (f) salesFilter.from = new Date(f + 'T00:00');
      if (t) salesFilter.to = new Date(t + 'T00:00');
      fill();
    };
    $('#f-show').addEventListener('click', apply);
    $('#f-dl').addEventListener('click', () => {
      const rows = filtered();
      const csv = ['Product,Machine,Price,Transaction ID,Date'].concat(rows.map((s) => [s.name, machineById(s.machine).name, s.price, s.id, s.time.toISOString()].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))).join('\n');
      try {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
        a.download = 'sales-sample.csv'; a.click();
        toast('Sales downloaded as a spreadsheet (sample data)');
      } catch { toast('Download is not available here'); }
    });
    fill();
  }
  function filtered() {
    const end = new Date(salesFilter.to); end.setDate(end.getDate() + 1);
    return SALES.filter((s) => s.time >= salesFilter.from && s.time < end && (salesFilter.machine === 'all' || s.machine === Number(salesFilter.machine)));
  }
  function fill() {
    const rows = filtered();
    $('#s-amt').textContent = rupee(rows.reduce((a, s) => a + s.price, 0));
    $('#s-cnt').textContent = rows.length;
    $('#s-rows').innerHTML = rows.slice(0, 60).map((s, i) => `<tr>
      <td>${esc(s.name)}<small>${esc(machineById(s.machine).name)}</small></td><td>${rupee0(s.price)}</td><td>${s.id}</td><td>${fmtShort(s.time)}</td>
      <td><button class="btn" data-rc="${i}">${ICON.receipt}Receipt</button></td></tr>`).join('') || '<tr><td class="empty" colspan="5">No Data Available</td></tr>';
    $('#s-rows').querySelectorAll('[data-rc]').forEach((b) => b.addEventListener('click', () => {
      const s = rows[Number(b.dataset.rc)];
      openModal('Receipt', `<div class="receipt">BlendX Automations<br>${esc(machineById(s.machine).name)} · ${esc(machineById(s.machine).city)}<br>──────────────────<br>${esc(s.name)}<br>Amount: ${rupee(s.price)}<br>Paid via: PAYTM (UPI)<br>Txn ID: ${s.id}<br>Date: ${fmtShort(s.time)}<br>──────────────────<br>Sample receipt · demo data</div>`, [['Close', 'ghost', () => {}]]);
    }));
  }

  // ------------------------------------------------------------------ MANAGE › MACHINES
  let search = '';
  function renderMachines() {
    view.innerHTML = `
      <section class="card">
        <div class="filters" style="justify-content:space-between;align-items:center">
          <h2 style="margin:0">Machines</h2>
          <div style="display:flex;gap:10px;flex-wrap:wrap"><input type="text" id="m-q" placeholder="Search machine..." value="${esc(search)}" /><select><option>All Accounts</option><option>EazyVend</option></select></div>
        </div>
        <div class="mgrid" id="m-grid"></div>
      </section>`;
    const draw = () => {
      const q = search.toLowerCase();
      $('#m-grid').innerHTML = MACHINES.filter((m) => (m.name + m.city).toLowerCase().includes(q)).map((m) => `
        <button class="mcard" data-m="${m.id}">
          <span class="tag">EazyVend</span>
          <h3>${esc(m.name)}</h3>
          <p>${ICON.pin} (${esc(m.city)})</p>
          <p>BlendX / PAYTM</p>
          <span class="mfoot"><span>Last Active ${m.seen}s ago</span><span>✔ O.K.</span><span>ANDROID</span></span>
        </button>`).join('') || '<p class="empty">No machines found</p>';
      $('#m-grid').querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => go('machine', Number(b.dataset.m))));
    };
    $('#m-q').addEventListener('input', (e) => { search = e.target.value; draw(); });
    draw();
  }

  // ------------------------------------------------------------------ MANAGE › MACHINE DETAIL
  const mSales = { from: null, to: null };
  function renderMachine() {
    const m = machineById(state.machine) || MACHINES[0];
    const today = dayStart(new Date());
    if (!mSales.from) { mSales.to = today; mSales.from = new Date(today); mSales.from.setDate(today.getDate() - 7); }
    view.innerHTML = `
      <section class="card mhead">
        <h2>${esc(m.name)}</h2>
        <p class="meta">Machine ID: ${m.id} · POS: · ${ICON.pin} ${esc(m.city)}</p>
        <div class="pills"><span class="pill">⏻ Active</span><span class="pill">Last Active ${m.seen}s ago</span><span class="pill">PAYTM</span></div>
        <div class="kv">
          <div><span>Account</span><span class="tag">EazyVend</span></div>
          <div><span>Payment Provider</span>BlendX</div>
          <div><span>Locale</span>${esc(m.locale)}</div>
          <div><span>Water Level</span>NA</div>
        </div>
      </section>
      <section class="card">
        <h2>⚙ App Settings</h2>
        <div class="settings">
          <div class="setting"><h4>Current Advertisement</h4><p>${m.ad ? esc(m.ad) : 'No Advertisement Configured'}</p><div class="row"><button class="btn" id="a-ad">${m.ad ? 'Change' : 'Add'}</button></div></div>
          <div class="setting"><h4>Application Settings</h4><p>Manage app running on machine</p><div class="row"><button class="btn" id="a-reload">Reload</button><button class="btn" id="a-layout">Layout</button></div></div>
          <div class="setting"><h4>Edit Locale</h4><p>Current: ${esc(m.locale)}</p><div class="row"><button class="btn" id="a-locale">Change</button></div></div>
          <div class="setting"><h4>Setup Beverages</h4><p>Configure products and pricing</p><div class="row"><button class="btn" id="a-bev">Open</button></div></div>
          <div class="setting"><h4>Edit Machine</h4><p>Update machine configuration</p><div class="row"><button class="btn" id="a-edit">Edit</button><button class="btn" id="a-pin">Set Pin</button></div></div>
        </div>
      </section>
      <section class="card">
        <h2>Sales</h2>
        <div class="filters"><label>From:<input type="date" id="ms-from" value="${isoDay(mSales.from)}" /></label><label>To:<input type="date" id="ms-to" value="${isoDay(mSales.to)}" /></label><button class="btn" id="ms-apply">Apply</button></div>
        <p id="ms-total" style="margin:0 0 12px"></p>
        <div class="bars" id="ms-bars"></div>
      </section>`;

    $('#a-ad').addEventListener('click', () => openModal('Select Advertisement', `<div class="two">
        <label>Video<select id="ad-sel">${ADS.map((a) => `<option ${a === (m.ad || 'No Video') ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select></label>
        <div class="upload">☁<br>Upload a video (MP4) to play on the machine screen between orders.<br><small>Demo: choose a sample from the list</small></div></div>`,
      [['Set Advertisement', 'update', () => { const v = $('#ad-sel').value; m.ad = v === 'No Video' ? '' : v; toast(m.ad ? 'Advertisement set on ' + m.name.split(' ')[0] : 'Advertisement removed'); renderMachine(); }], ['Cancel', 'red', () => {}]]));
    $('#a-reload').addEventListener('click', () => openModal('Reload App in machine ?', '<p style="margin:0">Reload App in machine ?</p>',
      [['Yes', 'update', () => toast('Reload sent: the machine app restarts in a few seconds (demo)')], ['Cancel', '', () => {}]]));
    $('#a-layout').addEventListener('click', () => {
      openModal('Edit Layout', `<div class="two">
          <label>Background Type<select id="ly-type"><option ${m.layout.type === 'Image' ? 'selected' : ''}>Image</option><option ${m.layout.type === 'Color' ? 'selected' : ''}>Color</option></select>
          <span id="ly-color-wrap" ${m.layout.type === 'Color' ? '' : 'hidden'}>Colour <input type="color" id="ly-color" value="${m.layout.color}" /></span></label>
          <div><b style="font-weight:500">Background Image</b><div class="bgpreview" id="ly-prev" style="margin-top:6px">Background of the machine screen</div></div></div>`,
        [['Update', 'update', () => { m.layout = { type: $('#ly-type').value, color: $('#ly-color').value }; toast('Layout updated on the machine screen (demo)'); }], ['Cancel', 'red', () => {}]]);
      const prev = () => {
        const isColor = $('#ly-type').value === 'Color';
        $('#ly-color-wrap').hidden = !isColor;
        $('#ly-prev').style.background = isColor ? $('#ly-color').value : 'linear-gradient(135deg,#fff,#e9e9ee 40%,#fff 60%,#dfe0e6)';
      };
      $('#ly-type').addEventListener('change', prev); $('#ly-color').addEventListener('input', prev); prev();
    });
    $('#a-locale').addEventListener('click', () => openModal('Edit Language', `<label>Language<select id="lg">${Object.entries(LANGS).map(([k, v]) => `<option value="${k}" ${k === m.locale ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label><p style="margin:0;color:var(--muted)">The language customers see on the machine screen.</p>`,
      [['Update', 'update', () => { m.locale = $('#lg').value; toast('Machine language set to ' + LANGS[m.locale]); renderMachine(); }], ['Cancel', 'red', () => {}]]));
    $('#a-bev').addEventListener('click', () => go('beverages'));
    $('#a-edit').addEventListener('click', () => openModal('Edit Machine', `<label>Machine name<input type="text" id="em-n" value="${esc(m.name)}" /></label><label>Location<input type="text" id="em-c" value="${esc(m.city)}" /></label>`,
      [['Update', 'update', () => { const n = $('#em-n').value.trim(), c = $('#em-c').value.trim(); if (!n || !c) { toast('Name and location are required'); return false; } m.name = n; m.city = c; toast('Machine updated'); renderMachine(); }], ['Cancel', 'red', () => {}]]));
    $('#a-pin').addEventListener('click', () => openModal('Set Pin', `<label>New 4-digit service PIN<input type="password" inputmode="numeric" maxlength="4" id="pin" placeholder="••••" /></label><p style="margin:0;color:var(--muted)">Staff enter this PIN on the machine to open service settings.</p>`,
      [['Update', 'update', () => { const p = $('#pin').value; if (!/^\d{4}$/.test(p)) { toast('Enter exactly 4 digits'); return false; } m.pin = p; toast('PIN updated (demo)'); }], ['Cancel', 'red', () => {}]]));

    const drawSales = () => {
      const end = new Date(mSales.to); end.setDate(end.getDate() + 1);
      const rows = SALES.filter((s) => s.machine === m.id && s.time >= mSales.from && s.time < end);
      const per = {};
      for (const s of rows) { per[s.name] = per[s.name] || { c: 0, p: s.price }; per[s.name].c++; }
      const list = Object.entries(per);
      const max = Math.max(...list.map(([, v]) => v.c * v.p), 1);
      $('#ms-total').textContent = `Total Sales : ${rupee0(rows.reduce((a, s) => a + s.price, 0))} / ${rows.length}`;
      $('#ms-bars').innerHTML = list.map(([n, v]) => `<div class="row"><div><b>${esc(n)}</b><small>Count: ${v.c} | Price: ${rupee0(v.p)} | Total: ${rupee(v.c * v.p)}</small></div><div class="track"><div class="fill" data-w="${(v.c * v.p / max) * 100}"></div></div></div>`).join('') || '<p class="empty">No Data Available</p>';
      requestAnimationFrame(() => $('#ms-bars').querySelectorAll('.fill').forEach((f) => { f.style.width = f.dataset.w + '%'; }));
    };
    $('#ms-apply').addEventListener('click', () => {
      const f = $('#ms-from').value, t = $('#ms-to').value;
      if (f) mSales.from = new Date(f + 'T00:00'); if (t) mSales.to = new Date(t + 'T00:00');
      drawSales();
    });
    drawSales();
  }

  // ------------------------------------------------------------------ MANAGE › BEVERAGES
  function renderBeverages() {
    view.innerHTML = `
      <section class="card">
        <div class="bev-head"><h2>Beverages</h2><button class="btn" id="b-prio">${ICON.box}Display Priority</button></div>
        <div class="bev-layout">
          <div class="jars" id="jars"></div>
          <aside class="preview" aria-label="Customer screen preview"><h4>Customer screen</h4><p>Updates live as you change drinks and prices.</p><div class="pv-grid" id="pv"></div></aside>
        </div>
      </section>`;
    drawJars(); drawPreview();
    $('#b-prio').addEventListener('click', openPriority);
  }
  function drawJars() {
    $('#jars').innerHTML = SLOTS.map((s) => `
      <div class="jar">
        <div class="jar-head"><span class="jar-tag">${s.multi ? '⋮' : '•'} ${esc(s.label)}</span><span class="jar-name">${s.premix ? '▢ ' + esc(s.premix) : ''}</span><button class="btn" data-premix="${s.id}">${ICON.box}Edit Premix</button></div>
        <div class="pair">${['cold', 'hot'].map((k) => slotHTML(s, k)).join('')}</div>
      </div>`).join('');
    const J = $('#jars');
    J.querySelectorAll('[data-premix]').forEach((b) => b.addEventListener('click', () => editPremix(b.dataset.premix)));
    J.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => {
      const [act, id, k] = b.dataset.act.split(':');
      const s = SLOTS.find((x) => x.id === id);
      ({ toggle: () => { s[k].on = !s[k].on; toast(`${s[k].name} is now ${s[k].on ? 'ON' : 'OFF'} on the machine`); refresh(s[k].name); },
        edit: () => editDrink(s, k), details: () => detailsDrink(s[k]), remove: () => removeDrink(s, k), add: () => editDrink(s, k, true) })[act]();
    }));
  }
  function slotHTML(s, k) {
    const d = s[k];
    const head = `<div class="kind">${k === 'cold' ? '✻ COLD' : '♨ HOT'}</div>`;
    if (!d) return `<div class="slot ${k}">${head}<div class="none">⊖ No Beverage<button class="btn" data-act="add:${s.id}:${k}">+ Add beverage</button></div></div>`;
    return `<div class="slot ${k}">${head}
      <div class="drink ${d.on ? '' : 'off'}">
        <div class="thumb"><i style="background:${d.color}"></i></div>
        <div><div class="dname"><span>${esc(d.name)}</span><button class="switch" role="switch" aria-checked="${d.on}" aria-label="Show ${esc(d.name)} on the machine" data-act="toggle:${s.id}:${k}"></button></div>
        <div class="price">${rupee0(d.price)}</div><p class="desc">${esc(d.desc)}</p></div>
      </div>
      <div class="actions"><button class="btn" data-act="edit:${s.id}:${k}">${ICON.edit}Edit</button><button class="btn" data-act="details:${s.id}:${k}">${ICON.info}Details</button><button class="btn red" data-act="remove:${s.id}:${k}">${ICON.bin}Remove</button></div>
    </div>`;
  }
  function drawPreview(flash) {
    const all = drinks().filter((x) => x.d.on);
    all.sort((a, b) => priority.indexOf(a.d.name) - priority.indexOf(b.d.name));
    $('#pv').innerHTML = all.map((x) => `<div class="pv ${x.d.name === flash ? 'flash' : ''}"><i style="background:${x.d.color}"></i><b>${esc(x.d.name)}</b>${x.kind === 'hot' ? 'Hot' : 'Cold'} · <span>${rupee0(x.d.price)}</span></div>`).join('') || '<p>No drinks switched on</p>';
  }
  function refresh(flash) { drawJars(); drawPreview(flash); }
  function editDrink(s, k, isNew) {
    const d = s[k] || { name: '', price: 0, desc: '', color: '#a0703f', on: true };
    openModal(isNew ? `Add ${k} beverage · ${s.label}` : 'Edit Beverage', `
      <label>Name<input type="text" id="ed-n" value="${esc(d.name)}" placeholder="e.g. Banana Protein Shake" /></label>
      <div class="two"><label>Price (₹)<input type="number" id="ed-p" min="0" step="1" value="${d.price}" /></label><label>Drink colour (picture)<input type="color" id="ed-c" value="${d.color}" /></label></div>
      <label>Description shown to customers<textarea id="ed-d" rows="4">${esc(d.desc)}</textarea></label>`,
      [['Update', 'update', () => {
        const name = $('#ed-n').value.trim(); const price = Math.max(0, Math.round(Number($('#ed-p').value) || 0));
        if (!name) { toast('Please enter a name'); return false; }
        const old = d.name;
        s[k] = { ...d, name, price, color: $('#ed-c').value, desc: $('#ed-d').value.trim() };
        const i = priority.indexOf(old); if (i >= 0) priority[i] = name; else priority.push(name);
        toast(isNew ? `${name} added to ${s.label}` : `${name} updated: ${rupee0(price)}`);
        refresh(name);
      }], ['Cancel', 'red', () => {}]]);
  }
  function detailsDrink(d) {
    openModal('Beverage Details', `<div class="drink"><div class="thumb"><i style="background:${d.color}"></i></div><div><b>${esc(d.name)}</b><p class="price">${rupee0(d.price)} · ${d.on ? 'Shown on machine' : 'Hidden'}</p><p class="desc">${esc(d.desc)}</p></div></div>`, [['Close', 'ghost', () => {}]]);
  }
  function removeDrink(s, k) {
    const d = s[k];
    openModal('Remove beverage?', `<p style="margin:0">Remove <b>${esc(d.name)}</b> from ${esc(s.label)}? It will disappear from the machine menu.</p>`,
      [['Remove', 'red', () => { s[k] = null; priority = priority.filter((n) => n !== d.name); toast(`${d.name} removed`); refresh(); }], ['Cancel', '', () => {}]]);
  }
  function editPremix(id) {
    const s = SLOTS.find((x) => x.id === id);
    openModal(`Edit Premix · ${s.label}`, `<label>Premix in this jar<input type="text" id="pm" value="${esc(s.premix)}" placeholder="e.g. Coffee" /></label><p style="margin:0;color:var(--muted)">The powder loaded in this canister. Its cold and hot drinks use this premix.</p>`,
      [['Update', 'update', () => { s.premix = $('#pm').value.trim(); toast('Premix updated'); refresh(); }], ['Cancel', 'red', () => {}]]);
  }
  function openPriority() {
    let order = priority.filter((n) => drinks().some((x) => x.d.name === n));
    const tile = (n, i) => { const x = drinks().find((y) => y.d.name === n); return `<div class="ptile ${x.d.on ? '' : 'off'}" draggable="true" data-i="${i}"><i style="background:${x.d.color}"></i><div><b>${esc(n)}</b><small>${rupee0(x.d.price)}</small></div><div class="mv"><button data-up="${i}" aria-label="Move up">▲</button><button data-dn="${i}" aria-label="Move down">▼</button></div></div>`; };
    openModal('Edit Beverages Priority', '<p style="margin:0;color:var(--muted)">Drag the tiles (or use the arrows) to set the order drinks appear on the machine screen.</p><div class="prio" id="prio"></div>',
      [['Update', 'update', () => { priority = order; toast('Display priority updated'); drawPreview(); }], ['Cancel', 'red', () => {}]]);
    const box = $('#prio');
    let from = null;
    const draw = () => {
      box.innerHTML = order.map(tile).join('');
      box.querySelectorAll('[data-up]').forEach((b) => b.addEventListener('click', () => { const i = +b.dataset.up; if (i > 0) { [order[i - 1], order[i]] = [order[i], order[i - 1]]; draw(); } }));
      box.querySelectorAll('[data-dn]').forEach((b) => b.addEventListener('click', () => { const i = +b.dataset.dn; if (i < order.length - 1) { [order[i + 1], order[i]] = [order[i], order[i + 1]]; draw(); } }));
      box.querySelectorAll('.ptile').forEach((t) => {
        t.addEventListener('dragstart', () => { from = +t.dataset.i; t.classList.add('drag'); });
        t.addEventListener('dragend', () => t.classList.remove('drag'));
        t.addEventListener('dragover', (e) => e.preventDefault());
        t.addEventListener('drop', (e) => { e.preventDefault(); const to = +t.dataset.i; if (from === null || from === to) return; const [m] = order.splice(from, 1); order.splice(to, 0, m); from = null; draw(); });
      });
    };
    draw();
  }

  // start: allow deep links like dashboard.html#machines
  const startPage = { '#sales': 'sales', '#machines': 'machines', '#beverages': 'beverages', '#support': 'support', '#access': 'access' }[location.hash] || 'summary';
  go(startPage, MACHINES[0].id);
})();
