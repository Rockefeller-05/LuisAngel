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
const cartaUnlocked = document.getElementById('cartaUnlocked');
const cartaSession = document.getElementById('cartaSession');
const cartaCodeForm = document.getElementById('cartaCodeForm');
const cartaCodeInput = document.getElementById('cartaCodeInput');
const cartaCodeSubmit = document.getElementById('cartaCodeSubmit');
const cartaCodeFeedback = document.getElementById('cartaCodeFeedback');
const codeModal = document.getElementById('codeModal');
const codeModalOverlay = document.getElementById('codeModalOverlay');
const codeModalClose = document.getElementById('codeModalClose');
const codeModalTitle = document.getElementById('codeModalTitle');
const codeModalText = document.getElementById('codeModalText');
const categoryGrid = document.querySelector('.categorias__grid');
const categoryCards = [...document.querySelectorAll('[data-category-card]')];
const categoryButtons = [...document.querySelectorAll('[data-category-open]')];
const cartaRequestLink = document.getElementById('cartaRequestLink');
const cartaResultsTitle = document.getElementById('cartaResultsTitle');
const cartaResultsCount = document.getElementById('cartaResultsCount');
const changeCategoryBtn = document.getElementById('changeCategoryBtn');

const PREVIEW_INTERVAL = 5000;
const CATEGORY_META = {
  cocteles: {
    label: 'Cócteles',
    gateLabel: 'Cócteles',
    plural: 'cócteles',
    gateText: 'Ingresa tu código para ver todos los cócteles y sus recetas.'
  },
  mocktails: {
    label: 'Mocktails',
    gateLabel: 'Mocktails (sin alcohol)',
    plural: 'mocktails',
    gateText: 'Ingresa tu código para ver todos los mocktails y sus recetas.'
  }
};
const FALLBACK_PREVIEWS = {
  cocteles: [
    { nombre: 'Chilcano de Pisco', imagen: 'images/chilcano-de-pisco.jpg', slogan: 'El Refresco de Bandera' },
    { nombre: 'Pisco Sour', imagen: 'images/pisco-sour.jpg', slogan: 'Símbolo Cultural' },
    { nombre: 'Mojito', imagen: 'images/mojito.jpg', slogan: 'El Clásico Tropical Reinterpretado' },
    { nombre: 'Piña Colada', imagen: 'images/pina-colada.jpg', slogan: 'La Dulzura del Caribe' },
    { nombre: 'Tequila Sunrise', imagen: 'images/tequila-sunrise.jpg', slogan: 'El Amanecer en un Vaso' },
    { nombre: 'Espresso Martini', imagen: 'images/espresso-martini.jpg', slogan: 'Energía Nocturna' }
  ],
  mocktails: [
    { nombre: 'Mojito Virgen', imagen: 'images/mocktails/mojito-virgen.jpg', slogan: 'Mojito sin alcohol' },
    { nombre: 'Sunrise', imagen: 'images/mocktails/sunrise.jpg', slogan: 'Amanecer sin alcohol' },
    { nombre: 'Shirley Temple', imagen: 'images/mocktails/shirley-temple.jpg', slogan: 'El clásico dulce' },
    { nombre: 'Piña Colada virgen', imagen: 'images/mocktails/pina-colada-virgen.jpg', slogan: 'Tropical y cremoso' },
    { nombre: 'Hada Verde', imagen: 'images/mocktails/hada-verde.jpg', slogan: 'Magia de menta' },
    { nombre: 'Huracán', imagen: 'images/mocktails/huracan.jpg', slogan: 'Huracán tropical' }
  ]
};
const previewEls = {
  cocteles: {
    img: document.getElementById('categoryPreviewCoctelesImg'),
    name: document.getElementById('categoryPreviewCoctelesName'),
    desc: document.getElementById('categoryPreviewCoctelesDesc'),
    badge: document.getElementById('categoryBadgeCocteles')
  },
  mocktails: {
    img: document.getElementById('categoryPreviewMocktailsImg'),
    name: document.getElementById('categoryPreviewMocktailsName'),
    desc: document.getElementById('categoryPreviewMocktailsDesc'),
    badge: document.getElementById('categoryBadgeMocktails')
  }
};

let cocktails = [];
let allRecipes = [];
let previewData = {};
let selectedCategory = null;
let previewTimer = null;
let previewPaused = false;
let previewVisible = false;
let previewResumeTimer = null;
let previewScrollTimer = null;
const previewImageCache = new Map();
const previewTokens = { cocteles: 0, mocktails: 0 };
let sessionExpira = null;
let hasSession = false;
let sessionLoadPromise = null;
let currentCocktail = null;
let currentIndex = -1;
let isExpanded = false;
let revealObserver = null;

const mobileCartaQuery = window.matchMedia('(max-width: 768px)');
const reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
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

function setSessionBanner(expira) {
  if (!cartaSession) return;
  const fecha = formatFecha(expira);
  cartaSession.textContent = fecha
    ? `Acceso activo · válido hasta ${fecha}`
    : 'Acceso activo';
}

function updateRequestLink(category) {
  if (!cartaRequestLink) return;
  const meta = CATEGORY_META[category] || CATEGORY_META.cocteles;
  const text = `Hola Luis Angel, quiero solicitar un código para ver ${meta.gateLabel} de la carta privada. Mi nombre es: `;
  cartaRequestLink.href = `https://wa.me/51969434750?text=${encodeURIComponent(text)}`;
}

function scrollToSection(el) {
  if (!el) return;
  el.scrollIntoView({ behavior: reduceMotionQuery.matches ? 'auto' : 'smooth', block: 'start' });
}

function initPreviewData() {
  previewData = {
    cocteles: { items: FALLBACK_PREVIEWS.cocteles.slice(), index: 0, total: 29 },
    mocktails: { items: FALLBACK_PREVIEWS.mocktails.slice(), index: 0, total: 8 }
  };
  applyCategoryPreview('cocteles', 0, false);
  applyCategoryPreview('mocktails', 0, false);
  updateBadges();
}

function preloadPreviewImage(src) {
  if (!src) return Promise.resolve();
  if (previewImageCache.has(src)) return previewImageCache.get(src);
  const promise = new Promise((resolve) => {
    const image = new Image();
    const done = () => resolve();
    image.onload = () => {
      if (image.decode) image.decode().then(done).catch(done);
      else done();
    };
    image.onerror = done;
    image.src = src;
  });
  previewImageCache.set(src, promise);
  return promise;
}

async function applyCategoryPreview(category, index, animate) {
  const state = previewData[category];
  const els = previewEls[category];
  if (!state || !state.items.length || !els) return;
  const item = state.items[index % state.items.length];
  const token = (previewTokens[category] || 0) + 1;
  previewTokens[category] = token;

  await preloadPreviewImage(item.imagen);
  if (previewTokens[category] !== token) return;

  const card = document.querySelector(`[data-category-card="${category}"]`);
  const preview = card?.querySelector('.category-card__preview');
  const update = () => {
    if (els.img && item.imagen) {
      els.img.src = item.imagen;
      els.img.alt = item.nombre || 'Bebida de la carta';
    }
    if (els.name) els.name.textContent = item.nombre || '';
    if (els.desc) els.desc.textContent = item.slogan || '';
  };

  if (!animate || reduceMotionQuery.matches || !preview) {
    preview?.classList.remove('is-switching');
    update();
  } else {
    preview.classList.remove('is-switching');
    void preview.offsetWidth;
    preview.classList.add('is-switching');
    window.setTimeout(() => {
      if (previewTokens[category] !== token) return;
      update();
      preview.classList.remove('is-switching');
    }, 180);
  }

  const nextItem = state.items[(index + 1) % state.items.length];
  if (nextItem && nextItem.imagen && nextItem.imagen !== item.imagen) {
    preloadPreviewImage(nextItem.imagen);
  }
}

function updateBadges() {
  const coctelesTotal = previewData.cocteles?.total ?? 29;
  const mocktailsTotal = previewData.mocktails?.total ?? 8;
  if (previewEls.cocteles.badge) previewEls.cocteles.badge.textContent = `${coctelesTotal} opciones`;
  if (previewEls.mocktails.badge) previewEls.mocktails.badge.textContent = `${mocktailsTotal} · Sin alcohol`;
}

function rotatePreviews() {
  ['cocteles', 'mocktails'].forEach((category) => {
    const state = previewData[category];
    if (!state || state.items.length < 2) return;
    state.index = (state.index + 1) % state.items.length;
    applyCategoryPreview(category, state.index, true);
  });
}

function startPreviewRotation() {
  if (previewTimer || reduceMotionQuery.matches || !previewVisible || document.hidden || previewPaused) return;
  previewTimer = window.setInterval(() => {
    if (document.hidden || !previewVisible || previewPaused) return;
    rotatePreviews();
  }, PREVIEW_INTERVAL);
}

function stopPreviewRotation() {
  if (previewTimer) {
    window.clearInterval(previewTimer);
    previewTimer = null;
  }
}

async function loadPreviews() {
  try {
    const data = await rpc('carta_previews');
    if (!Array.isArray(data) || !data.length) return;
    const grouped = { cocteles: [], mocktails: [] };
    data.forEach((row) => {
      if (grouped[row.categoria]) grouped[row.categoria].push(row);
    });
    Object.keys(grouped).forEach((category) => {
      const items = grouped[category];
      if (!items.length) return;
      const total = Number(items[0].total) || items.length;
      previewData[category] = { items, index: 0, total };
      applyCategoryPreview(category, 0, false);
    });
    updateBadges();
    startPreviewRotation();
  } catch (e) {}
}

function setActiveCategory(category) {
  categoryCards.forEach((card) => {
    const active = card.dataset.categoryCard === category;
    card.classList.toggle('is-active', active);
    card.setAttribute('aria-current', active ? 'true' : 'false');
  });
}

function closeCodeModal() {
  if (!codeModal) return;
  codeModal.classList.remove('active');
  codeModal.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
}

function openCodeModal(category) {
  selectedCategory = category;
  setActiveCategory(category);
  const meta = CATEGORY_META[category] || CATEGORY_META.cocteles;
  if (codeModalTitle) codeModalTitle.textContent = meta.gateLabel;
  if (codeModalText) codeModalText.textContent = `Ingresa tu código para ver ${meta.label.toLowerCase()} completos.`;
  updateRequestLink(category);
  setCartaCodeFeedback('');
  if (cartaCodeInput) cartaCodeInput.value = '';
  if (cartaCodeSubmit) {
    cartaCodeSubmit.disabled = false;
    cartaCodeSubmit.textContent = 'Acceder';
  }
  if (codeModal) {
    codeModal.classList.add('active');
    codeModal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }
  if (!mobileCartaQuery.matches) cartaCodeInput?.focus({ preventScroll: true });
}

function showCategoryResults(category) {
  selectedCategory = category;
  setActiveCategory(category);
  const meta = CATEGORY_META[category] || CATEGORY_META.cocteles;
  const items = allRecipes.filter((recipe) => (recipe.categoria || 'cocteles') === category);
  if (cartaResultsTitle) cartaResultsTitle.textContent = meta.label;
  if (cartaResultsCount) {
    cartaResultsCount.textContent = items.length ? `${items.length} ${meta.plural}` : 'Próximamente';
  }
  closeCodeModal();
  if (cartaUnlocked) cartaUnlocked.hidden = false;
  setSessionBanner(sessionExpira);
  if (items.length) {
    renderCocktails(items);
  } else {
    cocktails = [];
    if (grid) grid.innerHTML = `<p class="carta-empty">Muy pronto tendremos ${meta.plural} disponibles.</p>`;
    toggleBtn?.closest('.menu__actions')?.setAttribute('hidden', '');
    if (cartaStatus) cartaStatus.textContent = '';
    if (typeof window.__initRails === 'function') window.__initRails();
  }
  scrollToSection(cartaUnlocked);
}

async function selectCategory(category) {
  if (!CATEGORY_META[category]) return;
  selectedCategory = category;
  setActiveCategory(category);
  if (sessionLoadPromise) await sessionLoadPromise;
  if (hasSession && allRecipes.length) {
    showCategoryResults(category);
  } else {
    openCodeModal(category);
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
  const meta = CATEGORY_META[selectedCategory] || { plural: 'bebidas' };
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
      ? `Mostrando ${cocktails.length} ${meta.plural}`
      : `Mostrando ${INITIAL_VISIBLE} de ${cocktails.length} ${meta.plural}`;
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
  toggleBtn?.closest('.menu__actions')?.removeAttribute('hidden');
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

function setCartaCodeFeedback(message, type) {
  if (!cartaCodeFeedback) return;
  cartaCodeFeedback.textContent = message || '';
  cartaCodeFeedback.classList.toggle('is-error', type === 'error');
  cartaCodeFeedback.classList.toggle('is-ok', type === 'ok');
}

function updateCategoryCounts() {
  if (!allRecipes.length) return;
  const counts = { cocteles: 0, mocktails: 0 };
  allRecipes.forEach((recipe) => {
    const category = recipe.categoria || 'cocteles';
    if (Object.prototype.hasOwnProperty.call(counts, category)) counts[category] += 1;
  });
  if (previewData.cocteles && counts.cocteles) previewData.cocteles.total = counts.cocteles;
  if (previewData.mocktails && counts.mocktails) previewData.mocktails.total = counts.mocktails;
  updateBadges();
}

async function loadSessionRecipes(session) {
  try {
    const data = await rpc('carta_con_token', { p_token: session.token });
    if (data && data.ok && Array.isArray(data.recetas)) {
      allRecipes = data.recetas;
      sessionExpira = data.expira || session.expira;
      hasSession = true;
      updateCategoryCounts();
      return true;
    }
  } catch (e) {}
  clearSession();
  hasSession = false;
  allRecipes = [];
  sessionExpira = null;
  return false;
}

async function handleCodeSubmit(e) {
  e.preventDefault();
  const codigo = (cartaCodeInput?.value || '').trim().toUpperCase();
  if (!codigo) {
    setCartaCodeFeedback('Ingresa tu código de acceso.', 'error');
    return;
  }

  cartaCodeInput?.blur();
  setCartaCodeFeedback('Verificando…');
  if (cartaCodeSubmit) {
    cartaCodeSubmit.disabled = true;
    cartaCodeSubmit.textContent = 'Accediendo…';
  }

  try {
    const data = await rpc('canjear_codigo', { p_codigo: codigo });
    if (!data || !data.ok) {
      setCartaCodeFeedback((data && data.error) || 'Código inválido.', 'error');
      return;
    }
    allRecipes = Array.isArray(data.recetas) ? data.recetas : [];
    sessionExpira = data.expira || null;
    hasSession = true;
    saveSession({ token: data.token, expira: data.expira });
    updateCategoryCounts();
    if (cartaCodeInput) cartaCodeInput.value = '';
    setCartaCodeFeedback('');
    showCategoryResults(selectedCategory || 'cocteles');
  } catch (err) {
    setCartaCodeFeedback('No se pudo verificar. Revisa tu conexión e intenta de nuevo.', 'error');
  } finally {
    if (cartaCodeSubmit) {
      cartaCodeSubmit.disabled = false;
      cartaCodeSubmit.textContent = 'Acceder';
    }
  }
}

async function initCarta() {
  initPreviewData();
  startPreviewRotation();
  loadPreviews();
  const session = getSession();
  if (session && session.token && session.expira && new Date(session.expira).getTime() > Date.now()) {
    sessionExpira = session.expira;
    sessionLoadPromise = loadSessionRecipes(session);
    await sessionLoadPromise;
    sessionLoadPromise = null;
  } else if (session) {
    clearSession();
  }
}

function bindCartaCodeForm() {
  cartaCodeForm?.addEventListener('submit', handleCodeSubmit);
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
codeModalOverlay?.addEventListener('click', closeCodeModal);
codeModalClose?.addEventListener('click', closeCodeModal);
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
    if (codeModal?.classList.contains('active')) {
      closeCodeModal();
      return;
    }
    if (modal?.classList.contains('active')) hideModal();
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

function bindCategoryInteractions() {
  categoryButtons.forEach((button) => {
    button.addEventListener('click', () => selectCategory(button.dataset.categoryOpen));
  });
  categoryCards.forEach((card) => {
    card.addEventListener('click', (event) => {
      if (event.target.closest('button, a')) return;
      selectCategory(card.dataset.categoryCard);
    });
  });
  changeCategoryBtn?.addEventListener('click', () => {
    scrollToSection(categoryGrid || cartaSection);
    const active = categoryCards.find((card) => card.dataset.categoryCard === selectedCategory);
    active?.querySelector('[data-category-open]')?.focus({ preventScroll: true });
  });
}

if (categoryGrid) {
  const pausePreviewHover = (event) => {
    if (event.pointerType === 'touch') return;
    previewPaused = true;
    stopPreviewRotation();
  };
  const resumePreviewHover = (event) => {
    if (event.pointerType === 'touch') return;
    previewPaused = false;
    startPreviewRotation();
  };

  categoryGrid.addEventListener('pointerenter', pausePreviewHover);
  categoryGrid.addEventListener('pointerleave', resumePreviewHover);
  categoryGrid.addEventListener('focusin', () => {
    previewPaused = true;
    stopPreviewRotation();
  });
  categoryGrid.addEventListener('focusout', () => {
    previewPaused = false;
    startPreviewRotation();
  });
  categoryGrid.addEventListener('touchstart', () => {
    previewPaused = true;
    stopPreviewRotation();
    if (previewResumeTimer) window.clearTimeout(previewResumeTimer);
    previewResumeTimer = window.setTimeout(() => {
      previewPaused = false;
      startPreviewRotation();
    }, 6000);
  }, { passive: true });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      previewVisible = entries[0].isIntersecting;
      if (previewVisible) startPreviewRotation();
      else stopPreviewRotation();
    }, { threshold: 0.35 }).observe(categoryGrid);
  } else {
    previewVisible = true;
  }
}

window.addEventListener('scroll', () => {
  if (!previewVisible) return;
  stopPreviewRotation();
  if (previewScrollTimer) window.clearTimeout(previewScrollTimer);
  previewScrollTimer = window.setTimeout(() => {
    if (previewVisible && !previewPaused) startPreviewRotation();
  }, 350);
}, { passive: true });

if (reduceMotionQuery.addEventListener) {
  reduceMotionQuery.addEventListener('change', () => {
    if (reduceMotionQuery.matches) stopPreviewRotation();
    else startPreviewRotation();
  });
} else if (reduceMotionQuery.addListener) {
  reduceMotionQuery.addListener(() => {
    if (reduceMotionQuery.matches) stopPreviewRotation();
    else startPreviewRotation();
  });
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopPreviewRotation();
  else startPreviewRotation();
});

function init() {
  loadTheme();
  initCarta();
  themeToggle?.addEventListener('click', toggleTheme);
  toggleBtn?.addEventListener('click', toggleCarta);
  bindCartaCodeForm();
  bindCategoryInteractions();
}

init();
