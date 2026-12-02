(function () {
  const cfg = window.APP_CONFIG || {};

  const el = (id) => document.getElementById(id);
  const adminAuth = el('adminAuth');
  const adminPanel = el('adminPanel');
  const loginForm = el('loginForm');
  const loginEmail = el('loginEmail');
  const loginPassword = el('loginPassword');
  const loginBtn = el('loginBtn');
  const loginFeedback = el('loginFeedback');
  const togglePassword = el('togglePassword');
  const logoutBtn = el('logoutBtn');
  const adminUser = el('adminUser');

  const generateForm = el('generateForm');
  const genCliente = el('genCliente');
  const genTelefono = el('genTelefono');
  const genDuracion = el('genDuracion');
  const genDuracionCustomWrap = el('genDuracionCustomWrap');
  const genDuracionCustom = el('genDuracionCustom');
  const generateBtn = el('generateBtn');
  const generateFeedback = el('generateFeedback');
  const generateResult = el('generateResult');
  const resultCode = el('resultCode');
  const copyCodeBtn = el('copyCodeBtn');
  const sendCodeBtn = el('sendCodeBtn');

  const codesBody = el('codesBody');
  const filterEstado = el('filterEstado');
  const filterBuscar = el('filterBuscar');
  const refreshBtn = el('refreshBtn');
  const listFeedback = el('listFeedback');
  const adminToast = el('adminToast');

  const ESTADOS = {
    disponible: { label: 'Disponible', cls: 'is-available' },
    activo: { label: 'Activo', cls: 'is-active' },
    caducado: { label: 'Caducado', cls: 'is-expired' },
    revocado: { label: 'Revocado', cls: 'is-revoked' }
  };

  let supabaseClient = null;
  let allCodes = [];
  let lastGenerated = null;
  let hasGenerated = false;
  let toastTimer = null;

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[ch]));
  }

  function setFeedback(node, message, type) {
    if (!node) return;
    node.textContent = message || '';
    node.classList.toggle('is-error', type === 'error');
    node.classList.toggle('is-ok', type === 'ok');
    if (node.classList.contains('admin-alert')) node.hidden = !message;
  }

  function showToast(message, type) {
    if (!adminToast) return;
    adminToast.textContent = message;
    adminToast.classList.remove('is-visible', 'is-error', 'is-ok');
    void adminToast.offsetWidth;
    adminToast.classList.add('is-visible');
    adminToast.classList.add(type === 'error' ? 'is-error' : 'is-ok');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => adminToast.classList.remove('is-visible'), 2800);
  }

  function configOk() {
    return Boolean(
      cfg.SUPABASE_URL &&
      cfg.SUPABASE_ANON_KEY &&
      cfg.SUPABASE_URL.indexOf('TU_') === -1 &&
      cfg.SUPABASE_ANON_KEY.indexOf('TU_') === -1
    );
  }

  function waPhone(raw) {
    let digits = String(raw || '').replace(/\D/g, '');
    if (!digits) return '';
    if (digits.length === 9) digits = '51' + digits;
    return digits;
  }

  function fmtDate(value) {
    if (!value) return '—';
    const date = new Date(value);
    if (isNaN(date.getTime())) return '—';
    return date.toLocaleString('es-PE', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  async function copyText(text) {
    if (!text) return false;

    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (e) {}
    }

    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '0';
    ta.style.left = '0';
    ta.style.width = '1px';
    ta.style.height = '1px';
    ta.style.padding = '0';
    ta.style.border = 'none';
    ta.style.outline = 'none';
    ta.style.background = 'transparent';
    ta.style.opacity = '0';
    document.body.appendChild(ta);

    ta.focus();
    ta.select();
    ta.setSelectionRange(0, text.length);

    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }

    document.body.removeChild(ta);
    return ok;
  }

  function flashCopied(btn) {
    if (!btn) return;
    if (btn.dataset.originalLabel == null) btn.dataset.originalLabel = btn.textContent;
    btn.textContent = '¡Copiado!';
    btn.classList.add('is-copied');
    clearTimeout(btn._copyTimer);
    btn._copyTimer = setTimeout(() => {
      btn.textContent = btn.dataset.originalLabel;
      btn.classList.remove('is-copied');
    }, 1600);
  }

  async function copyToClipboard(text, trigger) {
    if (!text) return false;
    const ok = await copyText(text);
    if (ok) {
      showToast('Código copiado', 'ok');
      flashCopied(trigger);
    } else {
      showToast('No se pudo copiar. Selecciona el código y usa Ctrl+C.', 'error');
      if (resultCode && resultCode.value === text) {
        resultCode.focus();
        resultCode.select();
      }
    }
    return ok;
  }

  function showLogin() {
    if (adminAuth) adminAuth.hidden = false;
    if (adminPanel) adminPanel.hidden = true;
    allCodes = [];
    if (loginPassword) {
      loginPassword.value = '';
      loginPassword.type = 'password';
    }
    if (togglePassword) {
      togglePassword.classList.remove('is-visible');
      togglePassword.setAttribute('aria-pressed', 'false');
      togglePassword.setAttribute('aria-label', 'Mostrar contraseña');
    }
    loginForm?.classList.remove('is-error');
    setFeedback(loginFeedback, '');
    setTimeout(() => { try { loginEmail?.focus(); } catch (e) {} }, 60);
  }

  async function enterPanel(user) {
    if (adminAuth) adminAuth.hidden = true;
    if (adminPanel) adminPanel.hidden = false;
    if (adminUser) adminUser.textContent = user && user.email ? user.email : '';
    await loadCodes();
  }

  function resolveDuracion() {
    if (genDuracion.value === 'custom') {
      const custom = parseInt(genDuracionCustom.value, 10);
      return Number.isFinite(custom) ? custom : NaN;
    }
    return parseInt(genDuracion.value, 10);
  }

  function renderCodes() {
    if (!codesBody) return;
    const estado = filterEstado ? filterEstado.value : 'todos';
    const query = filterBuscar ? filterBuscar.value.trim().toLowerCase() : '';

    const rows = allCodes.filter((c) => {
      const normalized = c.estado === 'usado' ? 'activo' : c.estado;
      if (estado !== 'todos' && normalized !== estado) return false;
      if (!query) return true;
      return (
        String(c.codigo || '').toLowerCase().includes(query) ||
        String(c.cliente || '').toLowerCase().includes(query) ||
        String(c.telefono || '').replace(/\s+/g, '').includes(query.replace(/\s+/g, ''))
      );
    });

    if (!rows.length) {
      codesBody.innerHTML = '<tr><td colspan="7" class="admin-empty">No hay códigos para mostrar.</td></tr>';
      return;
    }

    codesBody.innerHTML = rows.map((c) => {
      const normalized = c.estado === 'usado' ? 'activo' : c.estado;
      const meta = ESTADOS[normalized] || { label: normalized, cls: '' };
      const activado = c.activado_en || c.usado_en;
      const ultimo = c.ultimo_uso_en || c.usado_en;
      const usos = Number(c.usos) || (c.usado ? 1 : 0);
      const caduca = c.expira_en || c.sesion_expira;
      const tel = waPhone(c.telefono);
      const waMessage = 'Hola' + (c.cliente ? ' ' + c.cliente : '') + ', tu código de acceso es: ' + c.codigo +
        '. Es válido durante ' + c.duracion_dias + ' día(s) desde el primer uso y puedes usarlo varias veces.';
      const copyBtn = `<button class="admin-link" data-copy="${esc(c.codigo)}" type="button">Copiar</button>`;
      const waBtn = tel
        ? `<a class="admin-link" href="https://wa.me/${tel}?text=${encodeURIComponent(waMessage)}" target="_blank" rel="noopener">WhatsApp</a>`
        : '';
      const revokeBtn = c.revocado
        ? ''
        : `<button class="admin-link admin-link--danger" data-revoke="${esc(c.id)}" type="button">Revocar</button>`;

      return `<tr>
        <td data-label="Código"><code class="admin-code">${esc(c.codigo)}</code></td>
        <td data-label="Cliente">${esc(c.cliente || '—')}${c.telefono ? `<br><span class="admin-muted">${esc(c.telefono)}</span>` : ''}</td>
        <td data-label="Estado"><span class="admin-badge ${meta.cls}">${esc(meta.label)}</span></td>
        <td data-label="Creado">${fmtDate(c.creado_en)}</td>
        <td data-label="Uso" title="Activado: ${fmtDate(activado)}"><span class="admin-usage">${usos} uso${usos === 1 ? '' : 's'}</span><br><span class="admin-muted">Últ.: ${fmtDate(ultimo)}</span></td>
        <td data-label="Caduca">${fmtDate(caduca)}</td>
        <td data-label="Acciones" class="admin-actions">${copyBtn}${waBtn}${revokeBtn}</td>
      </tr>`;
    }).join('');
  }

  async function loadCodes() {
    if (!supabaseClient) return;
    if (refreshBtn) {
      refreshBtn.disabled = true;
      refreshBtn.classList.add('is-loading');
    }
    try {
      const { data, error } = await supabaseClient.rpc('admin_listar_codigos');
      if (error) throw error;
      if (!data || !data.ok) {
        const message = (data && data.error) || 'No autorizado.';
        setFeedback(listFeedback, message, 'error');
        if (data && data.error === 'No autorizado.') {
          setFeedback(listFeedback, 'Esta cuenta no tiene permisos de administrador. Añade su user_id a la tabla admins.', 'error');
        }
        allCodes = [];
        renderCodes();
        return;
      }
      allCodes = Array.isArray(data.codigos) ? data.codigos : [];
      setFeedback(listFeedback, '');
      renderCodes();
    } catch (err) {
      setFeedback(listFeedback, 'No se pudieron cargar los códigos: ' + (err && err.message ? err.message : 'error de red'), 'error');
    } finally {
      if (refreshBtn) {
        refreshBtn.disabled = false;
        refreshBtn.classList.remove('is-loading');
      }
    }
  }

  function showGenerated(codigo) {
    if (!codigo) return;
    lastGenerated = codigo;
    if (resultCode) resultCode.value = codigo.codigo;
    if (generateResult) {
      generateResult.hidden = false;
      generateResult.classList.remove('is-new');
      void generateResult.offsetWidth;
      generateResult.classList.add('is-new');
      generateResult.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    const tel = waPhone(codigo.telefono);
    const mensaje = 'Hola' + (codigo.cliente ? ' ' + codigo.cliente : '') +
      ', aquí está tu código de acceso a la carta privada de Luis Angel Bartender: ' +
      codigo.codigo + '. Es válido durante ' + codigo.duracion_dias +
      ' día(s) desde el primer uso y puedes usarlo varias veces.';
    if (sendCodeBtn) {
      sendCodeBtn.href = tel
        ? `https://wa.me/${tel}?text=${encodeURIComponent(mensaje)}`
        : `https://wa.me/?text=${encodeURIComponent(mensaje)}`;
    }
  }

  function setLoginLoading(loading) {
    if (!loginBtn) return;
    loginBtn.classList.toggle('is-loading', loading);
    loginBtn.disabled = loading;
    const label = loginBtn.querySelector('.admin-btn__label');
    if (label) label.textContent = loading ? 'Entrando…' : 'Entrar';
  }

  function clearLoginError() {
    loginForm?.classList.remove('is-error');
    if (loginFeedback && !loginFeedback.hidden) setFeedback(loginFeedback, '');
  }

  async function login(event) {
    event.preventDefault();
    if (!supabaseClient) return;

    const email = loginEmail.value.trim();
    const password = loginPassword.value;

    clearLoginError();
    setFeedback(loginFeedback, '');

    if (!email || !password) {
      loginForm?.classList.add('is-error');
      setFeedback(loginFeedback, 'Completa tu correo y contraseña.', 'error');
      return;
    }

    setLoginLoading(true);
    try {
      const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
      if (error) {
        loginForm?.classList.add('is-error');
        setFeedback(loginFeedback, 'Correo o contraseña incorrectos.', 'error');
        loginPassword.focus();
        loginPassword.select();
        return;
      }
      if (data && data.user) await enterPanel(data.user);
    } catch (err) {
      loginForm?.classList.add('is-error');
      setFeedback(loginFeedback, 'No se pudo iniciar sesión. Revisa tu conexión.', 'error');
    } finally {
      setLoginLoading(false);
    }
  }

  function resetGenerateForm() {
    if (genCliente) genCliente.value = '';
    if (genTelefono) genTelefono.value = '';
    if (genDuracion) genDuracion.value = '2';
    if (genDuracionCustom) genDuracionCustom.value = '2';
    if (genDuracionCustomWrap) genDuracionCustomWrap.hidden = true;
  }

  function setIdleGenerateLabel() {
    if (generateBtn) generateBtn.textContent = hasGenerated ? 'Generar un nuevo código' : 'Generar código';
  }

  async function generate(event) {
    event.preventDefault();
    if (!supabaseClient) return;

    const duracion = resolveDuracion();
    if (!(duracion >= 1 && duracion <= 30)) {
      setFeedback(generateFeedback, 'La duración debe estar entre 1 y 30 días.', 'error');
      return;
    }

    if (generateBtn) {
      generateBtn.disabled = true;
      generateBtn.classList.add('is-loading');
      generateBtn.textContent = 'Generando…';
    }
    setFeedback(generateFeedback, '');
    try {
      const { data, error } = await supabaseClient.rpc('admin_generar_codigo', {
        p_cliente: genCliente.value.trim() || null,
        p_telefono: genTelefono.value.trim() || null,
        p_duracion_dias: duracion,
        p_expira_dias: null
      });
      if (error) throw error;
      if (!data || !data.ok) {
        setFeedback(generateFeedback, (data && data.error) || 'No se pudo generar el código.', 'error');
        return;
      }
      hasGenerated = true;
      showGenerated(data.codigo);
      resetGenerateForm();
      setFeedback(generateFeedback, 'Código generado correctamente. Válido ' + data.codigo.duracion_dias + ' día(s) desde el primer uso.', 'ok');
      await loadCodes();
    } catch (err) {
      setFeedback(generateFeedback, 'Error: ' + (err && err.message ? err.message : 'no autorizado'), 'error');
    } finally {
      if (generateBtn) {
        generateBtn.disabled = false;
        generateBtn.classList.remove('is-loading');
        setIdleGenerateLabel();
      }
    }
  }

  async function revoke(id) {
    if (!supabaseClient || !id) return;
    const found = allCodes.find((c) => String(c.id) === String(id));
    const nombre = found ? found.codigo : '';
    if (!window.confirm(`¿Revocar el código ${nombre}? Dejará de funcionar y se cerrarán sus sesiones activas.`)) return;

    try {
      const { data, error } = await supabaseClient.rpc('admin_revocar_codigo', { p_id: id });
      if (error) throw error;
      if (!data || !data.ok) {
        setFeedback(listFeedback, (data && data.error) || 'No se pudo revocar el código.', 'error');
        return;
      }
      showToast('Código revocado', 'ok');
      await loadCodes();
    } catch (err) {
      setFeedback(listFeedback, 'Error: ' + (err && err.message ? err.message : 'no autorizado'), 'error');
    }
  }

  async function copyCode() {
    if (!lastGenerated) return;
    await copyToClipboard(lastGenerated.codigo, copyCodeBtn);
  }

  function togglePasswordVisibility() {
    if (!loginPassword || !togglePassword) return;
    const show = loginPassword.type === 'password';
    loginPassword.type = show ? 'text' : 'password';
    togglePassword.classList.toggle('is-visible', show);
    togglePassword.setAttribute('aria-pressed', String(show));
    togglePassword.setAttribute('aria-label', show ? 'Ocultar contraseña' : 'Mostrar contraseña');
    loginPassword.focus();
    const length = loginPassword.value.length;
    try { loginPassword.setSelectionRange(length, length); } catch (e) {}
  }

  function bind() {
    loginForm?.addEventListener('submit', login);
    loginEmail?.addEventListener('input', clearLoginError);
    loginPassword?.addEventListener('input', clearLoginError);
    togglePassword?.addEventListener('click', togglePasswordVisibility);

    logoutBtn?.addEventListener('click', async () => {
      if (supabaseClient) await supabaseClient.auth.signOut();
      showLogin();
    });

    generateForm?.addEventListener('submit', generate);
    copyCodeBtn?.addEventListener('click', copyCode);
    resultCode?.addEventListener('click', () => { try { resultCode.select(); } catch (e) {} });
    refreshBtn?.addEventListener('click', loadCodes);
    filterEstado?.addEventListener('change', renderCodes);
    filterBuscar?.addEventListener('input', renderCodes);

    genDuracion?.addEventListener('change', () => {
      if (genDuracionCustomWrap) genDuracionCustomWrap.hidden = genDuracion.value !== 'custom';
    });

    codesBody?.addEventListener('click', (event) => {
      const copyBtn = event.target.closest('[data-copy]');
      if (copyBtn) {
        copyToClipboard(copyBtn.getAttribute('data-copy'), copyBtn);
        return;
      }
      const revokeBtn = event.target.closest('[data-revoke]');
      if (revokeBtn) revoke(revokeBtn.getAttribute('data-revoke'));
    });
  }

  async function start() {
    bind();
    if (!configOk()) {
      setFeedback(loginFeedback, 'Falta configurar js/config.js con SUPABASE_URL y SUPABASE_ANON_KEY.', 'error');
      if (loginBtn) loginBtn.disabled = true;
      return;
    }
    if (!window.supabase || typeof window.supabase.createClient !== 'function') {
      setFeedback(loginFeedback, 'No se pudo cargar el cliente de Supabase.', 'error');
      if (loginBtn) loginBtn.disabled = true;
      return;
    }

    supabaseClient = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);

    supabaseClient.auth.onAuthStateChange((_event, session) => {
      if (session && session.user) enterPanel(session.user);
      else showLogin();
    });

    const { data } = await supabaseClient.auth.getSession();
    if (data && data.session && data.session.user) enterPanel(data.session.user);
    else showLogin();
  }

  start();
})();
