/* =========================================================
   Vista · Movimientos de inventario
   ========================================================= */
(function (M) {
  'use strict';

  M.views = M.views || {};

  M.movState = { q: '', tipo: 'todos' };

  var TIPOS = {
    entrada: { label: 'Entrada', className: 'badge-ok' },
    venta: { label: 'Venta', className: 'badge-accent' },
    ajuste: { label: 'Ajuste', className: 'badge-low' },
    cancelacion: { label: 'Cancelación', className: 'badge-watch' },
    salida: { label: 'Salida', className: 'badge-out' }
  };

  M.views.movimientos = function (root) {
    var f = M.movState;
    var puedeEditar = M.puede('movimientos', 'edit');
    var hace30 = M.addDays(new Date(), -30);
    var recientes = M.db.movimientos.filter(function (m) { return new Date(m.fecha) >= hace30; });

    var entradas = M.sum(recientes.filter(function (m) { return m.cantidad > 0; }), function (m) { return m.cantidad; });
    var salidas = Math.abs(M.sum(recientes.filter(function (m) { return m.cantidad < 0; }), function (m) { return m.cantidad; }));

    root.innerHTML =
      '<div class="page-head">' +
        '<div>' +
          '<h1>Movimientos</h1>' +
          '<p class="sub">Entradas, ventas, ajustes y cancelaciones. La bitácora completa de tu inventario.</p>' +
        '</div>' +
        '<div class="page-head-actions">' +
          (puedeEditar ? '<button class="btn btn-soft" id="mov-ajuste">' + M.icon('edit', 15) + ' Ajustar stock</button>' : '') +
          (puedeEditar ? '<button class="btn btn-primary" id="mov-entrada">' + M.icon('download', 16) + ' Registrar entrada</button>' : '') +
        '</div>' +
      '</div>' +

      (puedeEditar ? '' :
        '<div class="access-note">' + M.icon('lock', 16) +
          '<span>La bitácora es de consulta para tu rol. Los ajustes y entradas de inventario los registra el almacén o un administrador.</span></div>') +

      '<div class="card" style="margin-bottom:18px"><div class="card-body"><div class="mini-stats">' +
        '<div class="mini-stat"><div class="label">Movimientos · 30 días</div><div class="value">' + M.num(recientes.length) + '</div></div>' +
        '<div class="mini-stat"><div class="label">Piezas que entraron</div><div class="value" style="color:var(--green)">+' + M.num(entradas) + '</div></div>' +
        '<div class="mini-stat"><div class="label">Piezas que salieron</div><div class="value" style="color:var(--accent)">−' + M.num(salidas) + '</div></div>' +
        '<div class="mini-stat"><div class="label">Total histórico</div><div class="value">' + M.num(M.db.movimientos.length) + '</div></div>' +
      '</div></div></div>' +

      '<section class="card flush">' +
        '<div class="toolbar">' +
          '<div class="search-box">' + M.icon('search', 16) +
            '<input type="search" id="mov-search" placeholder="Buscar producto, motivo o referencia…" value="' + M.esc(f.q) + '" autocomplete="off">' +
          '</div>' +
          '<select id="mov-tipo" aria-label="Tipo de movimiento">' +
            '<option value="todos"' + (f.tipo === 'todos' ? ' selected' : '') + '>Todos los tipos</option>' +
            '<option value="entrada"' + (f.tipo === 'entrada' ? ' selected' : '') + '>Entradas</option>' +
            '<option value="venta"' + (f.tipo === 'venta' ? ' selected' : '') + '>Ventas</option>' +
            '<option value="ajuste"' + (f.tipo === 'ajuste' ? ' selected' : '') + '>Ajustes</option>' +
            '<option value="cancelacion"' + (f.tipo === 'cancelacion' ? ' selected' : '') + '>Cancelaciones</option>' +
          '</select>' +
          '<span class="count" id="mov-count"></span>' +
        '</div>' +
        '<div class="table-wrap"><table class="table">' +
          '<thead><tr><th>Fecha</th><th>Tipo</th><th>Producto</th><th class="num">Cantidad</th><th>Motivo</th><th>Referencia</th></tr></thead>' +
          '<tbody id="mov-tbody"></tbody>' +
        '</table></div>' +
      '</section>';

    var tbody = M.$('#mov-tbody', root);

    function filtrados() {
      return M.db.movimientos.filter(function (m) {
        if (f.tipo !== 'todos' && m.tipo !== f.tipo) return false;
        if (!f.q) return true;
        var p = M.producto(m.productoId);
        var text = [p ? p.nombre : '', p ? p.sku : '', m.motivo, m.ref].join(' ');
        return M.match(text, f.q);
      }).sort(function (a, b) { return new Date(b.fecha) - new Date(a.fecha); }).slice(0, 300);
    }

    function renderTable() {
      var list = filtrados();
      M.$('#mov-count', root).textContent = list.length + ' movimiento' + (list.length === 1 ? '' : 's');
      if (!list.length) {
        tbody.innerHTML = '<tr><td colspan="6"><div class="empty-block"><span class="ico">' + M.icon('movements', 30) + '</span>' +
          '<h3>Sin movimientos</h3><p>Aquí aparecerá cada entrada, venta y ajuste que hagas en el inventario.</p></div></td></tr>';
        return;
      }
      tbody.innerHTML = list.map(function (m) {
        var p = M.producto(m.productoId);
        var t = TIPOS[m.tipo] || { label: m.tipo, className: 'badge-neutral' };
        var tone = p ? M.tone(p.categoria) : { bg: '#efe1d3', ink: '#6b4326' };
        var signo = m.cantidad > 0 ? '+' : '';
        var color = m.cantidad > 0 ? 'var(--green)' : 'var(--accent)';
        return '<tr>' +
          '<td><div class="small nowrap">' + M.fmtDate(m.fecha) + '</div><div class="tiny muted">' + M.fmtTime(m.fecha) + '</div></td>' +
          '<td><span class="badge ' + t.className + '">' + t.label + '</span></td>' +
          '<td>' + (p
            ? '<div class="cell-product"><span class="thumb sm" style="--tone-bg:' + tone.bg + ';--tone-ink:' + tone.ink + '">' + M.esc(M.initials(p.nombre)) + '</span>' +
              '<div class="meta"><div class="small" style="font-weight:600">' + M.esc(p.nombre) + '</div><div class="tiny muted">' + M.esc(p.sku) + '</div></div></div>'
            : '<span class="muted small">Producto eliminado</span>') + '</td>' +
          '<td class="num" style="color:' + color + ';font-weight:700">' + signo + m.cantidad + '</td>' +
          '<td class="small muted">' + M.esc(m.motivo || '—') + '</td>' +
          '<td class="small mono">' + M.esc(m.ref || '—') + '</td>' +
        '</tr>';
      }).join('');
    }

    var search = M.$('#mov-search', root);
    search.addEventListener('input', M.debounce(function () {
      f.q = search.value.trim();
      renderTable();
    }, 120));
    M.$('#mov-tipo', root).addEventListener('change', function (e) { f.tipo = e.target.value; renderTable(); });

    var movEntrada = M.$('#mov-entrada', root);
    if (movEntrada) movEntrada.addEventListener('click', function () { M.openEntrada(); });
    var movAjuste = M.$('#mov-ajuste', root);
    if (movAjuste) movAjuste.addEventListener('click', function () { M.openAjuste(); });

    renderTable();
  };

  /* =========================================================
     Ajuste de stock
     ========================================================= */
  M.openAjuste = function (productoId) {
    if (!M.puede('movimientos', 'edit')) {
      M.toast('Tu rol solo puede consultar los movimientos.', 'warning');
      return;
    }
    var activos = M.db.productos;
    if (!activos.length) {
      M.toast('Primero crea un producto en el inventario.', 'warning');
      return;
    }
    var preselected = productoId && M.producto(productoId) ? productoId : activos[0].id;
    var prod = M.producto(preselected);

    M.modal({
      title: 'Ajustar stock',
      subtitle: 'Corrige el inventario después de un conteo físico o una merma.',
      size: 'md',
      body:
        '<form id="ajuste-form" class="form-grid" novalidate>' +
          '<label class="field span2"><span>Producto</span><select name="productoId">' +
            activos.map(function (p) {
              return '<option value="' + p.id + '"' + (p.id === preselected ? ' selected' : '') + '>' + M.esc(p.nombre) + ' · ' + M.esc(p.sku) + '</option>';
            }).join('') +
          '</select></label>' +
          '<label class="field"><span>Stock actual</span><input name="actual" type="text" value="' + prod.stock + ' piezas" disabled></label>' +
          '<label class="field"><span>Stock resultante <i class="req">*</i></span>' +
            '<input name="nuevo" type="number" min="0" step="1" value="' + prod.stock + '">' +
            '<small class="error">Ingresa un número igual o mayor a cero.</small></label>' +
          '<label class="field span2"><span>Motivo <i class="req">*</i></span>' +
            '<input name="motivo" value="" placeholder="Ej. Conteo físico, pieza dañada, merma…">' +
            '<small class="error">Explica el motivo del ajuste.</small></label>' +
          '<div class="span2" id="ajuste-hint"></div>' +
        '</form>',
      footer:
        '<button class="btn btn-soft" data-x="cancel">Cancelar</button>' +
        '<button class="btn btn-primary" type="submit" form="ajuste-form">' + M.icon('check', 16) + ' Aplicar ajuste</button>',
      onMount: function (m) {
        m.el.querySelector('[data-x="cancel"]').addEventListener('click', m.close);
        var form = M.$('#ajuste-form', m.el);
        var select = form.querySelector('[name="productoId"]');
        var actual = form.querySelector('[name="actual"]');
        var nuevo = form.querySelector('[name="nuevo"]');
        var hint = M.$('#ajuste-hint', m.el);

        function paint() {
          var p = M.producto(select.value);
          if (!p) return;
          actual.value = p.stock + ' piezas';
          hint.innerHTML = '<div class="confirm-detail" style="background:var(--surface-2);color:var(--ink-2)">' +
            'Al guardar se registrará un ajuste con la diferencia entre el stock actual y el nuevo.</div>';
        }
        select.addEventListener('change', function () {
          var p = M.producto(select.value);
          nuevo.value = p ? p.stock : 0;
          paint();
        });
        paint();

        form.addEventListener('submit', function (e) {
          e.preventDefault();
          var p = M.producto(select.value);
          var motivoWrap = form.querySelector('[name="motivo"]').closest('.field');
          var motivo = form.querySelector('[name="motivo"]').value.trim();
          if (!motivo) {
            motivoWrap.classList.add('invalid');
            form.querySelector('[name="motivo"]').focus();
            return;
          }
          var destino = Math.round(Number(nuevo.value));
          if (!(destino >= 0)) {
            form.querySelector('[name="nuevo"]').closest('.field').classList.add('invalid');
            return;
          }
          var delta = destino - Number(p.stock);
          if (!delta) {
            M.toast('El stock no cambió; no se registró ningún ajuste.', 'info');
            m.close();
            return;
          }
          var mov = M.ajustarStock(p.id, delta, motivo, '');
          M.toast('Ajuste aplicado: ' + (delta > 0 ? '+' : '') + delta + ' piezas en ' + p.nombre + '.', 'success');
          m.close();
          M.renderCurrent();
        });
      }
    });
  };

})(window.M);
