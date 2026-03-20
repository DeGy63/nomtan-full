'use strict';
 
/* ================================================================
   НомТан — script.js  (API Edition)
   Бүх өгөгдлийг Node.js backend API-аас авна.
   Architecture:
     Config → API client → State → Renderers → Controllers → Init
   ================================================================ */
 
/* ================================================================
   1. CONFIG
   API_BASE — backend-ийн хаяг.
   Cloudflare Worker дээр /api prefix ашиглана (proxy).
   ================================================================ */
const API_BASE = window.API_BASE || 'http://localhost:3001/api';
 
/* ================================================================
   2. API CLIENT — fetch wrapper
   ================================================================ */
const api = {
  async request(path, options = {}) {
    const res = await fetch(`${API_BASE}${path}`, {
      headers: { 'Content-Type': 'application/json', ...options.headers },
      ...options,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
    return json;
  },
 
  get(path)        { return this.request(path); },
  post(path, body) { return this.request(path, { method: 'POST', body: JSON.stringify(body) }); },
};
 
/* ================================================================
   3. STATE — Single source of truth
   ================================================================ */
const state = {
  books:        [],     // DB-аас ирсэн бүх ном (cache)
  genres:       [],     // Unique genre жагсаалт
  cart:         [],     // { ...book }[]
  activeGenre:  'all',
  searchQuery:  '',
  sortOrder:    'default',
  activeBookId: null,
  theme:        'dark',
  loading:      false,
  error:        null,
};
 
/* ================================================================
   4. UTILITIES
   ================================================================ */
const formatPrice  = p   => '₮' + p.toLocaleString();
const buildStars   = r   => '★'.repeat(Math.floor(r)) + (r % 1 >= 0.5 ? '½' : '');
const esc          = str => String(str)
  .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const debounce     = (fn, ms = 250) => {
  let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
};
 
/* Map API snake_case → camelCase */
const normalizeBook = r => ({
  id:       r.id,
  emoji:    r.emoji,
  title:    r.title,
  author:   r.author,
  genre:    r.genre,
  price:    r.price,
  rating:   parseFloat(r.rating),
  reviews:  r.reviews,
  isNew:    r.is_new,
  desc:     r.description,
  coverUrl: r.cover_url || null,
});
 
/* ================================================================
   5. DATA LAYER — API calls
   ================================================================ */
 
/** Load books from API with current filters */
async function loadBooks() {
  state.loading = true;
  state.error   = null;
  renderLoadingState();
 
  try {
    const params = new URLSearchParams({ limit: 100, sort: state.sortOrder });
    if (state.activeGenre !== 'all') params.set('genre', state.activeGenre);
    if (state.searchQuery)           params.set('search', state.searchQuery);
 
    const { data, total } = await api.get(`/books?${params}`);
 
    state.books  = data.map(normalizeBook);
    state.genres = ['all', ...new Set(state.books.map(b => b.genre))];
 
    // Update stat counter
    document.getElementById('stat-books').textContent = total;
    renderGenreTabs();
    renderBookGrid();
  } catch (err) {
    state.error = err.message;
    renderErrorState(err.message);
  } finally {
    state.loading = false;
  }
}
 
/** Place order via API */
async function placeOrderApi(formData) {
  const payload = {
    name:    formData.name,
    email:   formData.email,
    phone:   formData.phone   || undefined,
    payment: formData.payment,
    items:   state.cart.map(b => ({ id: b.id, title: b.title, price: b.price })),
  };
  return api.post('/orders', payload);  // returns { orderId, total, message }
}
 
/* ================================================================
   6. LOADING / ERROR RENDERERS
   ================================================================ */
function renderLoadingState() {
  const grid = document.getElementById('book-grid');
  document.getElementById('empty-state').hidden = true;
  // Skeleton cards
  grid.innerHTML = Array.from({ length: 8 }, () => `
    <article class="book-card book-card--skeleton" aria-hidden="true">
      <div class="book-card__cover skeleton-box"></div>
      <div class="book-card__body">
        <div class="skeleton-line" style="width:80%; height:1rem; margin-bottom:.5rem"></div>
        <div class="skeleton-line" style="width:55%; height:.8rem"></div>
      </div>
    </article>`).join('');
  document.getElementById('empty-state').hidden = true;
}
 
function renderErrorState(msg) {
  const grid = document.getElementById('book-grid');
  grid.innerHTML = `
    <div style="grid-column:1/-1; text-align:center; padding:4rem 1rem; color:var(--clr-text-sub)">
      <p style="font-size:2.5rem; margin-bottom:1rem">⚠️</p>
      <p style="margin-bottom:1.5rem">${esc(msg)}</p>
      <button class="btn btn--outline" onclick="loadBooks()">Дахин оролдох</button>
    </div>`;
}
 
/* ================================================================
   7. RENDERERS
   ================================================================ */
 
function renderGenreTabs() {
  document.getElementById('genre-tabs').innerHTML = state.genres.map(g => `
    <button
      class="filter-tab${g === state.activeGenre ? ' is-active' : ''}"
      data-genre="${esc(g)}"
      aria-pressed="${g === state.activeGenre}">
      ${esc(g === 'all' ? 'Бүгд' : g)}
    </button>`).join('');
}
 
function renderBookGrid() {
  const grid       = document.getElementById('book-grid');
  const emptyState = document.getElementById('empty-state');
  const countEl    = document.getElementById('result-count');
  const list       = state.books;
 
  countEl.textContent = (state.searchQuery || state.activeGenre !== 'all')
    ? `${list.length} ном олдлоо` : '';
 
  if (!list.length) {
    grid.innerHTML  = '';
    emptyState.hidden = false;
    return;
  }
  emptyState.hidden = true;
 
  const frag = document.createDocumentFragment();
  list.forEach(book => {
    const inCart = state.cart.some(c => c.id === book.id);
    const el     = document.createElement('article');
    el.className = 'book-card';
    el.setAttribute('role', 'listitem');
    el.setAttribute('data-id', book.id);
    el.setAttribute('tabindex', '0');
    el.setAttribute('aria-label', `${book.title} — ${formatPrice(book.price)}`);
    el.innerHTML = `
      <div class="book-card__cover">
        ${book.coverUrl
          ? `<img src="${esc(book.coverUrl)}" alt="${esc(book.title)}" class="book-card__img" loading="lazy" />`
          : `<span aria-hidden="true">${esc(book.emoji)}</span>`
        }
        ${book.isNew ? '<span class="book-card__badge-new">ШИНЭ</span>' : ''}
        <span class="book-card__genre-tag">${esc(book.genre)}</span>
      </div>
      <div class="book-card__body">
        <h3 class="book-card__title">${esc(book.title)}</h3>
        <p  class="book-card__author">${esc(book.author)}</p>
        <div class="book-card__rating" aria-label="Үнэлгээ: ${book.rating}">
          <span class="book-card__stars" aria-hidden="true">${buildStars(book.rating)}</span>
          <span class="book-card__rating-num">${book.rating} (${book.reviews.toLocaleString()})</span>
        </div>
        <div class="book-card__footer">
          <span class="book-card__price"><sup>₮</sup>${book.price.toLocaleString()}</span>
          <button
            class="book-card__add${inCart ? ' is-added' : ''}"
            data-action="add-to-cart"
            data-id="${book.id}"
            aria-label="${inCart ? book.title + ' сагсанд нэмсэн' : book.title + ' сагсанд нэмэх'}"
            ${inCart ? 'aria-pressed="true"' : ''}>
            ${inCart ? '✓' : '+'} Нэмэх
          </button>
        </div>
      </div>`;
    frag.appendChild(el);
  });
 
  grid.innerHTML = '';
  grid.appendChild(frag);
}
 
function renderCart() {
  const body    = document.getElementById('cart-body');
  const foot    = document.getElementById('cart-foot');
  const badge   = document.getElementById('cart-badge');
  const cartBtn = document.getElementById('cart-btn');
 
  badge.textContent = state.cart.length;
  cartBtn.setAttribute('aria-label', `Сагс нээх — ${state.cart.length} ном`);
 
  if (!state.cart.length) {
    body.innerHTML = `
      <div class="cart-empty">
        <span class="cart-empty__icon">🛒</span>
        <p>Сагс хоосон байна</p>
      </div>`;
    foot.hidden = true;
    return;
  }
 
  foot.hidden  = false;
  const total  = state.cart.reduce((s, b) => s + b.price, 0);
  const frag   = document.createDocumentFragment();
  state.cart.forEach(book => {
    const item   = document.createElement('div');
    item.className = 'cart-item';
    item.setAttribute('data-id', book.id);
    item.innerHTML = `
      <span class="cart-item__emoji" aria-hidden="true">${esc(book.emoji)}</span>
      <div class="cart-item__info">
        <p class="cart-item__name">${esc(book.title)}</p>
        <p class="cart-item__price">${formatPrice(book.price)}</p>
      </div>
      <button class="cart-item__remove" data-action="remove-from-cart" data-id="${book.id}"
        aria-label="${esc(book.title)} сагснаас хасах">✕</button>`;
    frag.appendChild(item);
  });
 
  body.innerHTML = '';
  body.appendChild(frag);
  document.getElementById('cart-total-amt').innerHTML = `<strong>${formatPrice(total)}</strong>`;
  renderOrderSummary();
}
 
function renderOrderSummary() {
  const el = document.getElementById('order-summary');
  if (!el) return;
  const total = state.cart.reduce((s, b) => s + b.price, 0);
  el.innerHTML = `
    ${state.cart.map(b => `
      <div class="order-summary__row">
        <span>${esc(b.emoji)} ${esc(b.title)}</span>
        <span>${formatPrice(b.price)}</span>
      </div>`).join('')}
    <div class="order-summary__total">
      <span>Нийт:</span>
      <strong>${formatPrice(total)}</strong>
    </div>`;
}
 
function renderBookModal(id) {
  const book = state.books.find(b => b.id === id);
  if (!book) return;
  state.activeBookId = id;
  const inCart = state.cart.some(c => c.id === id);
 
  const coverEl = document.getElementById('bm-cover');
  if (book.coverUrl) {
    coverEl.innerHTML = `<img src="${esc(book.coverUrl)}" alt="${esc(book.title)}" style="width:100%;height:100%;object-fit:cover;border-radius:8px;" />`;
  } else {
    coverEl.textContent = book.emoji;
  }
  document.getElementById('bm-genre').textContent  = book.genre;
  document.getElementById('bm-title').textContent  = book.title;
  document.getElementById('bm-author').textContent = '✍️ ' + book.author;
  document.getElementById('bm-desc').textContent   = book.desc;
  document.getElementById('bm-rating').textContent =
    buildStars(book.rating) + '  ' + book.rating + ' (' + book.reviews.toLocaleString() + ' үнэлгээ)';
  document.getElementById('bm-price').textContent  = formatPrice(book.price);
 
  const addBtn = document.getElementById('bm-add-btn');
  addBtn.textContent = inCart ? '✓ Сагсанд байна' : '🛒 Сагсанд нэмэх';
  addBtn.disabled    = inCart;
}
 
/* ================================================================
   8. MODAL CONTROLLER
   ================================================================ */
function openModal(id) {
  const el = document.getElementById(id);
  el.hidden = false;
  document.body.style.overflow = 'hidden';
  requestAnimationFrame(() => {
    const first = el.querySelector('button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])');
    if (first) first.focus();
  });
}
 
function closeModal(id) {
  document.getElementById(id).hidden = true;
  document.body.style.overflow = '';
}
 
/* ================================================================
   9. CART ACTIONS
   ================================================================ */
function addToCart(id) {
  if (state.cart.some(c => c.id === id)) return;
  const book = state.books.find(b => b.id === id);
  if (!book) return;
  state.cart.push(book);
  renderCart();
  renderBookGrid();
  showToast(`«${book.title}» сагсанд нэмэгдлээ 🎉`);
  if (state.activeBookId === id) renderBookModal(id);
}
 
function removeFromCart(id) {
  state.cart = state.cart.filter(c => c.id !== id);
  renderCart();
  renderBookGrid();
}
 
function clearCart() {
  state.cart = [];
  renderCart();
  renderBookGrid();
}
 
/* ================================================================
   10. TOAST
   ================================================================ */
function showToast(msg, type = 'success') {
  const container = document.getElementById('toast-container');
  const toast     = document.createElement('div');
  toast.className = `toast${type === 'error' ? ' toast--error' : ''}`;
  toast.setAttribute('role', 'status');
  toast.innerHTML = `
    <span>${type === 'error' ? '✕' : '✓'}</span>
    <span>${esc(msg)}</span>
    <button class="toast__close" aria-label="Хаах">✕</button>`;
  toast.querySelector('.toast__close').addEventListener('click', () => toast.remove());
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 3500);
}
 
/* ================================================================
   11. FORM VALIDATION
   ================================================================ */
const validators = {
  name:  v => v.trim().length >= 2           ? '' : 'Нэр хамгийн багадаа 2 тэмдэгт байна',
  email: v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? '' : 'Зөв и-мэйл хаяг оруулна уу',
};
 
function setFieldError(inputId, errorId, msg) {
  const input = document.getElementById(inputId);
  const err   = document.getElementById(errorId);
  if (!input || !err) return;
  input.classList.toggle('is-invalid', !!msg);
  err.textContent = msg;
  if (msg) { input.setAttribute('aria-invalid', 'true'); }
  else      { input.removeAttribute('aria-invalid'); }
}
 
function validateCheckout() {
  const nameErr  = validators.name(document.getElementById('f-name').value);
  const emailErr = validators.email(document.getElementById('f-email').value);
  setFieldError('f-name',  'err-name',  nameErr);
  setFieldError('f-email', 'err-email', emailErr);
  if (nameErr)  { document.getElementById('f-name').focus();  return false; }
  if (emailErr) { document.getElementById('f-email').focus(); return false; }
  return true;
}
 
/* ================================================================
   12. THEME
   ================================================================ */
function applyTheme(theme) {
  state.theme = theme;
  document.documentElement.setAttribute('data-theme', theme);
  document.getElementById('theme-toggle').querySelector('.theme-icon').textContent =
    theme === 'dark' ? '☀' : '☾';
  try { localStorage.setItem('nomtan-theme', theme); } catch {}
}
 
/* ================================================================
   13. EVENT CONTROLLERS
   ================================================================ */
function onGridInteraction(e) {
  const addBtn = e.target.closest('[data-action="add-to-cart"]');
  if (addBtn) { e.stopPropagation(); addToCart(Number(addBtn.dataset.id)); return; }
  const card = e.target.closest('.book-card');
  if (card) { renderBookModal(Number(card.dataset.id)); openModal('book-modal-overlay'); }
}
 
function onGridKeydown(e) {
  if ((e.key === 'Enter' || e.key === ' ') && !e.target.closest('button')) {
    const card = e.target.closest('.book-card');
    if (card) { e.preventDefault(); renderBookModal(Number(card.dataset.id)); openModal('book-modal-overlay'); }
  }
}
 
function onCartBodyClick(e) {
  const btn = e.target.closest('[data-action="remove-from-cart"]');
  if (btn) removeFromCart(Number(btn.dataset.id));
}
 
function onGenreTabClick(e) {
  const tab = e.target.closest('.filter-tab');
  if (!tab) return;
  state.activeGenre = tab.dataset.genre;
  loadBooks();
}
 
function onDataClose(e) {
  const btn = e.target.closest('[data-close]');
  if (btn) closeModal(btn.dataset.close);
}
 
function onOverlayClick(e) {
  if (e.target.classList.contains('modal-overlay')) closeModal(e.target.id);
}
 
function onEscapeKey(e) {
  if (e.key !== 'Escape') return;
  const open = ['success-overlay','checkout-overlay','cart-overlay','book-modal-overlay']
    .find(id => !document.getElementById(id).hidden);
  if (open) closeModal(open);
}
 
async function onCheckoutSubmit(e) {
  e.preventDefault();
  if (!validateCheckout()) return;
 
  const submitBtn = e.target.querySelector('[type="submit"]');
  submitBtn.disabled    = true;
  submitBtn.textContent = '⏳ Илгээж байна...';
 
  try {
    const formData = Object.fromEntries(new FormData(e.target));
    await placeOrderApi(formData);
 
    e.target.reset();
    closeModal('checkout-overlay');
    clearCart();
    openModal('success-overlay');
  } catch (err) {
    showToast('Захиалга амжилтгүй: ' + err.message, 'error');
  } finally {
    submitBtn.disabled    = false;
    submitBtn.textContent = '✅ Батлах';
  }
}
 
/* ================================================================
   14. BIND EVENTS
   ================================================================ */
function bindEvents() {
  const grid = document.getElementById('book-grid');
  grid.addEventListener('click',   onGridInteraction);
  grid.addEventListener('keydown', onGridKeydown);
 
  document.getElementById('genre-tabs').addEventListener('click', onGenreTabClick);
 
  document.getElementById('sort-select').addEventListener('change', e => {
    state.sortOrder = e.target.value;
    loadBooks();
  });
 
  const searchInput = document.getElementById('book-search');
  const searchClear = document.getElementById('search-clear');
  searchInput.addEventListener('input', debounce(e => {
    state.searchQuery  = e.target.value.trim();
    searchClear.hidden = !state.searchQuery;
    loadBooks();
  }));
  searchClear.addEventListener('click', () => {
    searchInput.value  = '';
    state.searchQuery  = '';
    searchClear.hidden = true;
    loadBooks();
    searchInput.focus();
  });
 
  document.getElementById('reset-filters').addEventListener('click', () => {
    state.searchQuery = '';
    state.activeGenre = 'all';
    state.sortOrder   = 'default';
    document.getElementById('book-search').value = '';
    document.getElementById('sort-select').value = 'default';
    document.getElementById('search-clear').hidden = true;
    loadBooks();
  });
 
  document.getElementById('cart-btn').addEventListener('click', () => openModal('cart-overlay'));
  document.getElementById('cart-body').addEventListener('click', onCartBodyClick);
  document.getElementById('checkout-btn').addEventListener('click', () => {
    closeModal('cart-overlay');
    renderOrderSummary();
    openModal('checkout-overlay');
  });
 
  document.getElementById('checkout-form').addEventListener('submit', onCheckoutSubmit);
  document.getElementById('checkout-form').addEventListener('blur',  e => {
    const f = e.target; if (validators[f.name]) setFieldError(f.id, 'err-'+f.name, validators[f.name](f.value));
  }, true);
  document.getElementById('checkout-form').addEventListener('input', e => {
    const f = e.target; if (f.classList.contains('is-invalid')) setFieldError(f.id, 'err-'+f.name, '');
  });
 
  document.getElementById('bm-add-btn').addEventListener('click', () => {
    if (state.activeBookId) addToCart(state.activeBookId);
  });
  document.getElementById('success-close').addEventListener('click', () => closeModal('success-overlay'));
 
  document.addEventListener('click',   onDataClose);
  document.addEventListener('keydown', onEscapeKey);
  document.querySelectorAll('.modal-overlay').forEach(o => o.addEventListener('click', onOverlayClick));
 
  document.getElementById('theme-toggle').addEventListener('click', () =>
    applyTheme(state.theme === 'dark' ? 'light' : 'dark'));
 
  const hamburger = document.getElementById('hamburger');
  hamburger.addEventListener('click', () => {
    const open = hamburger.getAttribute('aria-expanded') === 'true';
    hamburger.setAttribute('aria-expanded', !open);
    document.getElementById('mobile-nav').hidden = open;
  });
  document.getElementById('mobile-nav').addEventListener('click', e => {
    if (e.target.closest('.mobile-nav__link')) {
      hamburger.setAttribute('aria-expanded', 'false');
      document.getElementById('mobile-nav').hidden = true;
    }
  });
}
 
/* ================================================================
   15. NAV HIGHLIGHT
   ================================================================ */
function initNavHighlight() {
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      document.querySelectorAll('.nav__link').forEach(link => {
        link.classList.toggle('is-active',
          link.dataset.section === entry.target.id ||
          (entry.target.id === 'hero' && link.dataset.section === 'home'));
      });
    });
  }, { rootMargin: '-40% 0px -55% 0px' });
  document.querySelectorAll('section[id]').forEach(s => observer.observe(s));
}
 
/* ================================================================
   16. INIT
   ================================================================ */
async function init() {
  try { const t = localStorage.getItem('nomtan-theme'); if (t === 'light' || t === 'dark') applyTheme(t); } catch {}
 
  bindEvents();
  initNavHighlight();
  await loadBooks();    // Fetch from API on startup
  renderCart();
}
 
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}