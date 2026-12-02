const CONFIG = window.APP_CONFIG || {};
const SUPABASE_URL = CONFIG.SUPABASE_URL;
const SUPABASE_ANON_KEY = CONFIG.SUPABASE_ANON_KEY;

const SESSION_KEY = 'cartaSesion';
const STORAGE_KEY = 'cartaExpanded';
const INITIAL_VISIBLE = 6;

const grid = document.getElementById('cocktailGrid');
const cocktailCount = document.getElementById('cocktailCount');
const modal = document.getElementById('cocktailModal');
const modalOverlay = document.getElementById('modalOverlay');
const modalClose = document.getElementById('modalClose');
const modalWhatsapp = document.getElementById('modalWhatsapp');
const modalImageWrapper = document.getElementById('modalImageWrapper');
const modalImage = document.getElementById('modalImage');
const modalNumber = document.getElementById('modalNumber');
const modalName = document.getElementById('modalName');
const modalSlogan = document.getElementById('modalSlogan');
const modalDescription = document.getElementById('modalDescription');
const modalIngredients = document.getElementById('modalIngredients');
const modalCount = document.getElementById('modalCount');
const modalPrev = document.getElementById('modalPrev');
const modalNext = document.getElementById('modalNext');
const modalCocktailContent = document.querySelector('#cocktailModal .modal__content');
const modalCocktailBody = document.querySelector('#cocktailModal .modal__body');
const themeToggle = document.getElementById('themeToggle');
const cartaSection = document.getElementById('carta');
const toggleBtn = document.getElementById('toggleCartaBtn');
const cartaStatus = document.getElementById('cartaStatus');
const cartaLock = document.getElementById('cartaLock');
const cartaUnlocked = document.getElementById('cartaUnlocked');
const cartaSession = document.getElementById('cartaSession');
const codeModal = document.getElementById('codeModal');
const codeModalOverlay = document.getElementById('codeModalOverlay');
const codeModalClose = document.getElementById('codeModalClose');
const codeForm = document.getElementById('codeForm');
const codeInput = document.getElementById('codeInput');
const codeSubmitBtn = document.getElementById('codeSubmitBtn');
const codeFeedback = document.getElementById('codeFeedback');
const abrirCodigoBtn = document.getElementById('abrirCodigoBtn');

let cocktails = [];
let currentCocktail = null;
let currentIndex = -1;
let isExpanded = false;
let revealObserver = null;

const mobileCartaQuery = window.matchMedia('(max-width: 768px)');
try { isExpanded = localStorage.getItem(STORAGE_KEY) === '1'; } catch (e) {}

function configOk() {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY && SUPABASE_URL.indexOf('TU_') === -1);
}

async function rpc(name, args) {
  if (!configOk()) throw new Error('Falta configurar Supabase en js/config.js');
  const headers = {
    'apikey': SUPABASE_ANON_KEY,
    'Content-Type': 'application/json',
    'Accept': 'application/json'
  };
  if (SUPABASE_ANON_KEY.startsWith('eyJ')) {
    headers['Authorization'] = `Bearer ${SUPABASE_ANON_KEY}`;
  }
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(args || {})
  });
  let data = null;
  try { data = await res.json(); } catch (e) {}
  if (!res.ok) {
    const msg = (data && (data.message || data.error || data.hint)) || `Error ${res.status}`;
    throw new Error(msg);
  }
  return data;
}

function getSession() {
  try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch (e) { return null; }
}

function saveSession(session) {
  try { localStorage.setItem(SESSION_KEY, JSON.stringify(session)); } catch (e) {}
}

function clearSession() {
  try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
}

function formatFecha(value) {
  if (!value) return '';
  try {
    return new Date(value).toLocaleString('es-PE', { dateStyle: 'medium', timeStyle: 'short' });
  } catch (e) { return ''; }
}

function showLock() {
  if (cartaLock) cartaLock.hidden = false;
  if (cartaUnlocked) cartaUnlocked.hidden = true;
  if (cartaSession) cartaSession.textContent = '';
}

function showUnlocked(expira) {
  if (cartaLock) cartaLock.hidden = true;
  if (cartaUnlocked) cartaUnlocked.hidden = false;
  if (cartaSession) {
    const fecha = formatFecha(expira);
    cartaSession.textContent = fecha
      ? `Carta desbloqueada · acceso válido hasta ${fecha}`
      : 'Carta desbloqueada';
  }
}

function createCard(cocktail, index) {
  const card = document.createElement('article');
  card.className = 'cocktail-card';
  card.style.transitionDelay = `${index * 60}ms`;
  card.setAttribute('role', 'button');
  card.setAttribute('tabindex', '0');
  card.setAttribute('aria-label', `Ver detalles de ${cocktail.nombre}`);

  const displayName = cocktail.subtitulo
    ? `${cocktail.nombre} <span style="font-size:0.75em; display:block; color:var(--text-muted); font-style:normal; font-family:var(--font-body); margin-top:4px;">${cocktail.subtitulo}</span>`
    : cocktail.nombre;

  card.innerHTML = `
    <div class="cocktail-card__image-wrapper">
      <img class="cocktail-card__image" src="${cocktail.imagen}" alt="${cocktail.nombre}" loading="lazy">
      <div class="cocktail-card__overlay"></div>
      <span class="cocktail-card__number">${cocktail.id}</span>
    </div>
    <div class="cocktail-card__content">
      <h3 class="cocktail-card__name">${displayName}</h3>
      ${cocktail.slogan ? `<p class="cocktail-card__slogan">${cocktail.slogan}</p>` : ''}
      <p class="cocktail-card__description">${cocktail.descripcion || ''}</p>
      <span class="cocktail-card__view">Ver receta <span>→</span></span>
    </div>
  `;

  const openModal = () => openCocktailModal(cocktail);
  card.addEventListener('click', openModal);
  card.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openModal();
    }
  });

  return card;
}

function applyCartaState() {
  if (!grid) return;
  const compactView = mobileCartaQuery.matches;
  const cards = [...grid.children];
  cards.forEach((card, i) => {
    const hide = !compactView && !isExpanded && i >= INITIAL_VISIBLE;
    card.classList.toggle('is-hidden', hide);
    card.hidden = hide;
    card.setAttribute('aria-hidden', hide ? 'true' : 'false');
    if (!hide) card.style.transitionDelay = `${(i % INITIAL_VISIBLE) * 60}ms`;
  });
  cartaSection?.classList.toggle('menu--collapsed', !compactView && !isExpanded);
  cartaSection?.classList.toggle('menu--expanded', !compactView && isExpanded);
  if (toggleBtn) {
    toggleBtn.setAttribute('aria-expanded', String(isExpanded));
    toggleBtn.innerHTML = isExpanded
      ? `Ver menos <span aria-hidden="true">↑</span>`
      : `Ver más <span aria-hidden="true">↓</span> <span class="menu__toggle-count">(${INITIAL_VISIBLE} de ${cocktails.length})</span>`;
  }
  if (cartaStatus) {
    cartaStatus.textContent = compactView || isExpanded
      ? `Mostrando ${cocktails.length} cócteles`
      : `Mostrando ${INITIAL_VISIBLE} de ${cocktails.length} cócteles`;
  }
}

function setupScrollReveal() {
  if (revealObserver) revealObserver.disconnect();
  revealObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        revealObserver.unobserve(entry.target);
      }
    });
  }, {
    threshold: 0.1,
    rootMargin: '0px 0px -50px 0px'
  });

  document.querySelectorAll('.cocktail-card:not(.is-hidden):not([hidden])').forEach(card => {
    if (!card.classList.contains('visible')) revealObserver.observe(card);
  });
}

function renderCocktails(list) {
  cocktails = Array.isArray(list) ? list : [];
  if (!grid) return;
  grid.innerHTML = '';
  cocktails.forEach((cocktail, index) => grid.appendChild(createCard(cocktail, index)));
  if (cocktailCount) cocktailCount.textContent = cocktails.length;
  applyCartaState();
  setupScrollReveal();
  if (typeof window.__initRails === 'function') window.__initRails();
  else window.dispatchEvent(new Event('carta:render'));
}

function handleCartaViewportChange() {
  applyCartaState();
  setupScrollReveal();
}

if (mobileCartaQuery.addEventListener) {
  mobileCartaQuery.addEventListener('change', handleCartaViewportChange);
} else if (mobileCartaQuery.addListener) {
  mobileCartaQuery.addListener(handleCartaViewportChange);
}

function toggleCarta() {
  isExpanded = !isExpanded;
  try { localStorage.setItem(STORAGE_KEY, isExpanded ? '1' : '0'); } catch (e) {}
  applyCartaState();
  setupScrollReveal();
  if (isExpanded) {
    const firstNew = grid && grid.children[INITIAL_VISIBLE];
    if (firstNew) firstNew.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } else {
    cartaSection?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    toggleBtn?.focus();
  }
}

function openCocktailModal(cocktail) {
  const index = cocktails.findIndex((c) => c.id === cocktail.id);
  currentIndex = index >= 0 ? index : 0;
  renderCocktailModal(0);
  modal.classList.add('active');
  modal.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
}

function renderCocktailModal(direction) {
  if (!cocktails.length) return;
  const cocktail = cocktails[currentIndex];
  currentCocktail = cocktail;

  modalImage.src = cocktail.imagen;
  modalImage.alt = cocktail.nombre;
  modalNumber.textContent = `N° ${String(cocktail.id).padStart(2, '0')}`;
  if (modalCount) modalCount.textContent = `${currentIndex + 1} / ${cocktails.length}`;
  modalName.innerHTML = cocktail.subtitulo
    ? `${cocktail.nombre} <span style="font-size:0.5em; display:block; color:var(--text-muted); font-style:normal; font-family:var(--font-body); margin-top:6px;">${cocktail.subtitulo}</span>`
    : cocktail.nombre;
  modalSlogan.textContent = cocktail.slogan || '';
  modalDescription.textContent = cocktail.descripcion || '';
  modalIngredients.innerHTML = (cocktail.ingredientes || [])
    .map((ingredient) => `<li>${ingredient}</li>`)
    .join('');

  modalWhatsapp.onclick = openWhatsApp;

  if (modalCocktailBody) modalCocktailBody.scrollTop = 0;
  if (modalPrev) modalPrev.disabled = cocktails.length <= 1;
  if (modalNext) modalNext.disabled = cocktails.length <= 1;

  animateCocktailChange(direction);
  preloadAdjacentCocktails();
}

function navigateCocktail(delta) {
  if (!modal?.classList.contains('active') || cocktails.length < 2) return;
  currentIndex = (currentIndex + delta + cocktails.length) % cocktails.length;
  renderCocktailModal(delta);
}

function animateCocktailChange(direction) {
  if (!direction || !modalImageWrapper || !modalCocktailBody) return;
  modalImageWrapper.classList.remove('is-anim-next', 'is-anim-prev');
  modalCocktailBody.classList.remove('is-anim-next', 'is-anim-prev');
  void modalImageWrapper.offsetWidth;
  modalImageWrapper.classList.add(direction > 0 ? 'is-anim-next' : 'is-anim-prev');
  modalCocktailBody.classList.add(direction > 0 ? 'is-anim-next' : 'is-anim-prev');
  window.setTimeout(() => {
    modalImageWrapper.classList.remove('is-anim-next', 'is-anim-prev');
    modalCocktailBody.classList.remove('is-anim-next', 'is-anim-prev');
  }, 360);
}

function preloadAdjacentCocktails() {
  if (cocktails.length < 2) return;
  [-1, 1].forEach((offset) => {
    const adjacent = cocktails[(currentIndex + offset + cocktails.length) % cocktails.length];
    if (adjacent && adjacent.imagen) {
      const img = new Image();
      img.src = adjacent.imagen;
    }
  });
}

function hideModal() {
  if (!modal) return;
  modal.classList.remove('active');
  modal.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
  currentCocktail = null;
  currentIndex = -1;
  if (modalCocktailBody) modalCocktailBody.scrollTop = 0;
}

function openWhatsApp() {
  if (!currentCocktail) return;
  const phone = '51969434750';
  const drinkName = currentCocktail.subtitulo
    ? `${currentCocktail.nombre} (${currentCocktail.subtitulo})`
    : currentCocktail.nombre;
  const text = `Hola, quiero pedir un ${drinkName}. ¿Podrían confirmarme?`;
  window.open(`https://wa.me/${phone}?text=${encodeURIComponent(text)}`, '_blank');
}

function setCodeFeedback(message, type) {
  if (!codeFeedback) return;
  codeFeedback.textContent = message || '';
  codeFeedback.classList.toggle('code-feedback--error', type === 'error');
  codeFeedback.classList.toggle('code-feedback--ok', type === 'ok');
}

function openCodeModal() {
  if (!codeModal) return;
  codeModal.classList.add('active');
  codeModal.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  setCodeFeedback('');
  setTimeout(() => codeInput && codeInput.focus(), 80);
}

function closeCodeModal() {
  if (!codeModal) return;
  codeModal.classList.remove('active');
  codeModal.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
}

async function handleCodeSubmit(e) {
  e.preventDefault();
  const codigo = (codeInput?.value || '').trim().toUpperCase();
  if (!codigo) return;

  codeInput?.blur();
  setCodeFeedback('Verificando…');
  if (codeSubmitBtn) codeSubmitBtn.disabled = true;

  try {
    const data = await rpc('canjear_codigo', { p_codigo: codigo });
    if (!data || !data.ok) {
      setCodeFeedback((data && data.error) || 'Código inválido.', 'error');
      return;
    }
    saveSession({ token: data.token, expira: data.expira });
    renderCocktails(data.recetas || []);
    showUnlocked(data.expira);
    closeCodeModal();
    if (codeInput) codeInput.value = '';
    cartaSection?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (err) {
    setCodeFeedback('No se pudo verificar. Revisa tu conexión e intenta de nuevo.', 'error');
  } finally {
    if (codeSubmitBtn) codeSubmitBtn.disabled = false;
  }
}

async function initCarta() {
  const session = getSession();
  if (session && session.token && session.expira && new Date(session.expira).getTime() > Date.now()) {
    try {
      const data = await rpc('carta_con_token', { p_token: session.token });
      if (data && data.ok && Array.isArray(data.recetas)) {
        renderCocktails(data.recetas);
        showUnlocked(data.expira || session.expira);
        return;
      }
    } catch (e) {}
    clearSession();
  }
  showLock();
}

function bindCodeModal() {
  abrirCodigoBtn?.addEventListener('click', openCodeModal);
  codeModalClose?.addEventListener('click', closeCodeModal);
  codeModalOverlay?.addEventListener('click', closeCodeModal);
  codeForm?.addEventListener('submit', handleCodeSubmit);
}

function toggleTheme() {
  const body = document.body;
  if (body.classList.contains('theme-tropical')) {
    body.classList.remove('theme-tropical');
    body.classList.add('theme-elegant');
    try { localStorage.setItem('theme', 'elegant'); } catch (e) {}
  } else {
    body.classList.remove('theme-elegant');
    body.classList.add('theme-tropical');
    try { localStorage.setItem('theme', 'tropical'); } catch (e) {}
  }
}

function loadTheme() {
  let savedTheme = null;
  try { savedTheme = localStorage.getItem('theme'); } catch (e) {}
  if (savedTheme === 'tropical') {
    document.body.classList.remove('theme-elegant');
    document.body.classList.add('theme-tropical');
  }
}

modalOverlay?.addEventListener('click', hideModal);
modalClose?.addEventListener('click', hideModal);
modalPrev?.addEventListener('click', () => navigateCocktail(-1));
modalNext?.addEventListener('click', () => navigateCocktail(1));

if (modalCocktailContent) {
  let touchStartX = 0;
  let touchStartY = 0;
  let touchTracking = false;

  modalCocktailContent.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) {
      touchTracking = false;
      return;
    }
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
    touchTracking = true;
  }, { passive: true });

  modalCocktailContent.addEventListener('touchend', (e) => {
    if (!touchTracking) return;
    touchTracking = false;
    const touch = e.changedTouches[0];
    const dx = touch.clientX - touchStartX;
    const dy = touch.clientY - touchStartY;
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      navigateCocktail(dx < 0 ? 1 : -1);
    }
  }, { passive: true });
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (modal?.classList.contains('active')) hideModal();
    if (codeModal?.classList.contains('active')) closeCodeModal();
    return;
  }

  if (!modal?.classList.contains('active')) return;

  if (e.key === 'ArrowLeft') {
    e.preventDefault();
    navigateCocktail(-1);
  } else if (e.key === 'ArrowRight') {
    e.preventDefault();
    navigateCocktail(1);
  }
});

function init() {
  loadTheme();
  initCarta();
  themeToggle?.addEventListener('click', toggleTheme);
  toggleBtn?.addEventListener('click', toggleCarta);
  bindCodeModal();
}

init();
