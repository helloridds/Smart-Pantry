/* =========================================================
   SmartPantry – App logic (vanilla JavaScript)
   Data is saved in the browser's localStorage.
   ========================================================= */
'use strict';

/* ---------- Constants ---------- */
const STORE_KEY = 'smartpantry_v1';
const SOON_DAYS = 3; // items expiring within this many days are "soon"

const CATEGORIES = ['Dairy', 'Vegetables', 'Fruits', 'Meat & Fish', 'Grains & Pulses', 'Bakery', 'Snacks', 'Beverages', 'Spices & Oils', 'Other'];
const CAT_EMOJI = {
  'Dairy': '🥛', 'Vegetables': '🥕', 'Fruits': '🍎', 'Meat & Fish': '🍗', 'Grains & Pulses': '🌾',
  'Bakery': '🍞', 'Snacks': '🍪', 'Beverages': '🧃', 'Spices & Oils': '🧂', 'Other': '🛍️'
};
const UNITS = ['pcs', 'kg', 'g', 'L', 'ml', 'pack'];

const RECIPES = [
  { name: 'Veg Fried Rice', emoji: '🍚', time: 25, ingredients: ['rice', 'carrot', 'onion', 'capsicum', 'garlic'],
    steps: ['Boil rice and let it cool.', 'Sauté garlic, onion, carrot and capsicum on high heat.', 'Add rice, soy sauce and salt; toss for 3 minutes.'] },
  { name: 'Paneer Bhurji', emoji: '🧀', time: 20, ingredients: ['paneer', 'onion', 'tomato', 'chilli', 'turmeric'],
    steps: ['Sauté onion and chilli until golden.', 'Add tomato and turmeric; cook till soft.', 'Crumble in paneer, season and cook for 3 minutes.'] },
  { name: 'Masala Omelette', emoji: '🍳', time: 10, ingredients: ['egg', 'onion', 'tomato', 'chilli', 'butter'],
    steps: ['Beat eggs with chopped onion, tomato and chilli.', 'Melt butter in a pan.', 'Pour in the mixture and cook both sides.'] },
  { name: 'Tomato Pasta', emoji: '🍝', time: 25, ingredients: ['pasta', 'tomato', 'garlic', 'onion', 'cheese'],
    steps: ['Boil pasta until al dente.', 'Cook garlic, onion and tomato into a sauce.', 'Toss pasta in sauce and top with cheese.'] },
  { name: 'Veg Sandwich', emoji: '🥪', time: 10, ingredients: ['bread', 'tomato', 'cucumber', 'butter', 'cheese'],
    steps: ['Butter the bread slices.', 'Layer tomato, cucumber and cheese.', 'Grill or serve fresh.'] },
  { name: 'Dal Tadka', emoji: '🍲', time: 35, ingredients: ['dal', 'onion', 'tomato', 'garlic', 'turmeric'],
    steps: ['Pressure cook dal with turmeric and salt.', 'Fry garlic, onion and tomato in ghee or oil.', 'Mix the tadka into the dal and simmer.'] },
  { name: 'Aloo Sabzi', emoji: '🥔', time: 30, ingredients: ['potato', 'onion', 'tomato', 'turmeric'],
    steps: ['Boil and cube the potatoes.', 'Cook onion, tomato and turmeric into a masala.', 'Add potatoes and simmer for 5 minutes.'] },
  { name: 'Banana Milkshake', emoji: '🥤', time: 5, ingredients: ['banana', 'milk', 'sugar'],
    steps: ['Add chopped bananas, chilled milk and sugar to a blender.', 'Blend until smooth.', 'Serve cold.'] },
  { name: 'Veg Pulao', emoji: '🍛', time: 30, ingredients: ['rice', 'peas', 'carrot', 'onion', 'ghee'],
    steps: ['Fry onion in ghee with whole spices.', 'Add vegetables and washed rice.', 'Add water, cover and cook until fluffy.'] },
  { name: 'Cheese Toast', emoji: '🧀', time: 8, ingredients: ['bread', 'cheese', 'butter'],
    steps: ['Butter the bread.', 'Top with grated cheese.', 'Toast until golden and melted.'] },
  { name: 'Chicken Curry', emoji: '🍗', time: 45, ingredients: ['chicken', 'onion', 'tomato', 'garlic', 'ginger'],
    steps: ['Fry onion, ginger and garlic until brown.', 'Add tomato and spices; cook to a thick masala.', 'Add chicken and water; simmer until tender.'] },
  { name: 'Fruit & Yogurt Bowl', emoji: '🥣', time: 5, ingredients: ['yogurt', 'banana', 'apple'],
    steps: ['Chop the fruit.', 'Spoon yogurt into a bowl.', 'Top with fruit and enjoy.'] }
];

/* ---------- Small helpers ---------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const round2 = n => Math.round(n * 100) / 100;

function localISO(d = new Date()) {
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
function addDays(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return localISO(d);
}
function parseISO(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}
function daysUntil(iso) {
  if (!iso) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((parseISO(iso) - today) / 86400000);
}
function fmtDate(iso) {
  return parseISO(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}
const monthKey = iso => iso.slice(0, 7);
const currentMonth = () => monthKey(localISO());

function expiryStatus(item) {
  const d = daysUntil(item.expiry);
  if (d === null) return { cls: 'none', label: 'No expiry date', days: null };
  if (d < 0) return { cls: 'expired', label: `Expired ${-d} day${-d > 1 ? 's' : ''} ago`, days: d };
  if (d === 0) return { cls: 'soon', label: 'Expires today', days: d };
  if (d <= SOON_DAYS) return { cls: 'soon', label: `${d} day${d > 1 ? 's' : ''} left`, days: d };
  return { cls: 'ok', label: `${d} days left`, days: d };
}

/* ---------- State ---------- */
const defaultState = () => ({
  items: [], shopping: [], spending: [], waste: [],
  consumed: 0, budget: 5000, demoDismissed: false
});

function loadState() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    return raw ? { ...defaultState(), ...JSON.parse(raw) } : defaultState();
  } catch (e) {
    return defaultState();
  }
}
let state = loadState();
let currentView = 'dashboard';
let editingId = null;
let pendingShopId = null;

function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* storage full / blocked */ }
  renderAll();
}

/* ---------- Toasts ---------- */
function toast(msg) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  $('#toasts').appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

/* =========================================================
   NAVIGATION
   ========================================================= */
function showView(name) {
  currentView = name;
  $$('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + name));
  $$('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.view === name));
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* =========================================================
   PANTRY LOGIC
   ========================================================= */
function openItemDialog(item = null, prefill = {}) {
  editingId = item ? item.id : null;
  $('#dialogTitle').textContent = item ? 'Edit item' : 'Add item';
  $('#dialogSave').textContent = item ? 'Save changes' : 'Save item';
  const d = item || prefill;
  $('#fName').value = d.name || '';
  $('#fCategory').value = d.category || CATEGORIES[0];
  $('#fExpiry').value = d.expiry || '';
  $('#fQty').value = d.qty ?? 1;
  $('#fUnit').value = d.unit || 'pcs';
  $('#fPrice').value = d.price ?? 0;
  $('#itemDialog').showModal();
  $('#fName').focus();
}

function saveItemFromForm(e) {
  e.preventDefault();
  const data = {
    name: $('#fName').value.trim(),
    category: $('#fCategory').value,
    expiry: $('#fExpiry').value,
    qty: round2(parseFloat($('#fQty').value)),
    unit: $('#fUnit').value,
    price: round2(parseFloat($('#fPrice').value) || 0)
  };
  if (!data.name || !(data.qty > 0)) return;

  if (editingId) {
    const it = state.items.find(i => i.id === editingId);
    Object.assign(it, data);
    toast(`${data.name} updated`);
  } else {
    state.items.push({ id: uid(), added: Date.now(), ...data });
    if (data.price > 0) {
      state.spending.push({ id: uid(), name: data.name, amount: round2(data.price * data.qty), date: localISO() });
    }
    if (pendingShopId) state.shopping = state.shopping.filter(s => s.id !== pendingShopId);
    toast(`${data.name} added to pantry`);
  }
  $('#itemDialog').close();
  save();
}

function stepFor(unit) {
  return unit === 'pcs' || unit === 'pack' ? 1 : (unit === 'kg' || unit === 'L') ? 0.5 : 100;
}

function changeQty(id, delta) {
  const it = state.items.find(i => i.id === id);
  if (!it) return;
  it.qty = round2(it.qty + delta * stepFor(it.unit));
  if (it.qty <= 0) {
    state.items = state.items.filter(i => i.id !== id);
    state.consumed++;
    const added = addToShopping(it.name, 1);
    toast(added ? `${it.name} finished – added to shopping list` : `${it.name} finished`);
  }
  save();
}

function wasteItem(id) {
  const it = state.items.find(i => i.id === id);
  if (!it) return;
  const expired = daysUntil(it.expiry) !== null && daysUntil(it.expiry) < 0;
  state.waste.push({
    id: uid(), name: it.name, qty: it.qty, unit: it.unit,
    cost: round2(it.price * it.qty), date: localISO(),
    reason: expired ? 'Expired' : 'Discarded'
  });
  state.items = state.items.filter(i => i.id !== id);
  toast(`${it.name} logged as food waste`);
  save();
}

function deleteItem(id) {
  const it = state.items.find(i => i.id === id);
  if (!it || !confirm(`Remove "${it.name}" from your pantry?`)) return;
  state.items = state.items.filter(i => i.id !== id);
  save();
}

function addToShopping(name, qty = 1) {
  const exists = state.shopping.some(s => s.name.toLowerCase() === name.toLowerCase());
  if (exists) return false;
  state.shopping.push({ id: uid(), name, qty, done: false });
  return true;
}

/* =========================================================
   RENDER: DASHBOARD
   ========================================================= */
function monthSpent(month = currentMonth()) {
  return state.spending.filter(s => monthKey(s.date) === month).reduce((t, s) => t + s.amount, 0);
}

function statCard(icon, label, value, cls = '') {
  return `<div class="stat"><div class="stat-icon ${cls}">${icon}</div><div><p>${label}</p><h3>${value}</h3></div></div>`;
}

function renderDashboard() {
  const expired = state.items.filter(i => expiryStatus(i).cls === 'expired');
  const soon = state.items.filter(i => expiryStatus(i).cls === 'soon');

  // Demo data prompt
  $('#demoBar').innerHTML = (!state.items.length && !state.demoDismissed)
    ? `<div class="alert info"><span>🛒 Your pantry is empty. Want to explore with sample data?</span>
         <span><button class="btn btn-primary" id="loadDemo">Load sample data</button></span></div>`
    : '';

  // Alert banner
  let banner = '';
  if (expired.length) {
    banner = `<div class="alert danger">🚨 ${expired.length} item${expired.length > 1 ? 's have' : ' has'} expired: ${expired.slice(0, 3).map(i => esc(i.name)).join(', ')}${expired.length > 3 ? '…' : ''}</div>`;
  } else if (soon.length) {
    banner = '';
  }
  if (soon.length) {
    banner += `<div class="alert warn">⏰ ${soon.length} item${soon.length > 1 ? 's' : ''} expiring within ${SOON_DAYS} days: ${soon.slice(0, 3).map(i => esc(i.name)).join(', ')}${soon.length > 3 ? '…' : ''}</div>`;
  }
  if (!expired.length && !soon.length && state.items.length) {
    banner = `<div class="alert good">✅ All good! Nothing is expiring soon.</div>`;
  }
  $('#alertBanner').innerHTML = banner;

  // Stats
  $('#stats').innerHTML =
    statCard('📦', 'Items in pantry', state.items.length) +
    statCard('⏰', 'Expiring soon', soon.length, 'soon') +
    statCard('🚨', 'Expired', expired.length, 'expired') +
    statCard('💰', 'Spent this month', money(monthSpent()), 'ok');

  // Attention list
  const attention = [...expired, ...soon].sort((a, b) => expiryStatus(a).days - expiryStatus(b).days).slice(0, 6);
  $('#attentionList').innerHTML = attention.length
    ? attention.map(i => {
        const st = expiryStatus(i);
        return `<div class="row-item">
          <div class="left"><span class="emoji">${CAT_EMOJI[i.category] || '🛍️'}</span>
            <div><strong>${esc(i.name)}</strong><span class="muted small">${i.qty} ${i.unit}</span></div></div>
          <span class="badge ${st.cls}">${st.label}</span></div>`;
      }).join('')
    : `<div class="empty">🎉 Nothing needs attention right now.</div>`;

  // Recipe ideas
  const recipes = getRecipeMatches().filter(r => r.pct > 0).slice(0, 3);
  $('#dashRecipes').innerHTML = recipes.length
    ? recipes.map(r => `<div class="row-item">
        <div class="left"><span class="emoji">${r.emoji}</span>
          <div><strong>${r.name}</strong><span class="muted small">${r.time} min · ${r.have.length}/${r.ingredients.length} ingredients</span></div></div>
        <span class="badge ${r.pct >= 80 ? 'ok' : r.pct >= 50 ? 'soon' : 'none'}">${r.pct}%</span></div>`).join('')
    : `<div class="empty">Add items to your pantry to get recipe ideas.</div>`;

  // Budget
  const spent = monthSpent();
  const pct = state.budget > 0 ? Math.min(100, Math.round(spent / state.budget * 100)) : 0;
  const cls = spent > state.budget ? 'over' : pct >= 80 ? 'warn' : '';
  $('#dashBudget').innerHTML = `
    <div class="progress ${cls}"><span style="width:${pct}%"></span></div>
    <div class="progress-meta"><span>${money(spent)} spent</span><span>Budget ${money(state.budget)}</span></div>`;
}

/* =========================================================
   RENDER: PANTRY
   ========================================================= */
function renderPantry() {
  const q = $('#searchInput').value.trim().toLowerCase();
  const cat = $('#categoryFilter').value;
  const sort = $('#sortSelect').value;

  let list = state.items.filter(i =>
    (!q || i.name.toLowerCase().includes(q)) && (cat === 'all' || i.category === cat));

  list.sort((a, b) => {
    if (sort === 'name') return a.name.localeCompare(b.name);
    if (sort === 'added') return b.added - a.added;
    const da = daysUntil(a.expiry), db = daysUntil(b.expiry);
    return (da ?? 99999) - (db ?? 99999);
  });

  $('#pantryGrid').innerHTML = list.length ? list.map(i => {
    const st = expiryStatus(i);
    return `<article class="item-card ${st.cls}">
      <div class="item-top">
        <div class="item-emoji">${CAT_EMOJI[i.category] || '🛍️'}</div>
        <div><h3>${esc(i.name)}</h3><p>${esc(i.category)}${i.price ? ' · ' + money(i.price) + '/' + i.unit : ''}</p></div>
      </div>
      <div class="item-mid">
        <div><span class="badge ${st.cls}">${st.label}</span>
          ${i.expiry ? `<div class="expiry-date">${fmtDate(i.expiry)}</div>` : ''}</div>
        <div class="stepper">
          <button data-action="dec" data-id="${i.id}" aria-label="Decrease">−</button>
          <span>${i.qty} ${i.unit}</span>
          <button data-action="inc" data-id="${i.id}" aria-label="Increase">+</button>
        </div>
      </div>
      <div class="item-actions">
        <button class="mini-btn" data-action="edit" data-id="${i.id}">✏️ Edit</button>
        <button class="mini-btn danger" data-action="waste" data-id="${i.id}">🗑️ Waste</button>
        <button class="mini-btn danger" data-action="del" data-id="${i.id}">✕</button>
      </div>
    </article>`;
  }).join('') : `<div class="card empty" style="grid-column:1/-1">No items found. Click <b>＋ Add Item</b> to get started.</div>`;

  // Nav badge
  const urgent = state.items.filter(i => ['expired', 'soon'].includes(expiryStatus(i).cls)).length;
  const badge = $('#navBadge');
  badge.hidden = urgent === 0;
  badge.textContent = urgent;
}

/* =========================================================
   RENDER: SHOPPING LIST
   ========================================================= */
function renderShopping() {
  const pending = state.shopping.filter(s => !s.done).length;
  $('#shopCount').textContent = pending;
  $('#shopList').innerHTML = state.shopping.length
    ? state.shopping.map(s => `<li class="${s.done ? 'done' : ''}">
        <input type="checkbox" data-action="toggle" data-id="${s.id}" ${s.done ? 'checked' : ''} aria-label="Bought ${esc(s.name)}" />
        <span class="name">${esc(s.name)} <span class="muted small">× ${s.qty}</span></span>
        <button class="mini-btn" style="flex:none" data-action="topantry" data-id="${s.id}">→ Pantry</button>
        <button class="icon-btn" data-action="remove" data-id="${s.id}" aria-label="Remove">✕</button>
      </li>`).join('')
    : `<li class="empty" style="display:block;width:100%">Your list is empty 🛒</li>`;
}

function generateShoppingList() {
  let added = 0;
  state.items.forEach(i => {
    const low = (i.unit === 'g' || i.unit === 'ml') ? i.qty <= 200 : i.qty <= 1;
    const expired = expiryStatus(i).cls === 'expired';
    if ((low || expired) && addToShopping(i.name, 1)) added++;
  });
  toast(added ? `${added} item${added > 1 ? 's' : ''} added to your list` : 'Nothing new to add – you are stocked up!');
  save();
}

/* =========================================================
   RENDER: SPENDING
   ========================================================= */
function renderSpending() {
  const spent = monthSpent();
  const left = state.budget - spent;
  const count = state.spending.filter(s => monthKey(s.date) === currentMonth()).length;

  $('#spendStats').innerHTML =
    statCard('💸', 'Spent this month', money(spent)) +
    statCard('🎯', 'Monthly budget', money(state.budget), 'soon') +
    statCard(left >= 0 ? '✅' : '⚠️', left >= 0 ? 'Remaining' : 'Over budget by', money(Math.abs(left)), left >= 0 ? 'ok' : 'expired') +
    statCard('🧾', 'Purchases this month', count);

  // Last 6 months chart
  const months = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({ key: localISO(d).slice(0, 7), label: d.toLocaleString('en-US', { month: 'short' }) });
  }
  const totals = months.map(m => monthSpent(m.key));
  const max = Math.max(...totals, 1);
  $('#spendChart').innerHTML = months.map((m, i) => `
    <div class="bar-col ${m.key === currentMonth() ? 'current' : ''}">
      <span class="bar-val">${totals[i] ? '₹' + Math.round(totals[i]).toLocaleString('en-IN') : ''}</span>
      <div class="bar" style="height:${Math.round(totals[i] / max * 150)}px"></div>
      <span class="bar-label">${m.label}</span>
    </div>`).join('');

  // Purchases list
  const list = state.spending.filter(s => monthKey(s.date) === currentMonth()).sort((a, b) => b.date.localeCompare(a.date));
  $('#spendList').innerHTML = list.length
    ? list.map(s => `<li><div class="grow"><strong>${esc(s.name)}</strong><span class="muted small">${fmtDate(s.date)}</span></div>
        <span class="amount">${money(s.amount)}</span>
        <button class="icon-btn" data-action="delspend" data-id="${s.id}" aria-label="Delete">✕</button></li>`).join('')
    : `<li class="empty" style="display:block;width:100%">No purchases logged this month.</li>`;

  if (document.activeElement !== $('#budgetInput')) $('#budgetInput').value = state.budget;
}

/* =========================================================
   RENDER: WASTE
   ========================================================= */
function renderWaste() {
  const thisMonth = state.waste.filter(w => monthKey(w.date) === currentMonth());
  const lostMonth = thisMonth.reduce((t, w) => t + w.cost, 0);
  const lostAll = state.waste.reduce((t, w) => t + w.cost, 0);

  $('#wasteStats').innerHTML =
    statCard('🗑️', 'Wasted this month', thisMonth.length + ' items', 'expired') +
    statCard('💸', 'Money lost this month', money(lostMonth), 'expired') +
    statCard('📉', 'Total money lost', money(lostAll), 'soon') +
    statCard('🍽️', 'Items fully used up', state.consumed, 'ok');

  const list = [...state.waste].sort((a, b) => b.date.localeCompare(a.date));
  $('#wasteList').innerHTML = list.length
    ? list.map(w => `<li><div class="grow"><strong>${esc(w.name)} <span class="muted small">· ${w.qty} ${w.unit}</span></strong>
        <span class="muted small">${fmtDate(w.date)}</span></div>
        <span class="badge ${w.reason === 'Expired' ? 'expired' : 'soon'}">${w.reason}</span>
        <span class="amount loss">${money(w.cost)}</span>
        <button class="icon-btn" data-action="delwaste" data-id="${w.id}" aria-label="Delete">✕</button></li>`).join('')
    : `<li class="empty" style="display:block;width:100%">No waste logged – great job! 🌱</li>`;
}

/* =========================================================
   RENDER: RECIPES
   ========================================================= */
function getRecipeMatches() {
  const usable = state.items.filter(i => expiryStatus(i).cls !== 'expired');
  const names = usable.map(i => i.name.toLowerCase());
  const soonNames = usable.filter(i => expiryStatus(i).cls === 'soon').map(i => i.name.toLowerCase());
  const matches = (list, ing) => list.some(n => n.includes(ing) || (n.length >= 3 && ing.includes(n)));

  return RECIPES.map(r => {
    const have = r.ingredients.filter(ing => matches(names, ing));
    const missing = r.ingredients.filter(ing => !matches(names, ing));
    const useSoon = have.filter(ing => matches(soonNames, ing));
    return { ...r, have, missing, useSoon, pct: Math.round(have.length / r.ingredients.length * 100) };
  }).sort((a, b) => (b.pct - a.pct) || (b.useSoon.length - a.useSoon.length));
}

function renderRecipes() {
  const list = getRecipeMatches();
  $('#recipeGrid').innerHTML = list.map(r => `
    <article class="recipe-card">
      <div class="recipe-head">
        <div class="item-emoji">${r.emoji}</div>
        <div><h3>${r.name}</h3><small>⏱ ${r.time} min · ${r.have.length}/${r.ingredients.length} ingredients</small></div>
      </div>
      <div class="progress ${r.pct < 50 ? 'over' : r.pct < 80 ? 'warn' : ''}"><span style="width:${r.pct}%"></span></div>
      ${r.useSoon.length ? `<div><label>Uses items expiring soon</label><div class="chips">${r.useSoon.map(x => `<span class="chip use">${x}</span>`).join('')}</div></div>` : ''}
      <div><label>You have</label><div class="chips">${r.have.length ? r.have.map(x => `<span class="chip have">${x}</span>`).join('') : '<span class="muted small">Nothing yet</span>'}</div></div>
      ${r.missing.length ? `<div><label>Missing</label><div class="chips">${r.missing.map(x => `<span class="chip miss">${x}</span>`).join('')}</div></div>` : ''}
      <details><summary>How to cook</summary><ol>${r.steps.map(s => `<li>${s}</li>`).join('')}</ol></details>
      ${r.missing.length ? `<button class="btn btn-outline" data-action="addmissing" data-recipe="${r.name}">＋ Add missing to shopping list</button>` : ''}
    </article>`).join('');
}

/* =========================================================
   NOTIFICATIONS
   ========================================================= */
function updateNotifyBtn() {
  const btn = $('#notifyBtn');
  if (!('Notification' in window)) { btn.hidden = true; return; }
  btn.textContent = Notification.permission === 'granted' ? '🔔 Alerts On' : '🔔 Enable Alerts';
}

function checkAlerts(force = false) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  if (!force && sessionStorage.getItem('sp_notified')) return;
  const expired = state.items.filter(i => expiryStatus(i).cls === 'expired').length;
  const soon = state.items.filter(i => expiryStatus(i).cls === 'soon').length;
  if (!expired && !soon) return;
  try {
    new Notification('SmartPantry', { body: `${expired} expired, ${soon} expiring within ${SOON_DAYS} days. Check your pantry!` });
    sessionStorage.setItem('sp_notified', '1');
  } catch (e) { /* ignore */ }
}

/* =========================================================
   SAMPLE DATA
   ========================================================= */
function loadSampleData() {
  const sample = [
    ['Milk', 'Dairy', 2, 'L', 62, 2], ['Eggs', 'Dairy', 6, 'pcs', 8, 10], ['Paneer', 'Dairy', 1, 'pack', 90, 4],
    ['Butter', 'Dairy', 1, 'pack', 56, 40], ['Curd (Yogurt)', 'Dairy', 1, 'pack', 45, -1], ['Cheese', 'Dairy', 1, 'pack', 120, 25],
    ['Tomatoes', 'Vegetables', 4, 'pcs', 10, 3], ['Onions', 'Vegetables', 1.5, 'kg', 40, 20], ['Potatoes', 'Vegetables', 2, 'kg', 30, 15],
    ['Carrots', 'Vegetables', 3, 'pcs', 10, 6], ['Bananas', 'Fruits', 5, 'pcs', 6, 1], ['Apples', 'Fruits', 4, 'pcs', 25, 8],
    ['Chicken', 'Meat & Fish', 0.5, 'kg', 220, 2], ['Basmati Rice', 'Grains & Pulses', 3, 'kg', 110, 200],
    ['Toor Dal', 'Grains & Pulses', 1, 'kg', 140, 180], ['Bread', 'Bakery', 1, 'pack', 45, 2]
  ];
  sample.forEach(([name, category, qty, unit, price, days], idx) => {
    state.items.push({ id: uid(), added: Date.now() - idx * 1000, name, category, qty, unit, price, expiry: addDays(days) });
    state.spending.push({ id: uid(), name, amount: round2(price * qty), date: addDays(-(idx % 6)) });
  });

  // Fake history for the last 5 months so the chart has data
  const history = [3800, 4600, 5200, 4100, 4900];
  history.forEach((total, i) => {
    const d = new Date(); d.setDate(10); d.setMonth(d.getMonth() - (history.length - i));
    state.spending.push({ id: uid(), name: 'Monthly groceries', amount: total, date: localISO(d) });
  });

  state.waste.push(
    { id: uid(), name: 'Spinach', qty: 1, unit: 'pack', cost: 30, date: addDays(-6), reason: 'Expired' },
    { id: uid(), name: 'Leftover Rice', qty: 0.5, unit: 'kg', cost: 55, date: addDays(-3), reason: 'Discarded' }
  );
  state.consumed += 12;
  state.demoDismissed = true;
  toast('Sample data loaded');
  save();
}

/* =========================================================
   RENDER ALL
   ========================================================= */
function renderAll() {
  renderDashboard();
  renderPantry();
  renderShopping();
  renderSpending();
  renderWaste();
  renderRecipes();
}

/* =========================================================
   EVENTS
   ========================================================= */
function init() {
  // Fill selects
  $('#fCategory').innerHTML = CATEGORIES.map(c => `<option>${c}</option>`).join('');
  $('#fUnit').innerHTML = UNITS.map(u => `<option>${u}</option>`).join('');
  $('#categoryFilter').innerHTML = '<option value="all">All categories</option>' + CATEGORIES.map(c => `<option>${c}</option>`).join('');
  $('#expDate').value = localISO();

  // Global clicks: navigation + open add dialog + demo button
  document.addEventListener('click', e => {
    const nav = e.target.closest('[data-view]');
    if (nav) return showView(nav.dataset.view);
    if (e.target.closest('[data-open-add]')) { pendingShopId = null; return openItemDialog(); }
    if (e.target.id === 'loadDemo') return loadSampleData();
  });

  // Pantry filters
  ['searchInput', 'categoryFilter', 'sortSelect'].forEach(id => $('#' + id).addEventListener('input', renderPantry));

  // Pantry card actions
  $('#pantryGrid').addEventListener('click', e => {
    const b = e.target.closest('[data-action]');
    if (!b) return;
    const id = b.dataset.id;
    const actions = {
      inc: () => changeQty(id, 1),
      dec: () => changeQty(id, -1),
      edit: () => { pendingShopId = null; openItemDialog(state.items.find(i => i.id === id)); },
      waste: () => wasteItem(id),
      del: () => deleteItem(id)
    };
    actions[b.dataset.action]?.();
  });

  // Dialog
  $('#itemForm').addEventListener('submit', saveItemFromForm);
  $('#dialogClose').addEventListener('click', () => $('#itemDialog').close());
  $('#dialogCancel').addEventListener('click', () => $('#itemDialog').close());
  $('#itemDialog').addEventListener('close', () => { pendingShopId = null; editingId = null; });
  $('#itemDialog').addEventListener('click', e => { if (e.target.id === 'itemDialog') e.target.close(); });

  // Shopping list
  $('#shopForm').addEventListener('submit', e => {
    e.preventDefault();
    const name = $('#shopName').value.trim();
    const qty = parseInt($('#shopQty').value, 10) || 1;
    if (!name) return;
    if (!addToShopping(name, qty)) toast(`${name} is already on your list`);
    $('#shopName').value = '';
    $('#shopQty').value = 1;
    save();
  });
  $('#generateBtn').addEventListener('click', generateShoppingList);
  $('#clearBought').addEventListener('click', () => {
    state.shopping = state.shopping.filter(s => !s.done);
    save();
  });
  $('#shopList').addEventListener('click', e => {
    const b = e.target.closest('[data-action]');
    if (!b) return;
    const id = b.dataset.id;
    const item = state.shopping.find(s => s.id === id);
    if (!item) return;
    if (b.dataset.action === 'toggle') { item.done = b.checked; save(); }
    if (b.dataset.action === 'remove') { state.shopping = state.shopping.filter(s => s.id !== id); save(); }
    if (b.dataset.action === 'topantry') { pendingShopId = id; openItemDialog(null, { name: item.name, qty: item.qty }); }
  });

  // Spending
  $('#expenseForm').addEventListener('submit', e => {
    e.preventDefault();
    state.spending.push({
      id: uid(), name: $('#expName').value.trim(),
      amount: round2(parseFloat($('#expAmount').value)), date: $('#expDate').value
    });
    e.target.reset();
    $('#expDate').value = localISO();
    toast('Expense added');
    save();
  });
  $('#budgetInput').addEventListener('change', e => {
    state.budget = Math.max(0, parseFloat(e.target.value) || 0);
    toast('Budget updated');
    save();
  });
  $('#spendList').addEventListener('click', e => {
    const b = e.target.closest('[data-action="delspend"]');
    if (!b) return;
    state.spending = state.spending.filter(s => s.id !== b.dataset.id);
    save();
  });

  // Waste
  $('#wasteList').addEventListener('click', e => {
    const b = e.target.closest('[data-action="delwaste"]');
    if (!b) return;
    state.waste = state.waste.filter(w => w.id !== b.dataset.id);
    save();
  });
  $('#clearWaste').addEventListener('click', () => {
    if (state.waste.length && confirm('Clear the entire waste log?')) { state.waste = []; save(); }
  });

  // Recipes
  $('#recipeGrid').addEventListener('click', e => {
    const b = e.target.closest('[data-action="addmissing"]');
    if (!b) return;
    const r = getRecipeMatches().find(x => x.name === b.dataset.recipe);
    if (!r) return;
    let n = 0;
    r.missing.forEach(m => { if (addToShopping(m.charAt(0).toUpperCase() + m.slice(1), 1)) n++; });
    toast(n ? `${n} ingredient${n > 1 ? 's' : ''} added to your list` : 'Already on your list');
    save();
  });

  // Notifications
  $('#notifyBtn').addEventListener('click', () => {
    if (!('Notification' in window)) return;
    Notification.requestPermission().then(p => {
      updateNotifyBtn();
      if (p === 'granted') { toast('Expiry alerts enabled'); checkAlerts(true); }
      else toast('Notifications blocked in browser settings');
    });
  });

  updateNotifyBtn();
  renderAll();
  checkAlerts();
}

init();