/* =========================================================
   Vista · Proveedores, compras y cuentas por pagar
   ========================================================= */
(function (M) {
  'use strict';

  M.views = M.views || {};

  M.provState = { q: '', filtro: 'todos' };

  function estadoCompra(compra) {
    var saldo = M.saldoCompra(compra);
    if (saldo <= 0.009) return { label: 'Pagada', className: 'badge-ok' };
    if (compra.vencimiento && new Date(compra.vencimiento) < M.startOfDay(new Date())) {
      return { label: 'Vencida', className: 'badge-out' };
    }
    return { label: 'Pendiente', className: 'badge-low' };
  }

  function metodosPago() {
    return ['Transferencia', 'Efectivo', 'Tarjeta', 'Cheque'];
  }

  M.views.proveedores = function (root) {
    var f = M.provState;
    var puedeEditar = M.puede('proveedores', 'edit');
    var stats = M.proveedoresStats().sort(function (a, b) {
      if (b.saldo !== a.saldo) return b.saldo - a.saldo;
      return a.proveedor.nombre.localeCompare(b.proveedor.nombre, 'es');
    });

    var totalPorPagar = M.totalPorPagar();
    var totalVencido = M.totalVencido();
    var conSaldo = stats.filter(function (s) { return s.saldo > 0.009; }).length;
    var hoy = new Date();
    var desde30 = M.addDays(M.startOfDay(hoy), -29);
    var manana = M.addDays(M.startOfDay(hoy), 1);
    var comprasMes = (M.db.compras || []).filter(function (c) {
      if (c.estado === 'cancelada') return false;
      var d = new Date(c.fecha);
      return d >= desde30 && d < manana;
    }).length;

    root.innerHTML =
      '<div class="page-head">' +
        '<div>' +
          '<h1>Proveedores</h1>' +
          '<p class="sub">Directorio, compras a crédito y saldos pendientes con cada proveedor.</p>' +
        '</div>' +
        '<div class="page-head-actions">' +
          '<button class="btn btn-soft" id="prov-export">' + M.icon('download', 15) + ' Exportar CSV</button>' +
          (puedeEditar ? '<button class="btn btn-soft" id="prov-compra">' + M.icon('box', 15) + ' Registrar compra</button>' : '') +
          (puedeEditar ? '<button class="btn btn-primary" id="prov-nuevo">' + M.icon('plus', 16) + ' Nuevo proveedor</button>' : '') +
        '</div>' +
      '</div>' +

      (puedeEditar ? '' :
        '<div class="access-note">' + M.icon('lock', 16) +
          '<span>Tu rol puede consultar proveedores, compras y saldos, pero no registrar compras, abonos ni cambios en el directorio.</span></div>') +

      '<div class="card" style="margin-bottom:18px"><div class="card-body"><div class="mini-stats">' +
        '<div class="mini-stat"><div class="label">Proveedores</div><div class="value">' + M.num(stats.length) + '</div></div>' +
        '<div class="mini-stat"><div class="label">Total por pagar</div><div class="value">' + M.money(totalPorPagar, { decimals: 0 }) + '</div></div>' +
        '<div class="mini-stat"><div class="label">Vencido</div><div class="value" style="color:' + (totalVencido > 0 ? 'var(--red)' : 'inherit') + '">' + M.money(totalVencido, { decimals: 0 }) + '</div></div>' +
        '<div class="mini-stat"><div class="label">Con saldo pendiente</div><div class="value">' + M.num(conSaldo) + '</div></div>' +
        '<div class="mini-stat"><div class="label">Compras · 30 días</div><div class="value">' + M.num(comprasMes) + '</div></div>' +
      '</div></div></div>' +

      '<section class="card flush">' +
        '<div class="toolbar">' +
          '<div class="search-box">' + M.icon('search', 16) +
            '<input type="search" id="prov-search" placeholder="Buscar por proveedor, contacto, teléfono o RFC…" value="' + M.esc(f.q) + '" autocomplete="off">' +
          '</div>' +
          '<select id="prov-filtro" aria-label="Filtrar proveedores">' +
            '<option value="todos"' + (f.filtro === 'todos' ? ' selected' : '') + '>Todos los proveedores</option>' +
            '<option value="con"' + (f.filtro === 'con' ? ' selected' : '') + '>Con saldo pendiente</option>' +
            '<option value="sin"' + (f.filtro === 'sin' ? ' selected' : '') + '>Sin saldo</option>' +
            '<option value="vencidos"' + (f.filtro === 'vencidos' ? ' selected' : '') + '>Con compras vencidas</option>' +
          '</select>' +
          '<span class="count" id="prov-count"></span>' +
        '</div>' +
        '<div class="table-wrap"><table class="table">' +
          '<thead><tr>' +
            '<th>Proveedor</th><th>Contacto</th><th class="num">Compras</th>' +
            '<th class="num">Total comprado</th><th class="num">Saldo pendiente</th>' +
            '<th>Próximo vencimiento</th><th class="actions">Acciones</th>' +
          '</tr></thead>' +
          '<tbody id="prov-tbody"></tbody>' +
        '</table></div>' +
      '</section>';

    var tbody = M.$('#prov-tbody', root);

    function filtrados() {
      return stats.filter(function (s) {
        if (f.filtro === 'con' && s.saldo <= 0.009) return false;
        if (f.filtro === 'sin' && s.saldo > 0.009) return false;
        if (f.filtro === 'vencidos' && s.vencido <= 0.009) return false;
        if (!f.q) return true;
        var p = s.proveedor;
        return M.match(p.nombre, f.q) || M.match(p.contacto, f.q) || M.match(p.telefono, f.q) ||
          M.match(p.email, f.q) || M.match(p.rfc, f.q);
      });
    }

    function renderTable() {
      var list = filtrados();
      M.$('#prov-count', root).textContent = list.length + ' de ' + stats.length + ' proveedores';
      if (!list.length) {
        tbody.innerHTML = '<tr><td colspan="7"><div class="empty-block"><span class="ico">' + M.icon('truck', 30) + '</span>' +
          '<h3>Sin proveedores que mostrar</h3><p>Registra a tus proveedores para controlar compras, abonos y saldos pendientes.</p>' +
          (puedeEditar ? '<button class="btn btn-primary btn-sm" id="prov-empty-nuevo">' + M.icon('plus', 14) + ' Nuevo proveedor</button>' : '') + '</div></td></tr>';
        return;
      }

      tbody.innerHTML = list.map(function (s) {
        var p = s.proveedor;
        var t = M.tone(p.nombre);
        var vencida = s.vencido > 0.009;
        var due = s.proximoVencimiento;
        var dueHTML = due
          ? (new Date(due) < M.startOfDay(new Date())
            ? '<span class="badge badge-out">' + M.esc(M.relativeDay(due)) + '</span>'
            : '<span class="small">' + M.esc(M.relativeDay(due)) + '</span>')
          : '<span class="muted">—</span>';
        return '<tr data-prov="' + p.id + '" style="cursor:pointer">' +
          '<td><div class="client-cell">' +
            '<span class="client-avatar" style="--tone-bg:' + t.bg + ';--tone-ink:' + t.ink + '">' + M.esc(M.initials(p.nombre)) + '</span>' +
            '<div><div class="name" style="font-weight:600">' + M.esc(p.nombre) + '</div>' +
            '<div class="tiny muted">' + (p.rfc ? 'RFC ' + M.esc(p.rfc) : M.esc(p.contacto || 'Sin contacto')) + '</div></div>' +
          '</div></td>' +
          '<td><div class="small">' + M.esc(p.telefono || '—') + '</div><div class="tiny muted">' + M.esc(p.email || '') + '</div></td>' +
          '<td class="num">' + (s.compras ? '<span class="badge badge-neutral badge-plain">' + s.compras + '</span>' : '<span class="muted">—</span>') + '</td>' +
          '<td class="num">' + M.money(s.total, { decimals: 0 }) + '</td>' +
          '<td class="num"><strong style="color:' + (s.saldo > 0.009 ? 'var(--ink)' : 'var(--muted)') + '">' + M.money(s.saldo, { decimals: 0 }) + '</strong>' +
            (vencida ? '<div class="tiny" style="color:var(--red);font-weight:600">' + M.money(s.vencido, { decimals: 0 }) + ' vencido</div>' : '') +
          '</td>' +
          '<td>' + dueHTML + '</td>' +
          '<td class="actions">' +
            '<button class="icon-btn" data-account="' + p.id + '" title="Ver estado de cuenta">' + M.icon('ticket', 15) + '</button>' +
            (puedeEditar && s.saldo > 0.009 ? '<button class="icon-btn" data-pay="' + p.id + '" title="Registrar abono">' + M.icon('cash', 15) + '</button>' : '') +
            (puedeEditar ? '<button class="icon-btn" data-edit="' + p.id + '" title="Editar proveedor">' + M.icon('edit', 15) + '</button>' +
            '<button class="icon-btn danger" data-del="' + p.id + '" title="Eliminar proveedor">' + M.icon('trash', 15) + '</button>' : '') +
          '</td>' +
        '</tr>';
      }).join('');
    }

    var search = M.$('#prov-search', root);
    search.addEventListener('input', M.debounce(function () {
      f.q = search.value.trim();
      renderTable();
    }, 120));
    M.$('#prov-filtro', root).addEventListener('change', function (e) {
      f.filtro = e.target.value;
      renderTable();
    });

    tbody.addEventListener('click', function (e) {
      var account = e.target.closest('[data-account]');
      var pay = e.target.closest('[data-pay]');
      var edit = e.target.closest('[data-edit]');
      var del = e.target.closest('[data-del]');
      var emptyNew = e.target.closest('#prov-empty-nuevo');
      if (emptyNew && puedeEditar) return M.openProveedorForm();
      if (account) { e.stopPropagation(); return M.openProveedorDetalle(account.getAttribute('data-account')); }
      if (pay && puedeEditar) { e.stopPropagation(); return M.openAbono(pay.getAttribute('data-pay')); }
      if (edit && puedeEditar) { e.stopPropagation(); return M.openProveedorForm(edit.getAttribute('data-edit')); }
      if (del && puedeEditar) {
        e.stopPropagation();
        var prov = M.proveedor(del.getAttribute('data-del'));
        if (!prov) return;
        var compras = M.comprasDeProveedor(prov.id).length;
        if (compras) {
          M.toast('No se puede eliminar: el proveedor tiene ' + compras + ' compra(s) registradas.', 'warning');
          return;
        }
        M.confirm({
          title: '¿Eliminar a ' + prov.nombre + '?',
          message: 'Se eliminará el proveedor del directorio. Esta acción no se puede deshacer.',
          confirmText: 'Eliminar proveedor',
          danger: true
        }).then(function (ok) {
          if (!ok) return;
          M.db.proveedores = M.db.proveedores.filter(function (x) { return x.id !== prov.id; });
          M.persist();
          M.toast('Proveedor eliminado.', 'success');
          M.renderCurrent();
        });
        return;
      }
      var row = e.target.closest('[data-prov]');
      if (row) M.openProveedorDetalle(row.getAttribute('data-prov'));
    });

    var provNuevo = M.$('#prov-nuevo', root);
    if (provNuevo) provNuevo.addEventListener('click', function () { M.openProveedorForm(); });
    var provCompra = M.$('#prov-compra', root);
    if (provCompra) provCompra.addEventListener('click', function () { M.openCompraForm(); });

    M.$('#prov-export', root).addEventListener('click', function () {
      var rows = [['Proveedor', 'Contacto', 'Teléfono', 'Correo', 'RFC', 'Compras', 'Total comprado', 'Pagado', 'Saldo pendiente', 'Vencido', 'Próximo vencimiento']];
      filtrados().forEach(function (s) {
        var p = s.proveedor;
        rows.push([
          p.nombre, p.contacto || '', p.telefono || '', p.email || '', p.rfc || '',
          s.compras, s.total, s.pagado, s.saldo, s.vencido,
          s.proximoVencimiento ? M.isoDate(s.proximoVencimiento) : ''
        ]);
      });
      M.download('proveedores-' + M.isoDate(new Date()) + '.csv', '\uFEFF' + M.toCSV(rows), 'text/csv');
      M.toast('Estado de proveedores exportado en CSV.', 'success');
    });

    renderTable();
  };

  /* =========================================================
     Alta / edición de proveedor
     ========================================================= */
  M.openProveedorForm = function (id) {
    if (!M.puede('proveedores', 'edit')) {
      M.toast('Tu rol solo puede consultar proveedores.', 'warning');
      return;
    }
    var prov = id ? M.proveedor(id) : null;
    var editando = !!prov;
    var v = prov || {
      nombre: '', contacto: '', telefono: '', email: '', direccion: '',
      rfc: '', diasCredito: 30, notas: ''
    };

    M.modal({
      title: editando ? 'Editar proveedor' : 'Nuevo proveedor',
      subtitle: editando ? 'Actualiza los datos de contacto y condiciones.' : 'Registra los datos para controlar compras y saldos.',
      size: 'md',
      body:
        '<form id="prov-form" class="form-grid" novalidate>' +
          '<label class="field span2"><span>Nombre del proveedor <i class="req">*</i></span>' +
            '<input name="nombre" value="' + M.esc(v.nombre) + '" placeholder="Ej. Muebles del Valle" autocomplete="off">' +
            '<small class="error">Escribe el nombre del proveedor.</small></label>' +
          '<label class="field"><span>Persona de contacto</span>' +
            '<input name="contacto" value="' + M.esc(v.contacto) + '" placeholder="Nombre del vendedor" autocomplete="off"></label>' +
          '<label class="field"><span>Teléfono</span>' +
            '<input name="telefono" value="' + M.esc(v.telefono) + '" placeholder="55 0000 0000" autocomplete="off"></label>' +
          '<label class="field"><span>Correo electrónico</span>' +
            '<input name="email" type="email" value="' + M.esc(v.email) + '" placeholder="proveedor@correo.com" autocomplete="off"></label>' +
          '<label class="field"><span>RFC</span>' +
            '<input name="rfc" value="' + M.esc(v.rfc) + '" placeholder="RFC con homoclave" autocomplete="off"></label>' +
          '<label class="field span2"><span>Dirección</span>' +
            '<input name="direccion" value="' + M.esc(v.direccion) + '" placeholder="Calle, número, colonia, ciudad"></label>' +
          '<label class="field"><span>Días de crédito</span>' +
            '<input name="diasCredito" type="number" min="0" step="1" value="' + M.esc(v.diasCredito) + '">' +
            '<small class="help">Se usa como valor predeterminado al registrar compras.</small></label>' +
          '<label class="field"><span>Notas</span>' +
            '<textarea name="notas" placeholder="Condiciones, entregas, facturación…">' + M.esc(v.notas) + '</textarea></label>' +
        '</form>',
      footer:
        '<button class="btn btn-soft" data-x="cancel">Cancelar</button>' +
        '<button class="btn btn-primary" type="submit" form="prov-form">' + M.icon('check', 16) + ' ' + (editando ? 'Guardar cambios' : 'Crear proveedor') + '</button>',
      onMount: function (m) {
        m.el.querySelector('[data-x="cancel"]').addEventListener('click', m.close);
        var form = M.$('#prov-form', m.el);
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          var d = M.formData(form);
          M.$$('.field', form).forEach(function (x) { x.classList.remove('invalid'); });

          function invalid(name, msg) {
            var field = form.querySelector('[name="' + name + '"]');
            if (!field) return;
            var wrap = field.closest('.field');
            wrap.classList.add('invalid');
            if (msg) {
              var err = wrap.querySelector('.error');
              if (err) err.textContent = msg;
            }
            field.focus();
          }

          if (!d.nombre) return invalid('nombre');
          var duplicado = M.db.proveedores.some(function (x) {
            return M.normalize(x.nombre) === M.normalize(d.nombre) && (!editando || x.id !== prov.id);
          });
          if (duplicado) return invalid('nombre', 'Ya existe un proveedor con este nombre.');
          if (Number(d.diasCredito) < 0) return invalid('diasCredito');

          var datos = {
            nombre: d.nombre,
            contacto: d.contacto,
            telefono: d.telefono,
            email: d.email,
            direccion: d.direccion,
            rfc: d.rfc,
            diasCredito: Math.round(Number(d.diasCredito) || 0),
            notas: d.notas
          };

          if (editando) {
            var nombreAnterior = prov.nombre;
            Object.assign(prov, datos);
            if (nombreAnterior !== prov.nombre) {
              M.db.productos.forEach(function (p) {
                if (p.proveedor === nombreAnterior) p.proveedor = prov.nombre;
              });
              M.db.compras.forEach(function (c) {
                if (c.proveedorId === prov.id) c.proveedorNombre = prov.nombre;
              });
            }
            M.toast('Proveedor actualizado.', 'success');
          } else {
            M.db.proveedores.push(Object.assign({
              id: M.uid('prov'),
              activo: true,
              creado: new Date().toISOString()
            }, datos));
            M.toast('Proveedor registrado.', 'success');
          }
          M.persist();
          m.close();
          M.renderCurrent();
        });
      }
    });
  };

  /* =========================================================
     Registro de compras (entrada de stock + cuenta por pagar)
     ========================================================= */
  M.openCompraForm = function (proveedorId) {
    if (!M.puede('proveedores', 'edit')) {
      M.toast('Tu rol solo puede consultar proveedores.', 'warning');
      return;
    }
    var proveedores = (M.db.proveedores || []).filter(function (p) { return p.activo !== false; })
      .sort(function (a, b) { return a.nombre.localeCompare(b.nombre, 'es'); });
    if (!proveedores.length) {
      M.toast('Primero registra un proveedor para poder capturar compras.', 'warning');
      return;
    }
    var productos = (M.db.productos || []).filter(function (p) { return p.activo !== false; })
      .sort(function (a, b) { return a.nombre.localeCompare(b.nombre, 'es'); });
    if (!productos.length) {
      M.toast('Primero agrega productos al inventario.', 'warning');
      return;
    }

    var selectedProv = proveedorId && M.proveedor(proveedorId) ? M.proveedor(proveedorId) : proveedores[0];
    var productOptions = productos.map(function (p) {
      return '<option value="' + p.id + '" data-costo="' + M.esc(p.costo) + '">' +
        M.esc(p.nombre) + ' · ' + M.esc(p.sku) + '</option>';
    }).join('');
    var proveedorOptions = proveedores.map(function (p) {
      return '<option value="' + p.id + '" data-dias="' + M.esc(p.diasCredito || 30) + '"' +
        (p.id === selectedProv.id ? ' selected' : '') + '>' + M.esc(p.nombre) + '</option>';
    }).join('');
    var metodoOptions = metodosPago().map(function (m) {
      return '<option value="' + M.esc(m) + '">' + M.esc(m) + '</option>';
    }).join('');

    M.modal({
      title: 'Registrar compra',
      subtitle: 'La compra suma stock y, si es a crédito, queda como cuenta por pagar.',
      size: 'lg',
      body:
        '<form id="compra-form" class="form-grid" novalidate>' +
          '<label class="field span2"><span>Proveedor <i class="req">*</i></span>' +
            '<select name="proveedorId" id="compra-prov">' + proveedorOptions + '</select>' +
            '<small class="error">Selecciona un proveedor.</small></label>' +
          '<label class="field"><span>Fecha de compra</span>' +
            '<input name="fecha" type="date" value="' + M.isoDate(new Date()) + '"></label>' +
          '<label class="field"><span>Referencia / factura</span>' +
            '<input name="ref" placeholder="FAC-2041" autocomplete="off"></label>' +
          '<label class="field"><span>Condición</span>' +
            '<select name="condicion" id="compra-condicion">' +
              '<option value="credito">Crédito</option><option value="contado">Contado</option>' +
            '</select></label>' +
          '<label class="field" id="compra-dias-wrap"><span>Días de crédito</span>' +
            '<input name="diasCredito" type="number" min="0" step="1" value="' + M.esc(selectedProv.diasCredito || 30) + '"></label>' +
          '<label class="field" id="compra-metodo-wrap" style="display:none"><span>Forma de pago</span>' +
            '<select name="metodo">' + metodoOptions + '</select></label>' +
          '<div class="span2">' +
            '<div class="between" style="margin-bottom:8px;gap:10px">' +
              '<span style="font-size:11.5px;font-weight:600;color:var(--ink-2)">Productos de la compra</span>' +
              '<button type="button" class="btn btn-soft btn-sm" id="compra-add">' + M.icon('plus', 14) + ' Agregar producto</button>' +
            '</div>' +
            '<div id="compra-lines"></div>' +
          '</div>' +
          '<div class="span2" id="compra-totals"></div>' +
          '<label class="field span2"><span>Notas</span>' +
            '<textarea name="notas" placeholder="Condiciones de entrega, observaciones…"></textarea></label>' +
        '</form>',
      footer:
        '<button class="btn btn-soft" data-x="cancel">Cancelar</button>' +
        '<button class="btn btn-primary" type="submit" form="compra-form">' + M.icon('check', 16) + ' Registrar compra</button>',
      onMount: function (m) {
        m.el.querySelector('[data-x="cancel"]').addEventListener('click', m.close);
        var form = M.$('#compra-form', m.el);
        var linesEl = M.$('#compra-lines', m.el);
        var totalsEl = M.$('#compra-totals', m.el);
        var provSelect = M.$('#compra-prov', m.el);
        var condicion = M.$('#compra-condicion', m.el);
        var diasWrap = M.$('#compra-dias-wrap', m.el);
        var metodoWrap = M.$('#compra-metodo-wrap', m.el);
        var diasInput = form.querySelector('[name="diasCredito"]');

        function recalc() {
          var subtotal = 0;
          M.$$('.purchase-line', linesEl).forEach(function (row) {
            var qty = Number(row.querySelector('[data-field="cantidad"]').value) || 0;
            var costo = Number(row.querySelector('[data-field="costo"]').value) || 0;
            var importe = qty * costo;
            subtotal += importe;
            row.querySelector('[data-line-total]').textContent = M.money(importe);
          });
          var ivaRate = (Number(M.db.config.iva) || 0) / 100;
          var iva = subtotal * ivaRate;
          var total = subtotal + iva;
          var credito = condicion.value === 'credito';
          totalsEl.innerHTML =
            '<div class="purchase-totals">' +
              '<div class="stat-line"><span>Subtotal</span><strong>' + M.money(subtotal) + '</strong></div>' +
              '<div class="stat-line"><span>IVA (' + M.esc(String(M.db.config.iva || 0)) + '%)</span><strong>' + M.money(iva) + '</strong></div>' +
              '<div class="stat-line" style="border-top:1px solid var(--line);margin-top:4px;padding-top:9px;font-size:15px">' +
                '<span><strong>Total de la compra</strong></span><strong style="font-family:var(--serif);font-size:19px">' + M.money(total) + '</strong></div>' +
              '<div class="purchase-note">' + (credito
                ? 'Quedará como cuenta por pagar con vencimiento a ' + M.esc(String(Number(diasInput.value) || 0)) + ' día(s).'
                : 'Compra de contado: se registrará como pagada y no generará saldo.') + '</div>' +
            '</div>';
        }

        function addLine() {
          var row = document.createElement('div');
          row.className = 'purchase-line';
          row.innerHTML =
            '<label class="field"><span>Producto</span><select data-field="productoId">' + productOptions + '</select></label>' +
            '<label class="field"><span>Cantidad</span><input data-field="cantidad" type="number" min="1" step="1" value="1"></label>' +
            '<label class="field"><span>Costo unitario</span><input data-field="costo" type="number" min="0" step="0.01" value=""></label>' +
            '<div class="purchase-line-total"><span>Importe</span><strong data-line-total>$0.00</strong></div>' +
            '<button type="button" class="icon-btn danger" data-remove-line title="Quitar producto">' + M.icon('x', 15) + '</button>';
          linesEl.appendChild(row);

          var sel = row.querySelector('[data-field="productoId"]');
          var costoInput = row.querySelector('[data-field="costo"]');
          function fillCost() {
            var opt = sel.options[sel.selectedIndex];
            costoInput.value = opt ? opt.getAttribute('data-costo') : '';
            recalc();
          }
          sel.addEventListener('change', fillCost);
          row.querySelectorAll('input').forEach(function (input) {
            input.addEventListener('input', recalc);
          });
          row.querySelector('[data-remove-line]').addEventListener('click', function () {
            row.remove();
            if (!linesEl.children.length) addLine();
            recalc();
          });
          fillCost();
        }

        function toggleCondicion() {
          var credito = condicion.value === 'credito';
          diasWrap.style.display = credito ? '' : 'none';
          metodoWrap.style.display = credito ? 'none' : '';
          recalc();
        }

        provSelect.addEventListener('change', function () {
          var opt = provSelect.options[provSelect.selectedIndex];
          if (opt) diasInput.value = opt.getAttribute('data-dias') || 30;
          recalc();
        });
        condicion.addEventListener('change', toggleCondicion);
        diasInput.addEventListener('input', recalc);
        M.$('#compra-add', m.el).addEventListener('click', addLine);

        addLine();
        toggleCondicion();

        form.addEventListener('submit', function (e) {
          e.preventDefault();
          var d = M.formData(form);
          M.$$('.field', form).forEach(function (x) { x.classList.remove('invalid'); });

          var items = [];
          var invalidRow = null;
          M.$$('.purchase-line', linesEl).forEach(function (row) {
            var prodId = row.querySelector('[data-field="productoId"]').value;
            var qtyInput = row.querySelector('[data-field="cantidad"]');
            var costoField = row.querySelector('[data-field="costo"]');
            var qty = Number(qtyInput.value) || 0;
            var costo = Number(costoField.value);
            if (!prodId) return;
            if (qty <= 0) {
              qtyInput.closest('.field').classList.add('invalid');
              if (!invalidRow) invalidRow = qtyInput;
              return;
            }
            if (!(costo >= 0)) {
              costoField.closest('.field').classList.add('invalid');
              if (!invalidRow) invalidRow = costoField;
              return;
            }
            items.push({ productoId: prodId, cantidad: qty, costo: costo });
          });

          if (invalidRow) {
            invalidRow.focus();
            return;
          }
          if (!items.length) {
            M.toast('Agrega al menos un producto con cantidad mayor a cero.', 'warning');
            return;
          }

          var res = M.crearCompra({
            proveedorId: d.proveedorId,
            fecha: d.fecha,
            condicion: d.condicion,
            diasCredito: d.diasCredito,
            ref: d.ref,
            metodo: d.metodo,
            notas: d.notas,
            items: items
          });
          if (res.error) {
            M.toast(res.error, 'error');
            return;
          }
          M.toast('Compra ' + res.compra.folio + ' registrada por ' + M.money(res.compra.total) + '. Stock actualizado.', 'success');
          m.close();
          M.renderCurrent();
        });
      }
    });
  };

  /* =========================================================
     Abonos
     ========================================================= */
  M.openAbono = function (proveedorId, compraId) {
    if (!M.puede('proveedores', 'edit')) {
      M.toast('Tu rol solo puede consultar proveedores.', 'warning');
      return;
    }
    var prov = M.proveedor(proveedorId);
    if (!prov) return;
    var pendientes = M.comprasDeProveedor(prov.id).filter(function (c) {
      return M.saldoCompra(c) > 0.009;
    }).sort(function (a, b) { return new Date(a.fecha) - new Date(b.fecha); });

    if (!pendientes.length) {
      M.toast('Este proveedor no tiene saldo pendiente.', 'info');
      return;
    }

    var seleccionada = compraId ? M.compra(compraId) : pendientes[0];
    if (!seleccionada || M.saldoCompra(seleccionada) <= 0.009) {
      M.toast('La compra seleccionada ya está pagada.', 'info');
      return;
    }

    var opciones = pendientes.map(function (c) {
      return '<option value="' + c.id + '"' + (c.id === seleccionada.id ? ' selected' : '') + '>' +
        M.esc(c.folio) + (c.ref ? ' · ' + M.esc(c.ref) : '') + ' · saldo ' + M.money(M.saldoCompra(c)) + '</option>';
    }).join('');

    var metodoOptions = metodosPago().map(function (m) {
      return '<option value="' + M.esc(m) + '">' + M.esc(m) + '</option>';
    }).join('');

    M.modal({
      title: 'Registrar abono',
      subtitle: 'Aplica un pago a una compra pendiente de ' + prov.nombre + '.',
      size: 'md',
      body:
        '<form id="abono-form" class="form-grid" novalidate>' +
          (pendientes.length > 1
            ? '<label class="field span2"><span>Compra a abonar</span><select name="compraId" id="abono-compra">' + opciones + '</select></label>'
            : '<input type="hidden" name="compraId" value="' + seleccionada.id + '">') +
          '<div class="span2" id="abono-info"></div>' +
          '<label class="field"><span>Monto del abono <i class="req">*</i></span>' +
            '<input name="monto" id="abono-monto" type="number" min="0.01" step="0.01" value="' + M.esc(M.saldoCompra(seleccionada)) + '">' +
            '<small class="error">Ingresa un monto mayor a cero y menor o igual al saldo.</small></label>' +
          '<label class="field"><span>Método</span><select name="metodo">' + metodoOptions + '</select></label>' +
          '<label class="field"><span>Fecha</span><input name="fecha" type="date" value="' + M.isoDate(new Date()) + '"></label>' +
          '<label class="field"><span>Referencia</span><input name="referencia" placeholder="SPEI, cheque, etc." autocomplete="off"></label>' +
          '<label class="field span2"><span>Notas</span><textarea name="notas" placeholder="Observaciones del pago…"></textarea></label>' +
        '</form>',
      footer:
        '<button class="btn btn-soft" data-x="cancel">Cancelar</button>' +
        '<button class="btn btn-primary" type="submit" form="abono-form">' + M.icon('cash', 16) + ' Registrar abono</button>',
      onMount: function (m) {
        m.el.querySelector('[data-x="cancel"]').addEventListener('click', m.close);
        var form = M.$('#abono-form', m.el);
        var compraSelect = M.$('#abono-compra', m.el);
        var montoInput = M.$('#abono-monto', m.el);
        var info = M.$('#abono-info', m.el);

        function pintarInfo() {
          var compra = M.compra(compraSelect ? compraSelect.value : seleccionada.id);
          if (!compra) return;
          var saldo = M.saldoCompra(compra);
          var pagado = M.pagadoCompra(compra);
          info.innerHTML = '<div class="confirm-detail" style="background:var(--surface-2);color:var(--ink-2)">' +
            'Compra <strong>' + M.esc(compra.folio) + '</strong>' + (compra.ref ? ' · ' + M.esc(compra.ref) : '') +
            '<br>Total ' + M.money(compra.total) + ' · Pagado ' + M.money(pagado) +
            ' · Saldo <strong>' + M.money(saldo) + '</strong>' +
            (compra.vencimiento ? '<br>Vence: ' + M.fmtDate(compra.vencimiento) : '') +
            '</div>';
          montoInput.value = saldo;
        }

        if (compraSelect) {
          compraSelect.addEventListener('change', pintarInfo);
        }
        pintarInfo();

        form.addEventListener('submit', function (e) {
          e.preventDefault();
          var d = M.formData(form);
          var compra = M.compra(d.compraId);
          if (!compra) {
            M.toast('Selecciona una compra pendiente.', 'error');
            return;
          }
          var saldo = M.saldoCompra(compra);
          var monto = Number(d.monto) || 0;
          if (!(monto > 0) || monto > saldo + 0.009) {
            var field = montoInput.closest('.field');
            field.classList.add('invalid');
            montoInput.focus();
            return;
          }
          var res = M.registrarPago({
            compraId: compra.id,
            monto: monto,
            metodo: d.metodo,
            fecha: d.fecha,
            referencia: d.referencia,
            notas: d.notas
          });
          if (res.error) {
            M.toast(res.error, 'error');
            return;
          }
          M.toast('Abono de ' + M.money(monto) + ' registrado para ' + prov.nombre + '.', 'success');
          m.close();
          M.renderCurrent();
        });
      }
    });
  };

  /* =========================================================
     Estado de cuenta del proveedor
     ========================================================= */
  M.openProveedorDetalle = function (id) {
    var prov = M.proveedor(id);
    if (!prov) return;
    var puedeEditar = M.puede('proveedores', 'edit');
    var stats = M.proveedoresStats().find(function (s) { return s.proveedor.id === id; });
    if (!stats) return;
    var compras = M.comprasDeProveedor(id);
    var pagos = M.pagosDeProveedor(id);
    var t = M.tone(prov.nombre);

    var comprasHTML = compras.length ? compras.map(function (c) {
      var saldo = M.saldoCompra(c);
      var pagado = M.pagadoCompra(c);
      var est = estadoCompra(c);
      return '<tr>' +
        '<td><strong>' + M.esc(c.folio) + '</strong>' + (c.ref ? '<div class="tiny muted">' + M.esc(c.ref) + '</div>' : '') + '</td>' +
        '<td class="small muted nowrap">' + M.fmtDate(c.fecha) + '</td>' +
        '<td class="small muted nowrap">' + (c.vencimiento ? M.fmtDate(c.vencimiento) : '—') + '</td>' +
        '<td class="num">' + M.money(c.total) + '</td>' +
        '<td class="num muted">' + M.money(pagado) + '</td>' +
        '<td class="num"><strong>' + M.money(saldo) + '</strong></td>' +
        '<td><span class="badge ' + est.className + '">' + est.label + '</span></td>' +
        '<td class="actions">' + (puedeEditar && saldo > 0.009
          ? '<button class="btn btn-soft btn-sm" data-abono="' + c.id + '">' + M.icon('cash', 13) + ' Abonar</button>'
          : saldo > 0.009 ? '<span class="tiny muted">Pendiente</span>' : '<span class="tiny muted">Pagada</span>') + '</td>' +
      '</tr>';
    }).join('') : '<tr><td colspan="8"><div class="empty-block" style="padding:26px"><h3>Sin compras registradas</h3><p>Registra una compra para comenzar su estado de cuenta.</p></div></td></tr>';

    var pagosHTML = pagos.length ? pagos.map(function (p) {
      var compra = M.compra(p.compraId);
      return '<div class="between" style="padding:9px 0;border-bottom:1px solid var(--line-soft);gap:10px">' +
        '<div><div class="small" style="font-weight:600">' + M.money(p.monto) + ' · ' + M.esc(p.metodo) + '</div>' +
        '<div class="tiny muted">' + M.fmtDateTime(p.fecha) + (compra ? ' · ' + M.esc(compra.folio) : '') + (p.referencia ? ' · ' + M.esc(p.referencia) : '') + '</div></div>' +
        (puedeEditar ? '<button class="icon-btn danger" data-del-pago="' + p.id + '" title="Eliminar abono">' + M.icon('trash', 14) + '</button>' : '') +
      '</div>';
    }).join('') : '<p class="muted small" style="padding:12px 0">Aún no hay abonos registrados.</p>';

    M.modal({
      title: prov.nombre,
      subtitle: 'Proveedor desde ' + M.fmtDate(prov.creado) + (prov.diasCredito ? ' · crédito a ' + prov.diasCredito + ' días' : ''),
      size: 'lg',
      body:
        '<div class="row" style="gap:14px;align-items:flex-start;margin-bottom:18px">' +
          '<span class="client-avatar" style="--tone-bg:' + t.bg + ';--tone-ink:' + t.ink + ';width:52px;height:52px;font-size:15px">' + M.esc(M.initials(prov.nombre)) + '</span>' +
          '<div style="flex:1">' +
            '<div class="small"><strong>' + M.esc(prov.contacto || 'Sin contacto') + '</strong></div>' +
            '<div class="small muted">' + M.esc(prov.telefono || 'Sin teléfono') + (prov.email ? ' · ' + M.esc(prov.email) : '') + '</div>' +
            '<div class="small muted">' + M.esc(prov.direccion || 'Sin dirección') + (prov.rfc ? ' · RFC ' + M.esc(prov.rfc) : '') + '</div>' +
          '</div>' +
          (puedeEditar ? '<button class="btn btn-soft btn-sm" id="prov-detail-edit">' + M.icon('edit', 14) + ' Editar</button>' : '') +
        '</div>' +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin-bottom:16px">' +
          '<div style="border:1px solid var(--line);border-radius:10px;padding:11px 13px"><div class="tiny muted">Total comprado</div><div style="font-family:var(--serif);font-size:20px">' + M.money(stats.total, { decimals: 0 }) + '</div></div>' +
          '<div style="border:1px solid var(--line);border-radius:10px;padding:11px 13px"><div class="tiny muted">Pagado</div><div style="font-family:var(--serif);font-size:20px">' + M.money(stats.pagado, { decimals: 0 }) + '</div></div>' +
          '<div style="border:1px solid var(--line);border-radius:10px;padding:11px 13px"><div class="tiny muted">Saldo pendiente</div><div style="font-family:var(--serif);font-size:20px;color:' + (stats.saldo > 0.009 ? 'var(--red)' : 'var(--green)') + '">' + M.money(stats.saldo, { decimals: 0 }) + '</div></div>' +
          '<div style="border:1px solid var(--line);border-radius:10px;padding:11px 13px"><div class="tiny muted">Vencido</div><div style="font-family:var(--serif);font-size:20px;color:' + (stats.vencido > 0.009 ? 'var(--red)' : 'inherit') + '">' + M.money(stats.vencido, { decimals: 0 }) + '</div></div>' +
        '</div>' +
        (prov.notas ? '<div class="confirm-detail" style="background:var(--surface-2);color:var(--ink-2);margin-bottom:14px">' + M.esc(prov.notas) + '</div>' : '') +
        '<h3 class="section-title" style="font-size:14px;margin-bottom:8px">Estado de cuenta</h3>' +
        '<div class="table-wrap" style="border:1px solid var(--line);border-radius:10px;overflow-x:auto;margin-bottom:18px">' +
          '<table class="table">' +
            '<thead><tr><th>Compra</th><th>Fecha</th><th>Vence</th><th class="num">Total</th><th class="num">Pagado</th><th class="num">Saldo</th><th>Estado</th><th class="actions"></th></tr></thead>' +
            '<tbody>' + comprasHTML + '</tbody>' +
          '</table>' +
        '</div>' +
        '<h3 class="section-title" style="font-size:14px;margin-bottom:4px">Abonos registrados</h3>' +
        pagosHTML,
      footer:
        '<button class="btn btn-soft left" data-x="cerrar">Cerrar</button>' +
        (puedeEditar && stats.saldo > 0.009 ? '<button class="btn btn-soft" id="prov-detail-abono">' + M.icon('cash', 15) + ' Abonar</button>' : '') +
        (puedeEditar ? '<button class="btn btn-primary" id="prov-detail-compra">' + M.icon('box', 15) + ' Registrar compra</button>' : ''),
      onMount: function (m) {
        m.el.querySelector('[data-x="cerrar"]').addEventListener('click', m.close);
        var editBtn = m.el.querySelector('#prov-detail-edit');
        if (editBtn) editBtn.addEventListener('click', function () {
          m.close();
          M.openProveedorForm(prov.id);
        });
        var compraBtn = m.el.querySelector('#prov-detail-compra');
        if (compraBtn) compraBtn.addEventListener('click', function () {
          m.close();
          M.openCompraForm(prov.id);
        });
        var abonoBtn = m.el.querySelector('#prov-detail-abono');
        if (abonoBtn) abonoBtn.addEventListener('click', function () {
          m.close();
          M.openAbono(prov.id);
        });
        M.$$('[data-abono]', m.el).forEach(function (btn) {
          btn.addEventListener('click', function () {
            m.close();
            M.openAbono(prov.id, btn.getAttribute('data-abono'));
          });
        });
        M.$$('[data-del-pago]', m.el).forEach(function (btn) {
          btn.addEventListener('click', function () {
            var pago = (M.db.pagos || []).find(function (p) { return p.id === btn.getAttribute('data-del-pago'); });
            if (!pago) return;
            M.confirm({
              title: '¿Eliminar este abono?',
              message: 'Se eliminará el abono de ' + M.money(pago.monto) + ' y el saldo de la compra se recalculará.',
              confirmText: 'Eliminar abono',
              danger: true
            }).then(function (ok) {
              if (!ok) return;
              M.eliminarPago(pago.id);
              M.toast('Abono eliminado. Saldo actualizado.', 'success');
              m.close();
              M.openProveedorDetalle(prov.id);
              M.renderCurrent();
            });
          });
        });
      }
    });
  };

})(window.M);
