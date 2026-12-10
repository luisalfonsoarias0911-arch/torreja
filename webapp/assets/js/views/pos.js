/* =========================================================
   Vista · Punto de venta + tickets
   ========================================================= */
(function (M) {
  'use strict';

  M.views = M.views || {};

  M.posState = {
    q: '',
    cat: 'Todas',
    carrito: [],
    clienteId: '',
    descuentoPct: 0,
    metodo: 'Efectivo',
    efectivo: ''
  };

  M.resetPOS = function () {
    M.posState = {
      q: '', cat: 'Todas', carrito: [], clienteId: '', descuentoPct: 0, metodo: 'Efectivo', efectivo: ''
    };
  };

  M.views.ventas = function (root, params) {
    var s = M.posState;

    if (params && params.cat) { s.cat = params.cat; }

    var db = M.db;
    var categorias = ['Todas'].concat(M.categorias());

    root.innerHTML =
      '<div class="page-head">' +
        '<div>' +
          '<h1>Punto de venta</h1>' +
          '<p class="sub">Selecciona productos, arma el ticket y cobra. El inventario se descuenta automáticamente.</p>' +
        '</div>' +
        '<div class="page-head-actions">' +
          '<button class="btn btn-soft" id="pos-reset">' + M.icon('refresh', 15) + ' Nueva venta</button>' +
          '<button class="btn btn-soft" data-go="inventario">' + M.icon('box', 16) + ' Inventario</button>' +
        '</div>' +
      '</div>' +

      '<div class="pos-layout">' +
        '<div class="pos-catalog">' +
          '<div class="pos-toolbar">' +
            '<div class="pos-search-row">' +
              '<div class="search-box">' + M.icon('search', 17) +
                '<input type="search" id="pos-search" placeholder="Buscar por nombre, SKU, material…" autocomplete="off" value="' + M.esc(s.q) + '">' +
              '</div>' +
              '<span class="muted small nowrap" id="pos-products-count"></span>' +
            '</div>' +
            '<div class="chips" id="pos-chips">' +
              categorias.map(function (c) {
                return '<button class="chip-btn ' + (s.cat === c ? 'active' : '') + '" data-cat="' + M.esc(c) + '">' + M.esc(c) + '</button>';
              }).join('') +
            '</div>' +
          '</div>' +
          '<div class="product-grid" id="pos-grid"></div>' +
        '</div>' +

        '<aside class="pos-cart" aria-label="Carrito de venta">' +
          '<div class="cart-head">' +
            '<div><h3>Ticket actual</h3><span class="folio" id="pos-folio">' + M.esc(M.nextFolio()) + '</span></div>' +
            '<span class="badge badge-neutral badge-plain" id="pos-count">0 artículos</span>' +
          '</div>' +
          '<div class="cart-client">' +
            '<div class="field">' +
              '<span>Cliente</span>' +
              '<select id="pos-cliente">' +
                '<option value="">Público general</option>' +
                db.clientes.map(function (c) {
                  return '<option value="' + c.id + '"' + (s.clienteId === c.id ? ' selected' : '') + '>' + M.esc(c.nombre) + '</option>';
                }).join('') +
              '</select>' +
            '</div>' +
          '</div>' +
          '<div class="cart-scroll" id="pos-cart-scroll"></div>' +
          '<div class="cart-totals" id="pos-totals"></div>' +
          '<div class="payment-opts" id="pos-pagos">' +
            '<button class="pay-btn" data-pago="Efectivo">' + M.icon('cash', 16) + '<span>Efectivo</span></button>' +
            '<button class="pay-btn" data-pago="Tarjeta">' + M.icon('card', 16) + '<span>Tarjeta</span></button>' +
            '<button class="pay-btn" data-pago="Transferencia">' + M.icon('transfer', 16) + '<span>Transfer.</span></button>' +
            '<button class="pay-btn" data-pago="MSI 3 meses">' + M.icon('calendar', 16) + '<span>MSI 3m</span></button>' +
          '</div>' +
          '<div id="pos-cash-wrap">' +
            '<div class="cash-row">' +
              '<div class="field"><span>Efectivo recibido</span>' +
                '<input type="number" min="0" step="1" id="pos-cash" placeholder="0.00" value="' + M.esc(s.efectivo) + '">' +
              '</div>' +
              '<span class="muted tiny" id="pos-exact">Exacto</span>' +
            '</div>' +
            '<div class="cash-change"><span>Cambio</span><strong id="pos-change">$0.00</strong></div>' +
          '</div>' +
          '<div class="cart-foot">' +
            '<button class="btn btn-primary btn-block" id="pos-cobrar">' + M.icon('check', 17) + '<span id="pos-cobrar-label">Cobrar venta</span></button>' +
          '</div>' +
        '</aside>' +
      '</div>';

    var grid = M.$('#pos-grid', root);
    var cartScroll = M.$('#pos-cart-scroll', root);
    var totals = M.$('#pos-totals', root);
    var countEl = M.$('#pos-count', root);
    var cashWrap = M.$('#pos-cash-wrap', root);
    var cashInput = M.$('#pos-cash', root);

    function carritoQty(id) {
      var it = s.carrito.find(function (x) { return x.productoId === id; });
      return it ? it.cantidad : 0;
    }

    function filteredProducts() {
      return db.productos.filter(function (p) {
        if (p.activo === false) return false;
        if (s.cat !== 'Todas' && p.categoria !== s.cat) return false;
        if (!s.q) return true;
        return M.match(p.nombre, s.q) || M.match(p.sku, s.q) || M.match(p.material, s.q) || M.match(p.categoria, s.q);
      }).sort(function (a, b) {
        return (Number(b.stock) > 0) - (Number(a.stock) > 0) || a.nombre.localeCompare(b.nombre, 'es');
      });
    }

    function renderGrid() {
      var list = filteredProducts();
      var c = M.$('#pos-products-count', root);
      if (c) c.textContent = list.length + ' producto' + (list.length === 1 ? '' : 's');
      if (!list.length) {
        grid.innerHTML = '<div class="products-empty" style="grid-column:1/-1">' + M.icon('search', 30) +
          '<p style="margin-top:8px">No encontramos productos con esos filtros.</p></div>';
        return;
      }
      grid.innerHTML = list.map(function (p) {
        var t = M.tone(p.categoria);
        var enCarrito = carritoQty(p.id);
        var out = Number(p.stock) <= 0;
        var low = !out && Number(p.stock) <= Number(p.minimo);
        var stockClass = out ? 'out' : low ? 'low' : '';
        var stockLabel = out ? 'Agotado' : low ? 'Quedan ' + p.stock : p.stock + ' disponibles';
        return '<button class="product-card' + (out ? ' disabled' : '') + '" data-add="' + p.id + '" style="--tone-bg:' + t.bg + ';--tone-ink:' + t.ink + '">' +
          '<div class="product-art' + (p.imagen ? ' has-img' : '') + '">' +
            (p.imagen
              ? '<img class="art-img" src="' + M.esc(M.api.assetUrl(p.imagen)) + '" alt="" loading="lazy">'
              : '<span class="art-letter">' + M.esc(M.initials(p.nombre)) + '</span>') +
            '<span class="art-cat">' + M.esc(p.categoria) + '</span>' +
            '<span class="art-add">' + M.icon('plus', 13) + '</span>' +
            (enCarrito ? '<span class="in-cart-pill">' + enCarrito + '</span>' : '') +
          '</div>' +
          '<div class="product-body">' +
            '<span class="product-name">' + M.esc(p.nombre) + '</span>' +
            '<div class="product-meta">' +
              '<span class="product-price">' + M.money(p.precio, { decimals: 0 }) + '</span>' +
              '<span class="product-stock ' + stockClass + '">' + stockLabel + '</span>' +
            '</div>' +
          '</div>' +
        '</button>';
      }).join('');
    }

    function buildTotals() {
      totals.innerHTML =
        '<div class="total-row"><span id="t-sub-label">Subtotal</span><span id="t-subtotal"></span></div>' +
        '<div class="total-row"><span>Descuento ' +
          '<input class="discount-input" type="number" min="0" max="100" step="1" id="pos-desc" value="0" aria-label="Descuento en porcentaje"> %' +
          '<span class="tiny muted" id="t-desc" style="margin-left:4px"></span>' +
        '</span><span id="t-desc-total"></span></div>' +
        '<div class="total-row muted"><span>IVA incluido (' + db.config.iva + '%)</span><span id="t-iva"></span></div>' +
        '<div class="total-big"><span>Total</span><strong id="t-total"></strong></div>';
      M.$('#pos-desc', root).addEventListener('input', function (e) {
        s.descuentoPct = M.clamp(Number(e.target.value) || 0, 0, 100);
        paintTotals();
      });
    }

    function paintTotals() {
      var bruto = M.sum(s.carrito, function (it) { return it.precio * it.cantidad; });
      var desc = bruto * (Number(s.descuentoPct) || 0) / 100;
      var total = Math.max(0, bruto - desc);
      var iva = total - total / (1 + (Number(db.config.iva) || 0) / 100);
      var unidades = M.sum(s.carrito, function (it) { return it.cantidad; });
      var recibido = Number(s.efectivo) || 0;
      var cambio = s.metodo === 'Efectivo' && recibido > total ? recibido - total : 0;

      countEl.textContent = unidades + ' artículo' + (unidades === 1 ? '' : 's');
      M.$('#t-subtotal', root).textContent = M.money(bruto);
      M.$('#t-sub-label', root).textContent = 'Subtotal (' + unidades + ' uds)';
      M.$('#t-desc', root).textContent = M.money(desc);
      M.$('#t-desc-total', root).textContent = desc > 0 ? '−' + M.money(desc) : M.money(0);
      M.$('#t-iva', root).textContent = M.money(iva);
      M.$('#t-total', root).textContent = M.money(total);

      var label = M.$('#pos-cobrar-label', root);
      if (label) label.textContent = s.carrito.length ? 'Cobrar ' + M.money(total) : 'Cobrar venta';
      var btn = M.$('#pos-cobrar', root);
      if (btn) btn.disabled = !s.carrito.length;

      var change = M.$('#pos-change', root);
      if (change) change.textContent = M.money(cambio);
      var exact = M.$('#pos-exact', root);
      if (exact) exact.textContent = recibido ? (recibido >= total ? 'Suficiente' : 'Falta ' + M.money(total - recibido)) : 'Exacto';

      var inp = M.$('#pos-desc', root);
      if (inp && document.activeElement !== inp) inp.value = s.descuentoPct;
      cashWrap.style.display = s.metodo === 'Efectivo' ? 'block' : 'none';
      if (M.syncBadges) M.syncBadges();
    }

    function renderCart() {
      if (!s.carrito.length) {
        cartScroll.innerHTML = '<div class="cart-empty">' +
          '<div class="empty-ico">' + M.icon('cart', 24) + '</div>' +
          '<strong>El ticket está vacío</strong>' +
          '<p>Haz clic en un producto del catálogo para comenzar.</p>' +
          '</div>';
      } else {
        cartScroll.innerHTML = '<div class="cart-items">' + s.carrito.map(function (it) {
          return '<div class="cart-item">' +
            '<div class="cart-item-info">' +
              '<div class="cart-item-name">' + M.esc(it.nombre) + '</div>' +
              '<div class="cart-item-meta">' + M.money(it.precio) + ' c/u</div>' +
            '</div>' +
            '<div class="qty-control">' +
              '<button data-act="dec" data-id="' + it.productoId + '" aria-label="Quitar uno">−</button>' +
              '<span>' + it.cantidad + '</span>' +
              '<button data-act="inc" data-id="' + it.productoId + '" aria-label="Agregar uno">+</button>' +
            '</div>' +
            '<div class="cart-item-price">' + M.money(it.precio * it.cantidad) + '</div>' +
            '<button class="icon-btn danger" data-act="rm" data-id="' + it.productoId + '" aria-label="Eliminar">' + M.icon('trash', 15) + '</button>' +
          '</div>';
        }).join('') + '</div>';
      }
      paintTotals();
    }

    function addProduct(id) {
      var p = M.producto(id);
      if (!p) return;
      if (Number(p.stock) <= 0) {
        M.toast('“' + p.nombre + '” está agotado.', 'warning');
        return;
      }
      var enCarrito = carritoQty(id);
      if (enCarrito >= Number(p.stock)) {
        M.toast('Solo hay ' + p.stock + ' piezas disponibles de este producto.', 'warning');
        return;
      }
      var item = s.carrito.find(function (x) { return x.productoId === id; });
      if (item) item.cantidad += 1;
      else {
        s.carrito.push({
          productoId: p.id,
          sku: p.sku,
          nombre: p.nombre,
          precio: Number(p.precio),
          costo: Number(p.costo),
          cantidad: 1
        });
      }
      renderCart();
      renderGrid();
    }

    function changeQty(id, delta) {
      var item = s.carrito.find(function (x) { return x.productoId === id; });
      if (!item) return;
      var p = M.producto(id);
      if (delta > 0) {
        if (item.cantidad + 1 > Number(p.stock)) {
          M.toast('Stock insuficiente: quedan ' + p.stock + ' piezas.', 'warning');
          return;
        }
        item.cantidad += 1;
      } else {
        item.cantidad -= 1;
        if (item.cantidad <= 0) s.carrito = s.carrito.filter(function (x) { return x.productoId !== id; });
      }
      renderCart();
      renderGrid();
    }

    function removeItem(id) {
      s.carrito = s.carrito.filter(function (x) { return x.productoId !== id; });
      renderCart();
      renderGrid();
    }

    function setMetodo(metodo) {
      s.metodo = metodo;
      M.$$('.pay-btn', root).forEach(function (b) {
        b.classList.toggle('active', b.getAttribute('data-pago') === metodo);
      });
      if (metodo !== 'Efectivo') s.efectivo = '';
      cashInput.value = s.efectivo;
      paintTotals();
    }

    function cobrar() {
      if (!s.carrito.length) {
        M.toast('Agrega al menos un producto al ticket.', 'warning');
        return;
      }
      var bruto = M.sum(s.carrito, function (it) { return it.precio * it.cantidad; });
      var total = bruto - bruto * (Number(s.descuentoPct) || 0) / 100;
      var recibido = Number(s.efectivo) || 0;
      if (s.metodo === 'Efectivo' && recibido > 0 && recibido < total) {
        M.toast('El efectivo recibido es menor al total (' + M.money(total) + ').', 'warning');
        return;
      }
      var result = M.crearVenta({
        items: s.carrito,
        clienteId: s.clienteId,
        descuentoPct: s.descuentoPct,
        metodo: s.metodo,
        efectivoRecibido: recibido
      });
      if (result.error) {
        M.toast(result.error, 'error');
        return;
      }
      var venta = result.venta;
      M.resetPOS();
      s = M.posState;
      renderAll();
      M.openTicket(venta, true);
      M.toast('Venta ' + venta.folio + ' registrada por ' + M.money(venta.total) + '.', 'success');
    }

    function renderAll() {
      renderGrid();
      renderCart();
      var sel = M.$('#pos-cliente', root);
      if (sel) sel.value = s.clienteId;
      var searchEl = M.$('#pos-search', root);
      if (searchEl) searchEl.value = s.q;
      M.$$('.chip-btn', root).forEach(function (b) {
        b.classList.toggle('active', b.getAttribute('data-cat') === s.cat);
      });
      M.$$('.pay-btn', root).forEach(function (b) {
        b.classList.toggle('active', b.getAttribute('data-pago') === s.metodo);
      });
      cashInput.value = s.efectivo;
      M.$('#pos-folio', root).textContent = M.nextFolio();
      setMetodo(s.metodo);
    }

    /* ---------- eventos ---------- */
    var search = M.$('#pos-search', root);
    search.addEventListener('input', M.debounce(function () {
      s.q = search.value.trim();
      renderGrid();
    }, 120));

    M.$('#pos-chips', root).addEventListener('click', function (e) {
      var btn = e.target.closest('[data-cat]');
      if (!btn) return;
      s.cat = btn.getAttribute('data-cat');
      M.$$('.chip-btn', root).forEach(function (b) { b.classList.toggle('active', b === btn); });
      renderGrid();
    });

    grid.addEventListener('click', function (e) {
      var card = e.target.closest('[data-add]');
      if (!card) return;
      addProduct(card.getAttribute('data-add'));
    });

    cartScroll.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-act]');
      if (!btn) return;
      var id = btn.getAttribute('data-id');
      var act = btn.getAttribute('data-act');
      if (act === 'inc') changeQty(id, 1);
      else if (act === 'dec') changeQty(id, -1);
      else if (act === 'rm') removeItem(id);
    });

    M.$('#pos-cliente', root).addEventListener('change', function (e) {
      s.clienteId = e.target.value;
    });

    M.$('#pos-pagos', root).addEventListener('click', function (e) {
      var btn = e.target.closest('[data-pago]');
      if (btn) setMetodo(btn.getAttribute('data-pago'));
    });

    cashInput.addEventListener('input', function () {
      s.efectivo = cashInput.value;
      paintTotals();
    });

    M.$('#pos-cobrar', root).addEventListener('click', cobrar);

    M.$('#pos-reset', root).addEventListener('click', function () {
      if (!s.carrito.length) {
        M.resetPOS();
        M.renderCurrent();
        return;
      }
      M.confirm({
        title: '¿Vaciar el ticket?',
        message: 'Se quitarán los productos del ticket actual. El inventario no se modifica.',
        confirmText: 'Vaciar ticket'
      }).then(function (ok) {
        if (!ok) return;
        M.resetPOS();
        M.renderCurrent();
      });
    });

    M.$$('[data-go]', root).forEach(function (el) {
      el.addEventListener('click', function () { M.go(el.getAttribute('data-go')); });
    });

    buildTotals();
    renderAll();
    setTimeout(function () { if (!s.carrito.length) search.focus({ preventScroll: true }); }, 60);
  };

  /* =========================================================
     Ticket / detalle de venta
     ========================================================= */
  M.openTicket = function (venta, recienCreada) {
    M.modal({
      title: recienCreada ? 'Venta registrada' : 'Ticket ' + venta.folio,
      subtitle: recienCreada ? 'El inventario ya fue actualizado.' : M.fmtDateTime(venta.fecha),
      size: 'sm',
      body: M.ticketHTML(venta),
      footer: '<button class="btn btn-soft left" data-x="cerrar">Cerrar</button>' +
        '<button class="btn btn-primary" data-x="imprimir">' + M.icon('printer', 16) + ' Imprimir ticket</button>',
      onMount: function (m) {
        m.el.querySelector('[data-x="cerrar"]').addEventListener('click', m.close);
        m.el.querySelector('[data-x="imprimir"]').addEventListener('click', function () {
          M.printTicket(venta);
        });
      }
    });
  };

  M.openVentaDetalle = function (id) {
    var venta = M.venta(id);
    if (!venta) return;
    var cancelada = venta.estado === 'cancelada';
    var puedeCancelar = M.esAdmin() && !cancelada;
    M.modal({
      title: 'Venta ' + venta.folio,
      subtitle: M.fmtDateTime(venta.fecha) + ' · ' + venta.metodo,
      size: 'sm',
      body: M.ticketHTML(venta) +
        (cancelada ? '<div class="confirm-detail" style="margin-top:16px;background:var(--surface-3);color:var(--muted)">Cancelada el ' + M.fmtDateTime(venta.cancelada) + ' · ' + M.esc(venta.motivoCancelacion || '') + '</div>' : ''),
      footer: '<button class="btn btn-soft left" data-x="cerrar">Cerrar</button>' +
        (puedeCancelar ? '<button class="btn btn-outline" data-x="cancelar">Cancelar venta</button>' : '') +
        '<button class="btn btn-primary" data-x="imprimir">' + M.icon('printer', 16) + ' Imprimir</button>',
      onMount: function (m) {
        m.el.querySelector('[data-x="cerrar"]').addEventListener('click', m.close);
        m.el.querySelector('[data-x="imprimir"]').addEventListener('click', function () { M.printTicket(venta); });
        var btn = m.el.querySelector('[data-x="cancelar"]');
        if (btn) {
          btn.addEventListener('click', function () {
            m.close();
            M.confirm({
              title: '¿Cancelar la venta ' + venta.folio + '?',
              message: 'Se devolverán ' + M.sum(venta.items, function (it) { return it.cantidad; }) + ' piezas al inventario. La venta quedará marcada como cancelada.',
              confirmText: 'Sí, cancelar venta',
              danger: true
            }).then(function (ok) {
              if (!ok) return;
              if (M.cancelarVenta(venta.id, 'Cancelada desde el detalle de venta')) {
                M.toast('Venta cancelada. El stock fue restaurado.', 'success');
                M.renderCurrent();
              }
            });
          });
        }
      }
    });
  };

})(window.M);
