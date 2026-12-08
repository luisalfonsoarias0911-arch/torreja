/* =========================================================
   Vista · Clientes
   ========================================================= */
(function (M) {
  'use strict';

  M.views = M.views || {};

  M.cliState = { q: '', tipo: 'todos' };

  M.views.clientes = function (root) {
    var f = M.cliState;
    var puedeEditar = M.puede('clientes', 'edit');
    var puedeVender = M.puede('ventas', 'edit');
    var stats = M.clientesStats().sort(function (a, b) { return b.total - a.total; });

    var totalVendido = M.sum(stats, function (s) { return s.total; });
    var conCompras = stats.filter(function (s) { return s.compras > 0; }).length;
    var ticketProm = M.sum(stats, function (s) { return s.compras; })
      ? totalVendido / M.sum(stats, function (s) { return s.compras; }) : 0;

    root.innerHTML =
      '<div class="page-head">' +
        '<div>' +
          '<h1>Clientes</h1>' +
          '<p class="sub">Historial de compras, contacto y preferencias de tus clientes.</p>' +
        '</div>' +
        '<div class="page-head-actions">' +
          (puedeEditar ? '<button class="btn btn-primary" id="cli-nuevo">' + M.icon('plus', 16) + ' Nuevo cliente</button>' : '') +
        '</div>' +
      '</div>' +

      (puedeEditar ? '' :
        '<div class="access-note">' + M.icon('lock', 16) +
          '<span>Tu rol puede consultar el directorio y el historial de compras, pero no modificar clientes.</span></div>') +

      '<div class="card" style="margin-bottom:18px"><div class="card-body"><div class="mini-stats">' +
        '<div class="mini-stat"><div class="label">Clientes registrados</div><div class="value">' + M.num(stats.length) + '</div></div>' +
        '<div class="mini-stat"><div class="label">Han comprado</div><div class="value">' + M.num(conCompras) + '</div></div>' +
        '<div class="mini-stat"><div class="label">Ticket promedio</div><div class="value">' + M.money(ticketProm, { decimals: 0 }) + '</div></div>' +
        '<div class="mini-stat"><div class="label">Ingresos de clientes</div><div class="value">' + M.money(totalVendido, { decimals: 0 }) + '</div></div>' +
      '</div></div></div>' +

      '<section class="card flush">' +
        '<div class="toolbar">' +
          '<div class="search-box">' + M.icon('search', 16) +
            '<input type="search" id="cli-search" placeholder="Buscar por nombre, teléfono o correo…" value="' + M.esc(f.q) + '" autocomplete="off">' +
          '</div>' +
          '<select id="cli-tipo" aria-label="Filtrar clientes">' +
            '<option value="todos"' + (f.tipo === 'todos' ? ' selected' : '') + '>Todos los clientes</option>' +
            '<option value="con"' + (f.tipo === 'con' ? ' selected' : '') + '>Con compras</option>' +
            '<option value="sin"' + (f.tipo === 'sin' ? ' selected' : '') + '>Sin compras</option>' +
          '</select>' +
          '<span class="count" id="cli-count"></span>' +
        '</div>' +
        '<div class="table-wrap"><table class="table">' +
          '<thead><tr><th>Cliente</th><th>Contacto</th><th class="num">Compras</th><th class="num">Total comprado</th><th>Última compra</th><th class="actions">Acciones</th></tr></thead>' +
          '<tbody id="cli-tbody"></tbody>' +
        '</table></div>' +
      '</section>';

    var tbody = M.$('#cli-tbody', root);

    function filtrados() {
      return stats.filter(function (s) {
        var c = s.cliente;
        if (f.tipo === 'con' && s.compras === 0) return false;
        if (f.tipo === 'sin' && s.compras > 0) return false;
        if (!f.q) return true;
        return M.match(c.nombre, f.q) || M.match(c.telefono, f.q) || M.match(c.email, f.q) || M.match(c.direccion, f.q);
      });
    }

    function renderTable() {
      var list = filtrados();
      M.$('#cli-count', root).textContent = list.length + ' de ' + stats.length + ' clientes';
      if (!list.length) {
        tbody.innerHTML = '<tr><td colspan="6"><div class="empty-block"><span class="ico">' + M.icon('users', 30) + '</span>' +
          '<h3>Sin clientes que mostrar</h3><p>Registra a tus clientes para dar seguimiento a sus compras y preferencias.</p>' +
          (puedeEditar ? '<button class="btn btn-primary btn-sm" id="cli-empty-nuevo">' + M.icon('plus', 14) + ' Nuevo cliente</button>' : '') + '</div></td></tr>';
        return;
      }
      tbody.innerHTML = list.map(function (s) {
        var c = s.cliente;
        var t = M.tone(c.nombre);
        return '<tr data-cliente="' + c.id + '" style="cursor:pointer">' +
          '<td><div class="client-cell">' +
            '<span class="client-avatar" style="--tone-bg:' + t.bg + ';--tone-ink:' + t.ink + '">' + M.esc(M.initials(c.nombre)) + '</span>' +
            '<div><div class="name" style="font-weight:600">' + M.esc(c.nombre) + '</div>' +
            '<div class="tiny muted">' + M.esc(c.direccion || 'Sin dirección') + '</div></div>' +
          '</div></td>' +
          '<td><div class="small">' + M.esc(c.telefono || '—') + '</div><div class="tiny muted">' + M.esc(c.email || '') + '</div></td>' +
          '<td class="num">' + (s.compras ? '<span class="badge badge-neutral badge-plain">' + s.compras + '</span>' : '<span class="muted">—</span>') + '</td>' +
          '<td class="num"><strong>' + M.money(s.total, { decimals: 0 }) + '</strong></td>' +
          '<td class="small muted nowrap">' + (s.ultima ? M.relativeDay(s.ultima) : 'Sin compras') + '</td>' +
          '<td class="actions">' +
            '<button class="icon-btn" data-view="' + c.id + '" title="Ver historial">' + M.icon('ticket', 15) + '</button>' +
            (puedeEditar ? '<button class="icon-btn" data-edit="' + c.id + '" title="Editar cliente">' + M.icon('edit', 15) + '</button>' +
            '<button class="icon-btn danger" data-del="' + c.id + '" title="Eliminar cliente">' + M.icon('trash', 15) + '</button>' : '') +
          '</td>' +
        '</tr>';
      }).join('');
    }

    var search = M.$('#cli-search', root);
    search.addEventListener('input', M.debounce(function () {
      f.q = search.value.trim();
      renderTable();
    }, 120));
    M.$('#cli-tipo', root).addEventListener('change', function (e) { f.tipo = e.target.value; renderTable(); });

    tbody.addEventListener('click', function (e) {
      var view = e.target.closest('[data-view]');
      var edit = e.target.closest('[data-edit]');
      var del = e.target.closest('[data-del]');
      var emptyNew = e.target.closest('#cli-empty-nuevo');
      if (emptyNew && puedeEditar) return M.openClienteForm();
      if (view) return M.openClienteDetalle(view.getAttribute('data-view'));
      if (edit && puedeEditar) return M.openClienteForm(edit.getAttribute('data-edit'));
      if (del && puedeEditar) {
        e.stopPropagation();
        var c = M.cliente(del.getAttribute('data-del'));
        if (!c) return;
        var compras = M.ventasPagadas().filter(function (v) { return v.clienteId === c.id; }).length;
        M.confirm({
          title: '¿Eliminar a ' + c.nombre + '?',
          message: 'Se eliminará el registro del cliente. Las ventas históricas conservarán su nombre.',
          detail: compras ? 'Tiene ' + compras + ' compra(s) registradas.' : '',
          confirmText: 'Eliminar cliente',
          danger: true
        }).then(function (ok) {
          if (!ok) return;
          M.db.clientes = M.db.clientes.filter(function (x) { return x.id !== c.id; });
          M.db.ventas.forEach(function (v) { if (v.clienteId === c.id) v.clienteId = null; });
          M.persist();
          M.toast('Cliente eliminado.', 'success');
          M.renderCurrent();
        });
        return;
      }
      var row = e.target.closest('[data-cliente]');
      if (row) M.openClienteDetalle(row.getAttribute('data-cliente'));
    });

    var btnNuevo = M.$('#cli-nuevo', root);
    if (btnNuevo) btnNuevo.addEventListener('click', function () { M.openClienteForm(); });

    renderTable();
  };

  /* =========================================================
     Alta / edición
     ========================================================= */
  M.openClienteForm = function (id) {
    if (!M.puede('clientes', 'edit')) {
      M.toast('Tu rol solo puede consultar clientes.', 'warning');
      return;
    }
    var c = id ? M.cliente(id) : null;
    var editando = !!c;
    var v = c || { nombre: '', telefono: '', email: '', direccion: '', notas: '' };

    M.modal({
      title: editando ? 'Editar cliente' : 'Nuevo cliente',
      subtitle: editando ? 'Actualiza los datos de contacto.' : 'Registra los datos para dar seguimiento a sus compras.',
      size: 'md',
      body:
        '<form id="cli-form" class="form-grid" novalidate>' +
          '<label class="field span2"><span>Nombre completo <i class="req">*</i></span>' +
            '<input name="nombre" value="' + M.esc(v.nombre) + '" placeholder="Ej. Ana Lucía Herrera" autocomplete="off">' +
            '<small class="error">Escribe el nombre del cliente.</small></label>' +
          '<label class="field"><span>Teléfono</span>' +
            '<input name="telefono" value="' + M.esc(v.telefono) + '" placeholder="55 0000 0000" autocomplete="off"></label>' +
          '<label class="field"><span>Correo electrónico</span>' +
            '<input name="email" type="email" value="' + M.esc(v.email) + '" placeholder="cliente@correo.com" autocomplete="off"></label>' +
          '<label class="field span2"><span>Dirección</span>' +
            '<input name="direccion" value="' + M.esc(v.direccion) + '" placeholder="Calle, número, colonia"></label>' +
          '<label class="field span2"><span>Notas</span>' +
            '<textarea name="notas" placeholder="Preferencias, entregas, referencias…">' + M.esc(v.notas) + '</textarea></label>' +
        '</form>',
      footer:
        '<button class="btn btn-soft" data-x="cancel">Cancelar</button>' +
        '<button class="btn btn-primary" type="submit" form="cli-form">' + M.icon('check', 16) + ' ' + (editando ? 'Guardar cambios' : 'Crear cliente') + '</button>',
      onMount: function (m) {
        m.el.querySelector('[data-x="cancel"]').addEventListener('click', m.close);
        var form = M.$('#cli-form', m.el);
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          var d = M.formData(form);
          if (!d.nombre) {
            var wrap = form.querySelector('[name="nombre"]').closest('.field');
            wrap.classList.add('invalid');
            form.querySelector('[name="nombre"]').focus();
            return;
          }
          if (editando) {
            Object.assign(c, {
              nombre: d.nombre, telefono: d.telefono, email: d.email,
              direccion: d.direccion, notas: d.notas
            });
            M.toast('Cliente actualizado.', 'success');
          } else {
            M.db.clientes.push({
              id: M.uid('cli'),
              nombre: d.nombre,
              telefono: d.telefono,
              email: d.email,
              direccion: d.direccion,
              notas: d.notas,
              creado: new Date().toISOString()
            });
            M.toast('Cliente registrado.', 'success');
          }
          M.persist();
          m.close();
          M.renderCurrent();
        });
      }
    });
  };

  /* =========================================================
     Detalle + historial
     ========================================================= */
  M.openClienteDetalle = function (id) {
    var c = M.cliente(id);
    if (!c) return;
    var puedeEditar = M.puede('clientes', 'edit');
    var puedeVender = M.puede('ventas', 'edit');
    var ventas = M.db.ventas.filter(function (v) { return v.clienteId === c.id; })
      .sort(function (a, b) { return new Date(b.fecha) - new Date(a.fecha); });
    var pagadas = ventas.filter(function (v) { return v.estado === 'pagada'; });
    var total = M.sum(pagadas, function (v) { return v.total; });
    var unidades = M.sum(pagadas, function (v) { return M.sum(v.items, function (it) { return it.cantidad; }); });
    var t = M.tone(c.nombre);

    var historial = ventas.length ? ventas.map(function (v) {
      return '<div class="between" style="padding:9px 0;border-bottom:1px solid var(--line-soft);gap:10px">' +
        '<div><div class="small" style="font-weight:600">' + M.esc(v.folio) + ' · ' + M.money(v.total) + '</div>' +
        '<div class="tiny muted">' + M.fmtDateTime(v.fecha) + ' · ' + M.esc(v.metodo) + ' · ' + M.sum(v.items, function (it) { return it.cantidad; }) + ' uds</div></div>' +
        (v.estado === 'cancelada' ? '<span class="badge badge-out">Cancelada</span>' : '<span class="badge badge-ok">Pagada</span>') +
      '</div>';
    }).join('') : '<p class="muted small" style="padding:12px 0">Este cliente aún no tiene compras registradas.</p>';

    M.modal({
      title: c.nombre,
      subtitle: 'Cliente desde ' + M.fmtDate(c.creado),
      size: 'md',
      body:
        '<div class="row" style="gap:14px;align-items:flex-start;margin-bottom:18px">' +
          '<span class="client-avatar" style="--tone-bg:' + t.bg + ';--tone-ink:' + t.ink + ';width:52px;height:52px;font-size:15px">' + M.esc(M.initials(c.nombre)) + '</span>' +
          '<div style="flex:1">' +
            '<div class="small"><strong>' + M.esc(c.telefono || 'Sin teléfono') + '</strong></div>' +
            '<div class="small muted">' + M.esc(c.email || 'Sin correo') + '</div>' +
            '<div class="small muted">' + M.esc(c.direccion || 'Sin dirección') + '</div>' +
          '</div>' +
          (puedeEditar ? '<button class="btn btn-soft btn-sm" id="cli-edit">' + M.icon('edit', 14) + ' Editar</button>' : '') +
        '</div>' +
        '<div class="grid grid-3" style="gap:12px;margin-bottom:16px">' +
          '<div class="stat-line" style="display:block;border:1px solid var(--line);border-radius:10px;padding:11px 13px">' +
            '<div class="tiny muted">Compras</div><div style="font-family:var(--serif);font-size:21px">' + pagadas.length + '</div></div>' +
          '<div class="stat-line" style="display:block;border:1px solid var(--line);border-radius:10px;padding:11px 13px">' +
            '<div class="tiny muted">Total comprado</div><div style="font-family:var(--serif);font-size:21px">' + M.money(total, { decimals: 0 }) + '</div></div>' +
          '<div class="stat-line" style="display:block;border:1px solid var(--line);border-radius:10px;padding:11px 13px">' +
            '<div class="tiny muted">Piezas</div><div style="font-family:var(--serif);font-size:21px">' + M.num(unidades) + '</div></div>' +
        '</div>' +
        (c.notas ? '<div class="confirm-detail" style="background:var(--surface-2);color:var(--ink-2);margin-bottom:14px">' + M.esc(c.notas) + '</div>' : '') +
        '<h3 class="section-title" style="font-size:14px;margin-bottom:2px">Historial de compras</h3>' +
        historial,
      footer:
        '<button class="btn btn-soft left" data-x="cerrar">Cerrar</button>' +
        (puedeVender ? '<button class="btn btn-primary" id="cli-vender">' + M.icon('cart', 15) + ' Nueva venta</button>' : ''),
      onMount: function (m) {
        m.el.querySelector('[data-x="cerrar"]').addEventListener('click', m.close);
        var editBtn = m.el.querySelector('#cli-edit');
        if (editBtn) editBtn.addEventListener('click', function () {
          m.close();
          M.openClienteForm(c.id);
        });
        var venderBtn = m.el.querySelector('#cli-vender');
        if (venderBtn) venderBtn.addEventListener('click', function () {
          M.posState.clienteId = c.id;
          m.close();
          M.go('ventas');
        });
      }
    });
  };

})(window.M);
