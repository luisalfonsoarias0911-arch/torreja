/* =========================================================
   Vista · Reportes y análisis
   ========================================================= */
(function (M) {
  'use strict';

  M.views = M.views || {};

  var hoy = M.isoDate(new Date());
  M.repState = M.repState || { from: M.isoDate(M.addDays(new Date(), -29)), to: hoy };

  M.views.reportes = function (root) {
    var st = M.repState;
    if (!st.page) st.page = 1;
    if ([10, 25, 50].indexOf(Number(st.perPage)) === -1) st.perPage = 10;
    if (typeof st.q !== 'string') st.q = '';
    var from = M.startOfDay(new Date(st.from + 'T00:00:00'));
    var to = M.startOfDay(new Date(st.to + 'T00:00:00'));
    if (isNaN(from.getTime())) from = M.startOfDay(M.addDays(new Date(), -29));
    if (isNaN(to.getTime())) to = M.startOfDay(new Date());
    if (from > to) { var tmp = from; from = to; to = tmp; }
    var toEnd = M.addDays(to, 1);
    var dias = Math.max(1, Math.round((toEnd - from) / 86400000));
    var prevFrom = M.addDays(from, -dias);
    var prevEnd = from;

    function enRango(v, a, b) {
      var d = new Date(v.fecha);
      return d >= a && d < b;
    }

    var pagadas = M.ventasPagadas();
    var ventas = pagadas.filter(function (v) { return enRango(v, from, toEnd); });
    var previas = pagadas.filter(function (v) { return enRango(v, prevFrom, prevEnd); });
    var todas = M.db.ventas.filter(function (v) { return enRango(v, from, toEnd); });

    var ingresos = M.sum(ventas, function (v) { return v.total; });
    var ingPrev = M.sum(previas, function (v) { return v.total; });
    var unidades = M.sum(ventas, function (v) { return M.sum(v.items, function (it) { return it.cantidad; }); });
    var costoTotal = M.sum(ventas, function (v) { return v.costo; });
    var utilidad = ingresos - costoTotal;
    var ticket = ventas.length ? ingresos / ventas.length : 0;
    var ticketPrev = previas.length ? ingPrev / previas.length : 0;
    var descuentos = M.sum(ventas, function (v) { return v.descuento; });
    var ivaTotal = M.sum(ventas, function (v) { return v.iva; });
    var margenPct = ingresos ? (utilidad / ingresos) * 100 : 0;

    function deltaHTML(cur, prev) {
      if (!prev) return '<span class="delta flat">' + (cur ? 'Sin comparativo' : 'Sin datos') + '</span>';
      var d = ((cur - prev) / prev) * 100;
      var cls = Math.abs(d) < 0.5 ? 'flat' : d > 0 ? 'up' : 'down';
      return '<span class="delta ' + cls + '">' + (d > 0 ? '+' : '') + d.toFixed(1) + '%</span>';
    }

    /* serie diaria */
    var labels = [], values = [];
    for (var i = 0; i < dias; i++) {
      var d = M.addDays(from, i);
      var dEnd = M.addDays(d, 1);
      labels.push(M.fmtDate(d, 'short'));
      values.push(M.sum(pagadas.filter(function (v) { return enRango(v, d, dEnd); }), function (v) { return v.total; }));
    }

    /* top productos */
    var prodMap = {};
    ventas.forEach(function (v) {
      v.items.forEach(function (it) {
        var key = it.productoId || it.nombre;
        if (!prodMap[key]) prodMap[key] = { nombre: it.nombre, sku: it.sku, unidades: 0, ingresos: 0, costo: 0 };
        prodMap[key].unidades += Number(it.cantidad) || 0;
        prodMap[key].ingresos += (Number(it.precio) || 0) * (Number(it.cantidad) || 0);
        prodMap[key].costo += (Number(it.costo) || 0) * (Number(it.cantidad) || 0);
      });
    });
    var top = Object.keys(prodMap).map(function (k) { return prodMap[k]; })
      .sort(function (a, b) { return b.ingresos - a.ingresos; }).slice(0, 8);

    /* categorías */
    var catMap = {};
    ventas.forEach(function (v) {
      v.items.forEach(function (it) {
        var p = M.producto(it.productoId);
        var cat = p ? p.categoria : 'Otros';
        catMap[cat] = (catMap[cat] || 0) + (Number(it.precio) || 0) * (Number(it.cantidad) || 0);
      });
    });
    var catItems = Object.keys(catMap).map(function (k, idx) {
      return { label: k, value: catMap[k], color: M.chartColors[idx % M.chartColors.length] };
    }).sort(function (a, b) { return b.value - a.value; });

    /* métodos de pago */
    var metMap = {};
    ventas.forEach(function (v) { metMap[v.metodo] = (metMap[v.metodo] || 0) + v.total; });
    var metItems = Object.keys(metMap).map(function (k, idx) {
      return { label: k, value: metMap[k], color: M.chartColors[(idx + 2) % M.chartColors.length] };
    }).sort(function (a, b) { return b.value - a.value; });

    var ventasOrden = ventas.slice().sort(function (a, b) { return new Date(b.fecha) - new Date(a.fecha); });

    var hoyIso = M.isoDate(new Date());
    var activePreset = '';
    if (st.to === hoyIso) {
      if (dias === 7) activePreset = '7';
      else if (dias === 30) activePreset = '30';
      else if (dias === 90) activePreset = '90';
      var ahora = new Date();
      if (from.getDate() === 1 && from.getMonth() === ahora.getMonth() && from.getFullYear() === ahora.getFullYear()) activePreset = 'mes';
    }
    if (M.db.ventas.length) {
      var primeraVenta = new Date(Math.min.apply(null, M.db.ventas.map(function (x) { return new Date(x.fecha); })));
      if (st.from === M.isoDate(primeraVenta)) activePreset = 'todo';
    }

    function rangeBarHTML(prefix, extraClass) {
      return '<div class="range-bar' + (extraClass ? ' ' + extraClass : '') + '" id="' + prefix + '-bar">' +
        '<div class="segmented" id="' + prefix + '-presets">' +
          '<button data-days="7" class="' + (activePreset === '7' ? 'active' : '') + '">7 días</button>' +
          '<button data-days="30" class="' + (activePreset === '30' ? 'active' : '') + '">30 días</button>' +
          '<button data-days="90" class="' + (activePreset === '90' ? 'active' : '') + '">90 días</button>' +
          '<button data-days="mes" class="' + (activePreset === 'mes' ? 'active' : '') + '">Este mes</button>' +
          '<button data-days="todo" class="' + (activePreset === 'todo' ? 'active' : '') + '">Todo</button>' +
        '</div>' +
        '<span class="spacer"></span>' +
        '<div class="field"><span>Desde</span><input type="date" id="' + prefix + '-from" value="' + M.isoDate(from) + '"></div>' +
        '<div class="field"><span>Hasta</span><input type="date" id="' + prefix + '-to" value="' + M.isoDate(to) + '"></div>' +
        '<button class="btn btn-soft btn-sm" id="' + prefix + '-apply">Aplicar</button>' +
        '<span class="muted small nowrap">' + dias + ' día' + (dias === 1 ? '' : 's') + '</span>' +
      '</div>';
    }

    root.innerHTML =
      '<div class="page-head">' +
        '<div>' +
          '<h1>Reportes</h1>' +
          '<p class="sub">Analiza el desempeño del periodo: ingresos, utilidad, productos y formas de pago.</p>' +
        '</div>' +
        '<div class="page-head-actions">' +
          '<button class="btn btn-soft" id="rep-export">' + M.icon('download', 15) + ' Exportar ventas</button>' +
        '</div>' +
      '</div>' +

      rangeBarHTML('rep') +

      '<div class="kpi-grid">' +
        '<article class="kpi">' +
          '<div class="kpi-top"><span class="kpi-label">Ingresos del periodo</span><span class="kpi-icon">' + M.icon('dollar', 17) + '</span></div>' +
          '<div class="kpi-value">' + M.money(ingresos, { decimals: 0 }) + '</div>' +
          '<div class="kpi-foot">' + deltaHTML(ingresos, ingPrev) + '<span>vs. periodo anterior</span></div>' +
        '</article>' +
        '<article class="kpi">' +
          '<div class="kpi-top"><span class="kpi-label">Ventas cerradas</span><span class="kpi-icon blue">' + M.icon('ticket', 17) + '</span></div>' +
          '<div class="kpi-value">' + M.num(ventas.length) + '</div>' +
          '<div class="kpi-foot">' + deltaHTML(ventas.length, previas.length) + '<span>' + M.num(unidades) + ' piezas vendidas</span></div>' +
        '</article>' +
        '<article class="kpi">' +
          '<div class="kpi-top"><span class="kpi-label">Ticket promedio</span><span class="kpi-icon green">' + M.icon('trendUp', 17) + '</span></div>' +
          '<div class="kpi-value">' + M.money(ticket, { decimals: 0 }) + '</div>' +
          '<div class="kpi-foot">' + deltaHTML(ticket, ticketPrev) + '<span>por venta</span></div>' +
        '</article>' +
        '<article class="kpi">' +
          '<div class="kpi-top"><span class="kpi-label">Utilidad bruta</span><span class="kpi-icon amber">' + M.icon('chart', 17) + '</span></div>' +
          '<div class="kpi-value">' + M.money(utilidad, { decimals: 0 }) + '</div>' +
          '<div class="kpi-foot"><span class="delta ' + (margenPct >= 30 ? 'up' : 'flat') + '">' + M.pct(margenPct) + '</span><span>de margen sobre ventas</span></div>' +
        '</article>' +
      '</div>' +

      '<section class="card mt-24">' +
        '<div class="chart-head">' +
          '<div><h2 class="section-title">Ventas por día</h2><p class="section-sub">Ingresos cobrados entre ' + M.fmtDate(from) + ' y ' + M.fmtDate(to) + '</p></div>' +
          '<span class="chip" style="background:var(--surface-3);color:var(--ink-2)">' + M.money(ingresos, { decimals: 0 }) + '</span>' +
        '</div>' +
        M.barChart({ labels: labels, values: values, height: 230, color: '#6d4a33' }) +
      '</section>' +

      '<div class="grid grid-2 mt-24">' +
        '<section class="card">' +
          '<div class="card-head"><div><h2 class="section-title">Productos más vendidos</h2><p class="section-sub">Por ingresos generados en el periodo</p></div></div>' +
          '<div class="table-wrap"><table class="table">' +
            '<thead><tr><th>#</th><th>Producto</th><th class="num">Uds</th><th class="num">Ingresos</th></tr></thead>' +
            '<tbody>' + (top.length ? top.map(function (t, i) {
              var prod = M.db.productos.find(function (p) { return p.nombre === t.nombre; });
              var tone = M.tone(prod ? prod.categoria : 'Otros');
              return '<tr>' +
                '<td><span class="rank-num">' + (i + 1) + '</span></td>' +
                '<td><div class="cell-product">' + (prod ? M.productThumb(prod, 'sm') :
                  '<span class="thumb sm" style="--tone-bg:' + tone.bg + ';--tone-ink:' + tone.ink + '">' + M.esc(M.initials(t.nombre)) + '</span>') +
                  '<div class="meta"><div class="small" style="font-weight:600">' + M.esc(t.nombre) + '</div><div class="tiny muted">' + M.esc(t.sku || '') + '</div></div></div></td>' +
                '<td class="num">' + M.num(t.unidades) + '</td>' +
                '<td class="num"><strong>' + M.money(t.ingresos, { decimals: 0 }) + '</strong></td>' +
              '</tr>';
            }).join('') : '<tr><td colspan="4"><div class="empty-block" style="padding:34px 20px"><h3>Sin ventas en el periodo</h3><p>Prueba con otro rango de fechas.</p></div></td></tr>') +
            '</tbody></table></div>' +
        '</section>' +

        '<section class="card">' +
          '<div class="card-head"><div><h2 class="section-title">Ingresos por categoría</h2><p class="section-sub">Participación en las ventas del periodo</p></div></div>' +
          '<div class="donut-wrap">' +
            M.donut({
              items: catItems,
              centerValue: M.compactMoney(ingresos),
              centerLabel: 'ingresos',
              size: 172,
              formatter: function (v) { return M.money(v, { decimals: 0 }); }
            }) +
            '<div class="donut-legend">' +
              (catItems.length ? M.legend(catItems.map(function (c) {
                return { label: c.label, color: c.color, value: M.pct(ingresos ? (c.value / ingresos) * 100 : 0, 0) };
              })) : '<p class="muted small">Sin datos en el periodo.</p>') +
            '</div>' +
          '</div>' +
        '</section>' +
      '</div>' +

      '<div class="grid grid-2 mt-24">' +
        '<section class="card">' +
          '<div class="card-head"><div><h2 class="section-title">Formas de pago</h2><p class="section-sub">Cómo pagan tus clientes</p></div></div>' +
          '<div class="donut-wrap">' +
            M.donut({
              items: metItems,
              centerValue: M.num(ventas.length),
              centerLabel: 'tickets',
              size: 172,
              formatter: function (v) { return M.money(v, { decimals: 0 }); }
            }) +
            '<div class="donut-legend">' +
              (metItems.length ? M.legend(metItems.map(function (c) {
                return { label: c.label, color: c.color, value: M.money(c.value, { decimals: 0 }) };
              })) : '<p class="muted small">Sin datos en el periodo.</p>') +
            '</div>' +
          '</div>' +
        '</section>' +

        '<section class="card">' +
          '<div class="card-head"><div><h2 class="section-title">Resumen financiero</h2><p class="section-sub">Desglose del periodo seleccionado</p></div></div>' +
          '<div class="card-body">' +
            '<div class="stat-line"><span class="muted">Ventas brutas</span><span>' + M.money(ingresos + descuentos) + '</span></div>' +
            '<div class="stat-line"><span class="muted">Descuentos otorgados</span><span style="color:var(--accent)">−' + M.money(descuentos) + '</span></div>' +
            '<div class="stat-line"><span class="muted">IVA incluido (' + M.db.config.iva + '%)</span><span>' + M.money(ivaTotal) + '</span></div>' +
            '<div class="stat-line"><span class="muted">Costo de lo vendido</span><span>' + M.money(costoTotal) + '</span></div>' +
            '<div class="stat-line" style="border-top:1px solid var(--line);border-bottom:0;padding-top:11px;font-size:13px"><strong>Utilidad bruta</strong><strong style="color:var(--green)">' + M.money(utilidad) + '</strong></div>' +
            '<div class="stat-line" style="border-bottom:0"><span class="muted">Margen</span><strong>' + M.pct(margenPct) + '</strong></div>' +
            (todas.length !== ventas.length ? '<p class="tiny muted mt-12">' + (todas.length - ventas.length) + ' venta(s) cancelada(s) excluida(s) del cálculo.</p>' : '') +
          '</div>' +
        '</section>' +
      '</div>' +

      '<section class="card flush mt-24">' +
        '<div class="card-head" style="padding-bottom:14px">' +
          '<div><h2 class="section-title">Detalle de ventas</h2><p class="section-sub" id="rep-det-sub">' + ventasOrden.length + ' venta' + (ventasOrden.length === 1 ? '' : 's') + ' · haz clic para ver el ticket</p></div>' +
        '</div>' +
        rangeBarHTML('det', 'detail-range') +
        '<div class="detail-toolbar">' +
          '<div class="search-box">' + M.icon('search', 16) +
            '<input type="search" id="rep-det-search" placeholder="Buscar folio, cliente o forma de pago…" value="' + M.esc(st.q) + '" autocomplete="off">' +
          '</div>' +
          '<label class="perpage">Mostrar <select id="rep-det-perpage">' +
            [10, 25, 50].map(function (n) {
              return '<option value="' + n + '"' + (Number(st.perPage) === n ? ' selected' : '') + '>' + n + '</option>';
            }).join('') +
          '</select> por página</label>' +
        '</div>' +
        '<div class="table-wrap"><table class="table">' +
          '<thead><tr><th>Folio</th><th>Fecha</th><th>Cliente</th><th>Pago</th><th class="num">Piezas</th><th class="num">Total</th><th>Estado</th></tr></thead>' +
          '<tbody id="rep-det-body"></tbody>' +
        '</table></div>' +
        '<div id="rep-det-pager"></div>' +
      '</section>';

    /* ---------- eventos ---------- */
    var detBody = M.$('#rep-det-body', root);
    var detPager = M.$('#rep-det-pager', root);
    var detSub = M.$('#rep-det-sub', root);
    var detSearch = M.$('#rep-det-search', root);
    var detPer = M.$('#rep-det-perpage', root);

    function aplicarRango(f, t) {
      st.from = f;
      st.to = t;
      st.page = 1;
      M.renderCurrent();
    }

    function bindRangeBar(prefix) {
      var presets = M.$('#' + prefix + '-presets', root);
      if (!presets) return;
      presets.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-days]');
        if (!btn) return;
        var v = btn.getAttribute('data-days');
        var today = new Date();
        if (v === 'todo') {
          var primera = M.db.ventas.length
            ? new Date(Math.min.apply(null, M.db.ventas.map(function (x) { return new Date(x.fecha); })))
            : M.addDays(today, -30);
          aplicarRango(M.isoDate(primera), M.isoDate(today));
        } else if (v === 'mes') {
          aplicarRango(M.isoDate(new Date(today.getFullYear(), today.getMonth(), 1)), M.isoDate(today));
        } else {
          var n = Number(v);
          aplicarRango(M.isoDate(M.addDays(today, -(n - 1))), M.isoDate(today));
        }
      });
      M.$('#' + prefix + '-apply', root).addEventListener('click', function () {
        var f = M.$('#' + prefix + '-from', root).value;
        var t = M.$('#' + prefix + '-to', root).value;
        if (!f || !t) { M.toast('Selecciona ambas fechas.', 'warning'); return; }
        aplicarRango(f, t);
      });
      M.$('#' + prefix + '-to', root).addEventListener('change', function () {
        var f = M.$('#' + prefix + '-from', root).value;
        var t = M.$('#' + prefix + '-to', root).value;
        if (f && t) aplicarRango(f, t);
      });
    }
    bindRangeBar('rep');
    bindRangeBar('det');

    function detalleFiltrado() {
      var q = (st.q || '').toLowerCase();
      if (!q) return ventasOrden;
      return ventasOrden.filter(function (v) {
        return String(v.folio || '').toLowerCase().indexOf(q) !== -1 ||
          String(v.clienteNombre || '').toLowerCase().indexOf(q) !== -1 ||
          String(v.metodo || '').toLowerCase().indexOf(q) !== -1;
      });
    }

    function pageList(current, total) {
      var out = [];
      if (total <= 7) {
        for (var i = 1; i <= total; i++) out.push(i);
        return out;
      }
      out.push(1);
      var start = Math.max(2, current - 1);
      var end = Math.min(total - 1, current + 1);
      if (start > 2) out.push('gap');
      for (var j = start; j <= end; j++) out.push(j);
      if (end < total - 1) out.push('gap');
      out.push(total);
      return out;
    }

    function renderDetalle() {
      var list = detalleFiltrado();
      var perPage = Number(st.perPage) || 10;
      var total = list.length;
      var pages = Math.max(1, Math.ceil(total / perPage));
      var page = Math.min(Math.max(1, Number(st.page) || 1), pages);
      st.page = page;
      var start = (page - 1) * perPage;
      var slice = list.slice(start, start + perPage);
      var q = (st.q || '').trim();

      detSub.textContent = (q
        ? total + ' de ' + ventasOrden.length + ' ventas'
        : total + ' venta' + (total === 1 ? '' : 's')) + ' · haz clic para ver el ticket';

      if (!slice.length) {
        detBody.innerHTML = '<tr><td colspan="7"><div class="empty-block" style="padding:34px 20px"><h3>' +
          (q ? 'Sin resultados para “' + M.esc(q) + '”' : 'Sin ventas registradas') +
          '</h3><p>' + (q ? 'Prueba con otro folio, cliente o forma de pago.' : 'Cambia el rango de fechas o registra una nueva venta.') + '</p></div></td></tr>';
      } else {
        detBody.innerHTML = slice.map(function (v) {
          return '<tr data-venta="' + v.id + '" style="cursor:pointer">' +
            '<td><strong class="mono">' + M.esc(v.folio) + '</strong></td>' +
            '<td class="small nowrap">' + M.fmtDate(v.fecha) + ' <span class="muted">' + M.fmtTime(v.fecha) + '</span></td>' +
            '<td class="small">' + M.esc(v.clienteNombre || 'Público general') + '</td>' +
            '<td class="small muted">' + M.esc(v.metodo) + '</td>' +
            '<td class="num">' + M.sum(v.items, function (it) { return it.cantidad; }) + '</td>' +
            '<td class="num"><strong>' + M.money(v.total) + '</strong></td>' +
            '<td><span class="badge ' + (v.estado === 'cancelada' ? 'badge-out' : 'badge-ok') + '">' + (v.estado === 'cancelada' ? 'Cancelada' : 'Pagada') + '</span></td>' +
          '</tr>';
        }).join('');
      }

      if (!total) {
        detPager.innerHTML = '<div class="pager"><span class="pager-info">Sin ventas que mostrar.</span></div>';
        return;
      }

      var nums = pageList(page, pages).map(function (n) {
        if (n === 'gap') return '<span class="pager-gap">…</span>';
        return '<button class="pager-btn' + (n === page ? ' active' : '') + '" data-page="' + n + '"' + (n === page ? ' aria-current="page"' : '') + '>' + n + '</button>';
      }).join('');

      detPager.innerHTML = '<div class="pager">' +
        '<span class="pager-info">Mostrando <strong>' + (start + 1) + '–' + (start + slice.length) + '</strong> de <strong>' + total + '</strong> ventas</span>' +
        '<div class="pager-controls">' +
          '<button class="pager-btn pager-arrow" data-page="' + (page - 1) + '"' + (page <= 1 ? ' disabled' : '') + ' aria-label="Página anterior">' + M.icon('chevronLeft', 15) + '</button>' +
          nums +
          '<button class="pager-btn pager-arrow" data-page="' + (page + 1) + '"' + (page >= pages ? ' disabled' : '') + ' aria-label="Página siguiente">' + M.icon('chevronRight', 15) + '</button>' +
        '</div>' +
      '</div>';
    }

    detBody.addEventListener('click', function (e) {
      var tr = e.target.closest('[data-venta]');
      if (tr) M.openVentaDetalle(tr.getAttribute('data-venta'));
    });
    detPager.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-page]');
      if (!btn || btn.disabled) return;
      var p = Number(btn.getAttribute('data-page'));
      if (!isFinite(p) || p < 1) return;
      st.page = p;
      renderDetalle();
    });
    detSearch.addEventListener('input', M.debounce(function () {
      st.q = detSearch.value.trim();
      st.page = 1;
      renderDetalle();
    }, 140));
    detPer.addEventListener('change', function () {
      st.perPage = Number(detPer.value) || 10;
      st.page = 1;
      renderDetalle();
    });

    M.$('#rep-export', root).addEventListener('click', function () {
      var rows = [['Folio', 'Fecha', 'Cliente', 'Método', 'Piezas', 'Subtotal', 'Descuento', 'IVA', 'Total', 'Costo', 'Utilidad', 'Estado']];
      todas.forEach(function (v) {
        rows.push([
          v.folio, M.isoDate(v.fecha) + ' ' + M.fmtTime(v.fecha), v.clienteNombre || 'Público general', v.metodo,
          M.sum(v.items, function (it) { return it.cantidad; }), v.subtotal, v.descuento, v.iva, v.total, v.costo,
          Math.round((v.total - v.costo) * 100) / 100, v.estado
        ]);
      });
      M.download('ventas-' + M.isoDate(from) + '_' + M.isoDate(to) + '.csv', '\uFEFF' + M.toCSV(rows), 'text/csv');
      M.toast('Reporte de ventas exportado.', 'success');
    });

    renderDetalle();
  };

})(window.M);
