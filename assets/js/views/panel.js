/* =========================================================
   Vista · Panel general
   ========================================================= */
(function (M) {
  'use strict';

  M.views = M.views || {};

  function greeting() {
    var h = new Date().getHours();
    if (h < 12) return 'Buenos días';
    if (h < 19) return 'Buenas tardes';
    return 'Buenas noches';
  }

  M.views.panel = function (root) {
    var db = M.db;
    var puedeVender = M.puede('ventas', 'edit');
    var puedeInv = M.puede('inventario');
    var puedeEditarInv = M.puede('inventario', 'edit');
    var puedeReportes = M.puede('reportes');
    var puedeProv = M.puede('proveedores');
    var now = new Date();
    var hoy = M.startOfDay(now);
    var desde = M.addDays(hoy, -29);
    var desdePrev = M.addDays(hoy, -59);
    var manana = M.addDays(hoy, 1);

    var pagadas = M.ventasPagadas();

    function enRango(v, a, b) {
      var f = new Date(v.fecha);
      return f >= a && f < b;
    }

    var actuales = pagadas.filter(function (v) { return enRango(v, desde, manana); });
    var previas = pagadas.filter(function (v) { return enRango(v, desdePrev, desde); });

    var ingresos = M.sum(actuales, function (v) { return v.total; });
    var ingresosPrev = M.sum(previas, function (v) { return v.total; });
    var ticket = actuales.length ? ingresos / actuales.length : 0;
    var ticketPrev = previas.length ? ingresosPrev / previas.length : 0;
    var margen = M.sum(actuales, function (v) { return v.total; });

    var hoyVentas = pagadas.filter(function (v) { return new Date(v.fecha) >= hoy; });
    var hoyTotal = M.sum(hoyVentas, function (v) { return v.total; });

    var alertas = M.alertasStock();
    var criticos = alertas.slice(0, 5);

    function deltaHTML(cur, prev) {
      if (!prev) {
        return '<span class="delta flat">' + (cur ? 'Sin comparativo' : 'Sin movimientos') + '</span>';
      }
      var d = ((cur - prev) / prev) * 100;
      var cls = Math.abs(d) < 0.5 ? 'flat' : d > 0 ? 'up' : 'down';
      var sign = d > 0 ? '+' : '';
      return '<span class="delta ' + cls + '">' + sign + d.toFixed(1) + '%</span>';
    }

    /* serie últimos 30 días */
    var serie = [];
    var labels = [];
    for (var i = 0; i < 30; i++) {
      var d = M.addDays(desde, i);
      var dEnd = M.addDays(d, 1);
      serie.push(M.sum(pagadas.filter(function (v) { return enRango(v, d, dEnd); }), function (v) { return v.total; }));
      labels.push(M.fmtDate(d, 'short'));
    }

    var recientes = db.ventas.slice().sort(function (a, b) { return new Date(b.fecha) - new Date(a.fecha); }).slice(0, 6);

    var mejorDia = { total: 0, label: '—' };
    serie.forEach(function (v, i) {
      if (v > mejorDia.total) mejorDia = { total: v, label: labels[i] };
    });
    var diasConVenta = serie.filter(function (v) { return v > 0; }).length;
    var unidades30 = M.sum(actuales, function (v) { return M.sum(v.items, function (it) { return it.cantidad; }); });

    var cats = {};
    db.productos.forEach(function (p) {
      cats[p.categoria] = cats[p.categoria] || { unidades: 0, valor: 0, skus: 0 };
      cats[p.categoria].unidades += Number(p.stock) || 0;
      cats[p.categoria].valor += (Number(p.stock) || 0) * (Number(p.precio) || 0);
      cats[p.categoria].skus += 1;
    });
    var catList = Object.keys(cats).map(function (k) {
      return { nombre: k, unidades: cats[k].unidades, valor: cats[k].valor, skus: cats[k].skus };
    }).sort(function (a, b) { return b.unidades - a.unidades; }).slice(0, 7);
    var maxCat = Math.max.apply(null, catList.map(function (c) { return c.unidades; }).concat([1]));

    var lowText = alertas.length === 0
      ? 'Todo el catálogo está por encima del mínimo.'
      : alertas.length + ' producto' + (alertas.length === 1 ? '' : 's') + ' requieren reposición.';
    var valorInventario = M.verCostos()
      ? M.valorInventario()
      : M.sum(db.productos, function (p) { return Number(p.stock) * Number(p.precio); });
    var valorEtiqueta = M.verCostos() ? 'a costo' : 'a precio';

    var quickTiles = '';
    if (puedeVender) {
      quickTiles += '<button class="quick-tile" data-go="ventas">' +
        '<span class="q-ico">' + M.icon('cart', 15) + '</span><strong>Nueva venta</strong><span>Cobra y descuenta stock</span>' +
      '</button>';
    }
    if (puedeEditarInv) {
      quickTiles += '<button class="quick-tile" data-action="nuevo-producto">' +
        '<span class="q-ico">' + M.icon('box', 15) + '</span><strong>Nuevo producto</strong><span>Agrega una pieza al catálogo</span>' +
      '</button>';
      quickTiles += '<button class="quick-tile" data-action="entrada">' +
        '<span class="q-ico">' + M.icon('download', 15) + '</span><strong>Registrar entrada</strong><span>Repón inventario</span>' +
      '</button>';
    }

    root.innerHTML =
      '<div class="page-head">' +
        '<div>' +
          '<h1>' + greeting() + ', equipo ' + M.esc(db.config.tienda || 'Roble') + '</h1>' +
          '<p class="sub">' + M.esc(M.fmtDate(now, 'long')) + ' · Esto es lo que está pasando en la tienda.</p>' +
        '</div>' +
        '<div class="page-head-actions">' +
          (puedeInv ? '<button class="btn btn-soft" data-go="inventario">' + M.icon('box', 16) + ' Inventario</button>' : '') +
          (puedeVender ? '<button class="btn btn-primary" data-go="ventas">' + M.icon('plus', 16) + ' Nueva venta</button>' : '') +
        '</div>' +
      '</div>' +

      '<section class="hero">' +
        '<div class="hero-copy">' +
          '<div class="hero-eyebrow">Resumen de hoy</div>' +
          '<h2>Hoy llevas <em>' + M.money(hoyTotal, { decimals: 0 }) + '</em> en ' + hoyVentas.length + ' venta' + (hoyVentas.length === 1 ? '' : 's') + '.</h2>' +
          '<p>' + (alertas.length
            ? lowText + ' Revisa el stock crítico para no perder ventas.'
            : 'El inventario está en orden. Buen momento para enfocarte en vender.') + '</p>' +
        '</div>' +
        '<div class="hero-actions">' +
          (puedeVender ? '<button class="btn btn-accent" data-go="ventas">' + M.icon('cart', 16) + ' Abrir punto de venta</button>' : '') +
          (puedeReportes ? '<button class="btn btn-soft" data-go="reportes">' + M.icon('chart', 16) + ' Ver reportes</button>' : '') +
        '</div>' +
      '</section>' +

      '<div class="kpi-grid">' +
        '<article class="kpi">' +
          '<div class="kpi-top"><span class="kpi-label">Ingresos · 30 días</span><span class="kpi-icon">' + M.icon('dollar', 17) + '</span></div>' +
          '<div class="kpi-value">' + M.money(ingresos, { decimals: 0 }) + '</div>' +
          '<div class="kpi-foot">' + deltaHTML(ingresos, ingresosPrev) + '<span>vs. periodo anterior</span></div>' +
        '</article>' +
        '<article class="kpi">' +
          '<div class="kpi-top"><span class="kpi-label">Ventas · 30 días</span><span class="kpi-icon blue">' + M.icon('ticket', 17) + '</span></div>' +
          '<div class="kpi-value">' + M.num(actuales.length) + '</div>' +
          '<div class="kpi-foot">' + deltaHTML(actuales.length, previas.length) + '<span>tickets cerrados</span></div>' +
        '</article>' +
        '<article class="kpi">' +
          '<div class="kpi-top"><span class="kpi-label">Ticket promedio</span><span class="kpi-icon green">' + M.icon('trendUp', 17) + '</span></div>' +
          '<div class="kpi-value">' + M.money(ticket, { decimals: 0 }) + '</div>' +
          '<div class="kpi-foot">' + deltaHTML(ticket, ticketPrev) + '<span>por venta</span></div>' +
        '</article>' +
        '<article class="kpi">' +
          '<div class="kpi-top"><span class="kpi-label">Por reponer</span><span class="kpi-icon ' + (alertas.length ? 'amber' : 'green') + '">' + M.icon('alert', 17) + '</span></div>' +
          '<div class="kpi-value">' + M.num(alertas.length) + '</div>' +
          '<div class="kpi-foot">' +
            '<span class="delta ' + (alertas.length ? 'down' : 'up') + '">' + (alertas.length ? 'Revisar stock' : 'Todo en orden') + '</span>' +
            '<span>de ' + db.productos.length + ' productos</span>' +
          '</div>' +
        '</article>' +
      '</div>' +

      '<div class="grid grid-main mt-24">' +
        '<section class="card">' +
          '<div class="chart-head">' +
            '<div><h2 class="section-title">Ingresos de los últimos 30 días</h2>' +
            '<p class="section-sub">Ventas pagadas · ' + M.money(ingresos, { decimals: 0 }) + ' acumulados</p></div>' +
            '<span class="chip" style="background:var(--green-soft);color:var(--green)">' + M.icon('check', 12) + ' Al día</span>' +
          '</div>' +
          M.areaChart({ labels: labels, values: serie, height: 224, color: '#6d4a33' }) +
          '<div class="chart-foot">' +
            '<div><span>Mejor día</span><strong>' + M.money(mejorDia.total, { decimals: 0 }) + ' <small>· ' + M.esc(mejorDia.label) + '</small></strong></div>' +
            '<div><span>Días con ventas</span><strong>' + diasConVenta + ' <small>de 30</small></strong></div>' +
            '<div><span>Piezas vendidas</span><strong>' + M.num(unidades30) + ' <small>uds</small></strong></div>' +
          '</div>' +
        '</section>' +

        '<section class="card">' +
          '<div class="card-head">' +
            '<div><h2 class="section-title">Stock crítico</h2><p class="section-sub">' + lowText + '</p></div>' +
            (puedeInv ? '<button class="link-btn" data-go="inventario">Ver todo ' + M.icon('arrowRight', 13) + '</button>' : '') +
          '</div>' +
          '<div class="critical-list">' +
            (criticos.length ? criticos.map(function (p) {
              var t = M.tone(p.categoria);
              var st = M.stockStatus(p);
              var ratio = M.clamp(Number(p.stock) / Math.max(1, Number(p.minimo)), 0, 1);
              return '<div class="critical-item" data-producto="' + p.id + '">' +
                '<span class="thumb" style="--tone-bg:' + t.bg + ';--tone-ink:' + t.ink + '">' + M.esc(M.initials(p.nombre)) + '</span>' +
                '<div class="critical-main">' +
                  '<div class="critical-name">' + M.esc(p.nombre) + '</div>' +
                  '<div class="critical-meta">' + M.esc(p.sku) + ' · mínimo ' + p.minimo + '</div>' +
                  '<div class="bar-track"><div class="bar-fill ' + (p.stock <= 0 ? 'out' : '') + '" style="width:' + Math.round(ratio * 100) + '%"></div></div>' +
                '</div>' +
                '<div class="critical-right">' +
                  '<div class="critical-stock ' + (p.stock <= 0 ? 'out' : 'low') + '">' + p.stock + ' <small>uds</small></div>' +
                  '<div class="tiny muted">' + M.esc(st.label) + '</div>' +
                '</div>' +
              '</div>';
            }).join('') : '<div class="empty-block" style="padding:34px 20px"><span class="ico">' + M.icon('check', 26) + '</span><h3>Sin alertas</h3><p>Todos tus productos tienen stock suficiente.</p></div>') +
          '</div>' +
        '</section>' +
      '</div>' +

      '<div class="grid grid-2 mt-24">' +
        '<section class="card">' +
          '<div class="card-head">' +
            '<div><h2 class="section-title">Últimas ventas</h2><p class="section-sub">Movimientos recientes del mostrador</p></div>' +
            (puedeReportes ? '<button class="link-btn" data-go="reportes">Reportes ' + M.icon('arrowRight', 13) + '</button>' : '') +
          '</div>' +
          '<div class="table-wrap"><table class="table">' +
            '<thead><tr><th>Folio</th><th>Cliente</th><th class="num">Total</th><th>Estado</th><th class="num">Fecha</th></tr></thead>' +
            '<tbody>' + (recientes.length ? recientes.map(function (v) {
              return '<tr class="recent-row" data-venta="' + v.id + '">' +
                '<td><strong class="mono">' + M.esc(v.folio) + '</strong></td>' +
                '<td><span class="nowrap">' + M.esc(v.clienteNombre || 'Público general') + '</span></td>' +
                '<td class="num"><strong>' + M.money(v.total) + '</strong></td>' +
                '<td>' + (v.estado === 'cancelada'
                  ? '<span class="badge badge-out">Cancelada</span>'
                  : '<span class="badge badge-ok">Pagada</span>') + '</td>' +
                '<td class="num muted nowrap">' + M.relativeDay(v.fecha) + '</td>' +
              '</tr>';
            }).join('') : '<tr><td colspan="5"><div class="empty-block" style="padding:30px"><h3>Aún no hay ventas</h3><p>Registra tu primera venta desde el punto de venta.</p></div></td></tr>') +
            '</tbody></table></div>' +
        '</section>' +

        '<section class="card">' +
          '<div class="card-head">' +
            '<div><h2 class="section-title">Inventario por categoría</h2><p class="section-sub">' + M.num(M.unidadesInventario()) + ' piezas · ' + M.money(valorInventario, { decimals: 0 }) + ' ' + valorEtiqueta + '</p></div>' +
            (puedeProv ? '<button class="link-btn" data-go="proveedores">Por pagar ' + M.money(M.totalPorPagar(), { decimals: 0 }) + ' ' + M.icon('arrowRight', 13) + '</button>' : '') +
          '</div>' +
          '<div class="card-body">' +
            (catList.length ? catList.map(function (c) {
              return '<div class="cat-row" data-cat="' + M.esc(c.nombre) + '" style="cursor:pointer">' +
                '<span class="cat-name">' + M.esc(c.nombre) + '</span>' +
                '<span class="cat-track"><span class="cat-fill" style="width:' + Math.max(4, Math.round((c.unidades / maxCat) * 100)) + '%"></span></span>' +
                '<span class="cat-val">' + M.num(c.unidades) + ' uds</span>' +
              '</div>';
            }).join('') : '<p class="muted small">Sin productos registrados.</p>') +
            (quickTiles ? '<div class="quick-grid mt-16">' + quickTiles + '</div>' : '') +
          '</div>' +
        '</section>' +
      '</div>';

    root.querySelectorAll('[data-go]').forEach(function (el) {
      el.addEventListener('click', function () { M.go(el.getAttribute('data-go')); });
    });
    root.querySelectorAll('[data-producto]').forEach(function (el) {
      el.addEventListener('click', function () { M.openProductoForm(el.getAttribute('data-producto')); });
    });
    root.querySelectorAll('[data-venta]').forEach(function (el) {
      el.addEventListener('click', function () { M.openVentaDetalle(el.getAttribute('data-venta')); });
    });
    root.querySelectorAll('[data-cat]').forEach(function (el) {
      el.addEventListener('click', function () { M.go('inventario', { cat: el.getAttribute('data-cat') }); });
    });    var nuevo = root.querySelector('[data-action="nuevo-producto"]');
    if (nuevo) nuevo.addEventListener('click', function () { M.openProductoForm(); });
    var entrada = root.querySelector('[data-action="entrada"]');
    if (entrada) entrada.addEventListener('click', function () { M.openEntrada(); });
  };

})(window.M);
