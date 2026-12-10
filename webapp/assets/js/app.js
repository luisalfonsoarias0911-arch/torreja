/* =========================================================
   Roble & Co. — shell, sesión, navegación y arranque
   ========================================================= */
(function (M) {
  'use strict';

  var NAV = [
    {
      group: 'Operación',
      items: [
        { view: 'panel', label: 'Panel', icon: 'panel' },
        { view: 'ventas', label: 'Punto de venta', icon: 'cart' },
        { view: 'inventario', label: 'Inventario', icon: 'box' },
        { view: 'clientes', label: 'Clientes', icon: 'users' },
        { view: 'proveedores', label: 'Proveedores', icon: 'truck' },
        { view: 'movimientos', label: 'Movimientos', icon: 'movements' }
      ]
    },
    { group: 'Análisis', items: [{ view: 'reportes', label: 'Reportes', icon: 'chart' }] },
    {
      group: 'Sistema',
      items: [
        { view: 'usuarios', label: 'Usuarios y roles', icon: 'shield' },
        { view: 'ajustes', label: 'Ajustes', icon: 'settings' }
      ]
    }
  ];

  var META = {
    panel: { title: 'Panel', eyebrow: 'Resumen de la tienda' },
    ventas: { title: 'Punto de venta', eyebrow: 'Cobro y tickets' },
    inventario: { title: 'Inventario', eyebrow: 'Catálogo y existencias' },
    clientes: { title: 'Clientes', eyebrow: 'Directorio e historial' },
    proveedores: { title: 'Proveedores', eyebrow: 'Compras y cuentas por pagar' },
    movimientos: { title: 'Movimientos', eyebrow: 'Bitácora de inventario' },
    reportes: { title: 'Reportes', eyebrow: 'Ventas y utilidad' },
    usuarios: { title: 'Usuarios y roles', eyebrow: 'Accesos del equipo' },
    ajustes: { title: 'Ajustes', eyebrow: 'Configuración y respaldo' }
  };

  var viewEl;
  var loginState = { user: null, pin: '' };
  M.currentView = 'panel';
  M.currentParams = {};
  M.currentUser = null;

  /* =========================================================
     Sesión
     ========================================================= */
  function readSession() {
    try {
      if (!M.api.hasToken()) return null;
      var id = sessionStorage.getItem(M.SESSION_KEY);
      if (!id) return null;
      var user = M.usuario(id);
      if (!user || user.activo === false) {
        sessionStorage.removeItem(M.SESSION_KEY);
        M.api.clearToken();
        return null;
      }
      return user;
    } catch (e) {
      return null;
    }
  }

  function saveSession(user) {
    try { sessionStorage.setItem(M.SESSION_KEY, user.id); } catch (e) {}
  }

  M.logout = function () {
    M.currentUser = null;
    try { sessionStorage.removeItem(M.SESSION_KEY); } catch (e) {}
    M.api.logout().catch(function () {});
    M.api.clearToken();
    document.body.classList.remove('nav-open');
    loginState = { user: null, pin: '' };
    renderLogin();
  };

  function firstName(nombre) {
    return String(nombre || '').trim().split(/\s+/)[0] || 'equipo';
  }

  function roleChip(rol) {
    var meta = M.ROLES[rol] || {};
    var tone = meta.tone || { bg: '#efe1d3', ink: '#6b4326' };
    return '<span class="role-chip" style="background:' + tone.bg + ';color:' + tone.ink + '">' + M.esc(meta.label || 'Sin rol') + '</span>';
  }

  /* =========================================================
     Pantalla de acceso
     ========================================================= */
  function renderLogin() {
    var app = M.byId('app');
    var cfg = M.db.config;
    var activos = (M.db.usuarios || []).filter(function (u) { return u.activo !== false; });
    document.title = 'Acceso · ' + (cfg.tienda || 'Roble & Co.');

    app.innerHTML =
      '<div class="login-screen">' +
        '<div class="login-shell">' +
          '<section class="login-intro">' +
            '<div class="login-brand">' +
              '<div class="brand-mark login-mark">R&amp;</div>' +
              '<div>' +
                '<div class="login-brand-name">' + M.esc(cfg.tienda || 'Roble & Co.') + '</div>' +
                '<div class="login-brand-sub">Ventas &amp; inventario</div>' +
              '</div>' +
            '</div>' +
            '<div class="login-copy">' +
              '<div class="login-eyebrow">' + M.icon('lock', 13) + ' Acceso del equipo</div>' +
              '<h1>Cada persona,<br>con su propio acceso.</h1>' +
              '<p>Entra con tu usuario y PIN. El sistema mostrará solo los módulos que te corresponden según tu rol.</p>' +
            '</div>' +
            '<div class="login-roles">' +
              M.ROLE_ORDER.map(function (rol) {
                var r = M.ROLES[rol];
                return '<div class="login-role"><span class="lr-dot" style="background:' + r.tone.bg + ';color:' + r.tone.ink + '">' + r.short + '</span>' +
                  '<div><strong>' + M.esc(r.label) + '</strong><span>' + M.esc(r.desc) + '</span></div></div>';
              }).join('') +
            '</div>' +
            '<div class="login-intro-foot">' + M.icon('shield', 14) + ' Datos centralizados en PostgreSQL.</div>' +
          '</section>' +
          '<section class="login-panel">' +
            '<div id="login-flow"></div>' +
            '<div class="login-demo">' +
              '<strong>¿Primera vez?</strong> Los PIN de demostración son <span>1234 · 1111 · 2222 · 3333</span>. ' +
              'Cámbialos en <em>Usuarios y roles</em> al empezar a operar.' +
            '</div>' +
          '</section>' +
        '</div>' +
      '</div>';

    function renderUsers() {
      loginState = { user: null, pin: '' };
      var flow = M.byId('login-flow');
      if (!flow) return;
      if (!activos.length) {
        flow.innerHTML =
          '<div class="login-step-head"><span class="login-step-num">!</span><div><h2>Sin usuarios activos</h2>' +
          '<p>No hay cuentas habilitadas en este momento.</p></div></div>' +
          '<div class="empty-block" style="padding:26px 10px"><span class="ico">' + M.icon('users', 28) + '</span>' +
          '<h3>Pide acceso a un administrador</h3><p>Un administrador puede crear tu cuenta desde <strong>Usuarios y roles</strong>.</p></div>';
        return;
      }
      flow.innerHTML =
        '<div class="login-step-head">' +
          '<span class="login-step-num">1</span>' +
          '<div><h2>¿Quién entra?</h2><p>Selecciona tu nombre para capturar el PIN.</p></div>' +
        '</div>' +
        '<div class="login-users">' +
          activos.map(function (u) {
            var rol = M.ROLES[u.rol] || {};
            var tone = rol.tone || { bg: '#efe1d3', ink: '#6b4326' };
            return '<button class="login-user" data-user="' + M.esc(u.id) + '">' +
              '<span class="login-avatar" style="background:' + tone.bg + ';color:' + tone.ink + '">' + M.esc(M.initials(u.nombre)) + '</span>' +
              '<span class="login-user-meta"><strong>' + M.esc(u.nombre) + '</strong><span>' + M.esc(rol.label || 'Sin rol') + '</span></span>' +
              '<span class="login-user-go">' + M.icon('arrowRight', 16) + '</span>' +
            '</button>';
          }).join('') +
        '</div>' +
        '<p class="login-hint">' + M.icon('lock', 13) + ' El acceso se cierra al cerrar esta pestaña.</p>';

      M.$$('.login-user', flow).forEach(function (btn) {
        btn.addEventListener('click', function () {
          var user = M.usuario(btn.getAttribute('data-user'));
          if (!user) return;
          loginState = { user: user, pin: '' };
          renderPin();
        });
      });
      var first = flow.querySelector('.login-user');
      if (first) first.focus({ preventScroll: true });
    }

    function renderPin() {
      var flow = M.byId('login-flow');
      if (!flow || !loginState.user) return renderUsers();
      var u = loginState.user;
      var rol = M.ROLES[u.rol] || {};
      var tone = rol.tone || { bg: '#efe1d3', ink: '#6b4326' };
      flow.innerHTML =
        '<button class="login-back" id="login-back">' + M.icon('chevronLeft', 15) + ' Cambiar usuario</button>' +
        '<div class="login-step-head">' +
          '<span class="login-step-num">2</span>' +
          '<div><h2>Ingresa tu PIN</h2><p>Cuatro dígitos para confirmar tu identidad.</p></div>' +
        '</div>' +
        '<div class="login-identity">' +
          '<span class="login-avatar lg" style="background:' + tone.bg + ';color:' + tone.ink + '">' + M.esc(M.initials(u.nombre)) + '</span>' +
          '<div><strong>' + M.esc(u.nombre) + '</strong>' + roleChip(u.rol) + '</div>' +
        '</div>' +
        '<div class="pin-dots" id="pin-dots" aria-label="PIN capturado">' +
          [0, 1, 2, 3].map(function (i) { return '<span class="pin-dot" data-dot="' + i + '"></span>'; }).join('') +
        '</div>' +
        '<p class="pin-error" id="pin-error" role="alert"></p>' +
        '<div class="pin-pad" id="pin-pad">' +
          [1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (n) {
            return '<button type="button" class="pin-key" data-digit="' + n + '">' + n + '</button>';
          }).join('') +
          '<button type="button" class="pin-key pin-key-soft" data-clear="1" aria-label="Borrar PIN">C</button>' +
          '<button type="button" class="pin-key" data-digit="0">0</button>' +
          '<button type="button" class="pin-key pin-key-soft" data-back="1" aria-label="Borrar último dígito">' + M.icon('backspace', 18) + '</button>' +
        '</div>';

      M.byId('login-back').addEventListener('click', renderUsers);

      function paintDots() {
        M.$$('.pin-dot', flow).forEach(function (dot, i) {
          dot.classList.toggle('filled', i < loginState.pin.length);
        });
      }

      function fail(message) {
        var error = M.byId('pin-error', flow);
        if (error) error.textContent = message || 'PIN incorrecto. Intenta de nuevo.';
        var dots = M.byId('pin-dots', flow);
        if (dots) {
          dots.classList.add('shake');
          setTimeout(function () { dots.classList.remove('shake'); }, 420);
        }
        loginState.pin = '';
        setTimeout(paintDots, 180);
      }

      var submitting = false;
      function submit() {
        if (submitting || loginState.pin.length !== 4) return;
        submitting = true;
        M.api.login(loginState.user.id, loginState.pin).then(function (res) {
          M.currentUser = res.usuario;
          saveSession(res.usuario);
          return M.loadDB();
        }).then(function () {
          submitting = false;
          startApp(true);
        }).catch(function (err) {
          submitting = false;
          if (err.status === 429) return fail(err.message);
          if (err.status === 401) return fail('PIN incorrecto. Intenta de nuevo.');
          M.api.clearToken();
          fail('No se pudo cargar la información desde PostgreSQL.');
        });
      }

      function push(d) {
        if (loginState.pin.length >= 4) return;
        var error = M.byId('pin-error', flow);
        if (error) error.textContent = '';
        loginState.pin += String(d);
        paintDots();
        if (loginState.pin.length === 4) setTimeout(submit, 140);
      }

      M.$$('[data-digit]', flow).forEach(function (btn) {
        btn.addEventListener('click', function () { push(btn.getAttribute('data-digit')); });
      });
      M.$('[data-clear]', flow).addEventListener('click', function () {
        loginState.pin = '';
        paintDots();
        var error = M.byId('pin-error', flow);
        if (error) error.textContent = '';
      });
      M.$('[data-back]', flow).addEventListener('click', function () {
        loginState.pin = loginState.pin.slice(0, -1);
        paintDots();
        var error = M.byId('pin-error', flow);
        if (error) error.textContent = '';
      });

      paintDots();
    }

    renderUsers();
    M.loginState = { renderUsers: renderUsers, renderPin: renderPin };
  }

  /* =========================================================
     Shell
     ========================================================= */
  function buildShell() {
    var cfg = M.db.config;
    var user = M.currentUser;
    var low = M.alertasStock().length;
    var vencidas = M.comprasVencidas().length;
    var navHTML = NAV.map(function (group) {
      var items = group.items.filter(function (item) { return M.puede(item.view); });
      if (!items.length) return '';
      return '<div class="nav-group">' +
        '<div class="nav-label">' + group.group + '</div>' +
        items.map(function (item) {
          var badge = '';
          if (item.view === 'inventario') {
            badge = '<span class="nav-badge alert" data-badge="inventario" style="display:' + (low ? 'grid' : 'none') + '">' + low + '</span>';
          }
          if (item.view === 'proveedores') {
            badge = '<span class="nav-badge alert" data-badge="proveedores" style="display:' + (vencidas ? 'grid' : 'none') + '">' + vencidas + '</span>';
          }
          if (item.view === 'ventas') {
            badge = '<span class="nav-badge" data-badge="ventas" style="display:none">0</span>';
          }
          return '<a class="nav-link' + (item.view === M.currentView ? ' active' : '') + '" data-view="' + item.view + '" href="#/' + item.view + '">' +
            M.icon(item.icon, 18) + '<span>' + M.esc(item.label) + '</span>' + badge + '</a>';
        }).join('') +
      '</div>';
    }).join('');

    var rol = M.ROLES[user.rol] || {};
    var tone = rol.tone || { bg: '#efe1d3', ink: '#6b4326' };
    var newSale = M.puede('ventas', 'edit')
      ? '<button class="btn btn-primary btn-sm" id="top-venta">' + M.icon('plus', 15) + ' <span>Nueva venta</span></button>'
      : '';

    var app = M.byId('app');
    app.innerHTML =
      '<aside class="sidebar" id="sidebar" aria-label="Navegación principal">' +
        '<div class="sidebar-inner">' +
          '<div class="brand">' +
            '<div class="brand-mark">R&amp;</div>' +
            '<div class="brand-text">' +
              '<div class="brand-name">' + M.esc(cfg.tienda) + '</div>' +
              '<div class="brand-sub">Ventas &amp; inventario</div>' +
            '</div>' +
          '</div>' +
          '<nav class="nav">' + navHTML + '</nav>' +
          '<div class="sidebar-foot">' +
            '<div class="side-tip"><strong>Consejo del día</strong><span id="side-tip-text">Registra cada venta desde el punto de venta para mantener el stock al día.</span></div>' +
            '<button class="user-card" id="user-card" type="button" title="Cerrar sesión">' +
              '<span class="avatar" style="background:' + tone.bg + ';color:' + tone.ink + '">' + M.esc(M.initials(user.nombre)) + '</span>' +
              '<span class="user-meta"><strong>' + M.esc(user.nombre) + '</strong><span>' + M.esc(rol.label || 'Sin rol') + '</span></span>' +
              '<span class="user-switch" aria-hidden="true">' + M.icon('logout', 15) + '</span>' +
            '</button>' +
          '</div>' +
        '</div>' +
      '</aside>' +
      '<div class="nav-scrim" id="nav-scrim"></div>' +
      '<div class="main">' +
        '<header class="topbar">' +
          '<div class="topbar-left">' +
            '<button class="icon-btn mobile-toggle" id="nav-toggle" aria-label="Abrir menú">' + M.icon('menu', 20) + '</button>' +
            '<div>' +
              '<div class="page-eyebrow" id="page-eyebrow">' + M.esc(cfg.tienda) + '</div>' +
              '<div class="page-title" id="page-title">Panel</div>' +
            '</div>' +
          '</div>' +
          '<div class="topbar-right">' +
            '<span class="role-pill" style="background:' + tone.bg + ';color:' + tone.ink + '">' + M.esc(rol.short || '') + ' · ' + M.esc(rol.label || '') + '</span>' +
            '<span class="date-pill">' + M.icon('calendar', 14) + ' ' + M.esc(M.fmtDate(new Date())) + '</span>' +
            newSale +
          '</div>' +
        '</header>' +
        '<main class="view" id="view"></main>' +
      '</div>';

    viewEl = M.byId('view');

    M.$$('.nav-link', app).forEach(function (link) {
      link.addEventListener('click', function () {
        document.body.classList.remove('nav-open');
      });
    });

    M.byId('nav-toggle').addEventListener('click', function () {
      document.body.classList.toggle('nav-open');
    });
    M.byId('nav-scrim').addEventListener('click', function () {
      document.body.classList.remove('nav-open');
    });
    var topVenta = M.byId('top-venta');
    if (topVenta) topVenta.addEventListener('click', function () { M.go('ventas'); });

    M.byId('user-card').addEventListener('click', function () {
      M.confirm({
        title: 'Cerrar sesión',
        message: 'Saldrás como ' + user.nombre + ' (' + (rol.label || 'sin rol') + '). Para volver a entrar necesitarás tu PIN.',
        confirmText: 'Cerrar sesión',
        cancelText: 'Seguir aquí'
      }).then(function (ok) {
        if (ok) M.logout();
      });
    });

    M.syncBadges();
  }

  M.syncBadges = function () {
    var low = M.alertasStock().length;
    var vencidas = M.comprasVencidas().length;
    var invBadge = document.querySelector('[data-badge="inventario"]');
    var tip = M.byId('side-tip-text');
    if (invBadge) {
      invBadge.textContent = low;
      invBadge.style.display = low ? '' : 'none';
    }
    var provBadge = document.querySelector('[data-badge="proveedores"]');
    if (provBadge) {
      provBadge.textContent = vencidas;
      provBadge.style.display = vencidas ? '' : 'none';
    }
    if (tip) {
      var rol = M.rolActual();
      if (rol === 'ventas') {
        tip.textContent = 'Tu acceso está enfocado en cobrar y atender clientes. El inventario es solo de consulta.';
      } else if (rol === 'almacen') {
        tip.textContent = low
          ? 'Hay ' + low + ' producto' + (low === 1 ? '' : 's') + ' bajo el mínimo. Registra una compra o una entrada.'
          : 'Inventario al día. Revisa las cuentas por pagar de proveedores.';
      } else if (rol === 'gerente') {
        tip.textContent = 'Tienes acceso de consulta a la operación y a los reportes.';
      } else {
        tip.textContent = low
          ? 'Tienes ' + low + ' producto' + (low === 1 ? '' : 's') + ' bajo el mínimo. Revisa el inventario.'
          : 'Inventario al día. Buen momento para enfocarte en vender.';
      }
    }
    var cartBadge = document.querySelector('[data-badge="ventas"]');
    if (cartBadge) {
      var count = M.sum((M.posState && M.posState.carrito) || [], function (it) { return it.cantidad; });
      cartBadge.textContent = count;
      cartBadge.style.display = count ? '' : 'none';
    }
  };

  M.syncBrand = function () {
    if (!M.db) return;
    var name = M.db.config.tienda || 'Roble & Co.';
    M.$$('.brand-name').forEach(function (el) { el.textContent = name; });
    var eyebrow = M.byId('page-eyebrow');
    if (eyebrow) eyebrow.textContent = name;
    var meta = META[M.currentView] || META.panel;
    document.title = meta.title + ' · ' + name;
  };

  function setActiveNav(view) {
    M.$$('.nav-link').forEach(function (link) {
      link.classList.toggle('active', link.getAttribute('data-view') === view);
    });
  }

  function renderError(err) {
    console.error(err);
    viewEl.innerHTML = '<div class="card"><div class="card-body">' +
      '<div class="empty-block">' +
        '<span class="ico">' + M.icon('alert', 32) + '</span>' +
        '<h3>Algo salió mal al cargar esta sección</h3>' +
        '<p>Puedes recargar la página. Si el problema continúa, restaura los datos de ejemplo desde Ajustes.</p>' +
        '<button class="btn btn-soft btn-sm" onclick="location.reload()">Recargar</button>' +
        (M.esAdmin() ? '<button class="btn btn-primary btn-sm" id="err-reset">Restaurar demo</button>' : '') +
      '</div></div></div>';
    var btn = M.byId('err-reset');
    if (btn) btn.addEventListener('click', function () {
      M.resetDemo().then(function () {
        if (!M.refreshSession()) return;
        M.go('panel');
      }).catch(function (err) {
        M.toast('No se pudo restaurar: ' + err.message, 'error');
      });
    });
  }

  function renderNow(view, params, scroll) {
    if (!M.currentUser) return renderLogin();
    var vigente = M.usuario(M.currentUser.id);
    if (!vigente || vigente.activo === false) return M.logout();
    M.currentUser = vigente;

    if (!M.views[view] || !M.puede(view)) {
      var fallback = M.primerModulo();
      if (!M.puede(fallback)) return M.logout();
      view = fallback;
      params = {};
      try { history.replaceState(null, '', '#/' + view); } catch (e) {}
    }

    var meta = META[view] || META.panel;
    M.currentView = view;
    M.currentParams = params || {};
    M.posState = M.posState || { q: '', cat: 'Todas', carrito: [], clienteId: '', descuentoPct: 0, metodo: 'Efectivo', efectivo: '' };

    setActiveNav(view);
    var titleEl = M.byId('page-title');
    if (titleEl) titleEl.textContent = meta.title;
    var eyebrow = M.byId('page-eyebrow');
    if (eyebrow) eyebrow.textContent = meta.eyebrow;
    document.title = meta.title + ' · ' + (M.db.config.tienda || 'Roble & Co.');

    try {
      viewEl.innerHTML = '';
      M.views[view](viewEl, M.currentParams);
    } catch (err) {
      renderError(err);
    }
    M.syncBadges();
    if (scroll) window.scrollTo({ top: 0, behavior: 'auto' });
    document.body.classList.remove('nav-open');
  }

  M.renderCurrent = function () {
    renderNow(M.currentView || 'panel', M.currentParams || {}, false);
  };

  M.go = function (view, params) {
    if (!M.views[view]) view = 'panel';
    if (!M.puede(view)) {
      M.toast('Tu rol no tiene acceso a ' + (M.MODULOS[view] || 'esa sección') + '.', 'warning');
      view = M.primerModulo();
      params = null;
    }
    var query = params && Object.keys(params).length ? '?' + new URLSearchParams(params).toString() : '';
    var target = '#/' + view + query;
    if (location.hash === target) {
      renderNow(view, params || {}, true);
    } else {
      location.hash = target;
    }
  };

  function parseHash() {
    var raw = (location.hash || '').replace(/^#\/?/, '');
    if (!raw) return { view: M.primerModulo(), params: {} };
    var parts = raw.split('?');
    var view = parts[0] || M.primerModulo();
    var params = {};
    if (parts[1]) {
      try {
        new URLSearchParams(parts[1]).forEach(function (value, key) { params[key] = value; });
      } catch (e) {}
    }
    return { view: M.views[view] ? view : M.primerModulo(), params: params };
  }

  function onHashChange() {
    var route = parseHash();
    renderNow(route.view, route.params, true);
  }

  function bindGlobals() {
    window.addEventListener('hashchange', onHashChange);

    document.addEventListener('keydown', function (e) {
      var typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement && document.activeElement.tagName);

      /* captura de PIN con teclado físico */
      if (!M.currentUser && loginState.user) {
        if (/^\d$/.test(e.key)) {
          var digit = document.querySelector('[data-digit="' + e.key + '"]');
          if (digit) { e.preventDefault(); digit.click(); }
          return;
        }
        if (e.key === 'Backspace') {
          var back = document.querySelector('[data-back]');
          if (back) { e.preventDefault(); back.click(); }
          return;
        }
        if (e.key === 'Escape') {
          var backBtn = M.byId('login-back');
          if (backBtn) backBtn.click();
          return;
        }
      }

      if (e.key === 'Escape') {
        document.body.classList.remove('nav-open');
      }
      if (!typing && e.key === '/') {
        var input = document.querySelector('.view input[type="search"]');
        if (input) {
          e.preventDefault();
          input.focus();
          input.select();
        }
      }
    });
  }

  function startApp(justLogged) {
    buildShell();
    if (!location.hash) {
      try { history.replaceState(null, '', '#/' + M.primerModulo()); } catch (e) {}
    }
    var route = parseHash();
    renderNow(route.view, route.params, false);
    if (justLogged && M.currentUser) {
      M.toast('Bienvenido, ' + firstName(M.currentUser.nombre) + '. Sesión como ' + M.rolLabel(M.currentUser.rol) + '.', 'success');
    }
  }

  M.startApp = startApp;

  M.refreshSession = function () {
    if (!M.currentUser) return false;
    var user = M.usuario(M.currentUser.id);
    if (!user || user.activo === false) {
      M.logout();
      return false;
    }
    M.currentUser = user;
    startApp(false);
    return true;
  };

  function renderConnectionError(err) {
    var app = M.byId('app');
    var base = M.api.base();
    app.innerHTML =
      '<div class="login-screen">' +
        '<div class="login-shell" style="grid-template-columns:1fr">' +
          '<section class="login-panel">' +
            '<div class="empty-block" style="padding:46px 28px">' +
              '<span class="ico">' + M.icon('alert', 34) + '</span>' +
              '<h3>No se pudo conectar con PostgreSQL</h3>' +
              '<p>Enciende el backend con <strong>npm start</strong> en la carpeta <code>server</code> y verifica que la base esté creada.</p>' +
              '<p class="small muted">Servidor configurado: <code>' + M.esc(base) + '</code></p>' +
              '<p class="small muted">' + M.esc(err && err.message ? err.message : 'Error de conexión.') + '</p>' +
              '<button class="btn btn-primary" id="conn-retry" style="margin-top:14px">Reintentar</button>' +
            '</div>' +
          '</section>' +
        '</div>' +
      '</div>';
    var retry = M.byId('conn-retry');
    if (retry) retry.addEventListener('click', function () { location.reload(); });
  }

  function init() {
    bindGlobals();
    M.loadBootstrap().then(function () {
      if (!M.api.hasToken()) return renderLogin();
      return M.loadDB().then(function () {
        var user = readSession();
        if (!user) {
          M.api.clearToken();
          return renderLogin();
        }
        M.currentUser = user;
        startApp(false);
      }).catch(function (err) {
        if (err.status === 401) {
          M.api.clearToken();
          return renderLogin();
        }
        renderConnectionError(err);
      });
    }).catch(function (err) {
      renderConnectionError(err);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})(window.M);
