/* =========================================================
   Vista · Inventario + alta/edición de productos + entradas
   ========================================================= */
(function (M) {
  'use strict';

  M.views = M.views || {};

  M.invState = { q: '', cat: 'Todas', stock: 'todos', sort: 'nombre' };

  M.views.inventario = function (root, params) {
    var f = M.invState;
    var puedeEditar = M.puede('inventario', 'edit');
    var verCostos = M.verCostos();
    if (params && params.cat) f.cat = params.cat;

    var categorias = M.categorias();

    root.innerHTML =
      '<div class="page-head">' +
        '<div>' +
          '<h1>Inventario</h1>' +
          '<p class="sub">Catálogo, existencias y costos. Cada movimiento queda registrado en el historial.</p>' +
        '</div>' +
        '<div class="page-head-actions">' +
          '<button class="btn btn-soft" id="inv-export">' + M.icon('download', 15) + ' Exportar CSV</button>' +
          (puedeEditar ? '<button class="btn btn-soft" id="inv-entrada">' + M.icon('download', 15) + ' Registrar entrada</button>' : '') +
          (puedeEditar ? '<button class="btn btn-primary" id="inv-nuevo">' + M.icon('plus', 16) + ' Nuevo producto</button>' : '') +
        '</div>' +
      '</div>' +

      (puedeEditar ? '' :
        '<div class="access-note">' + M.icon('lock', 16) +
          '<span>Tu rol puede consultar el catálogo y el stock, pero no crear productos, registrar entradas ni ajustar existencias.</span></div>') +

      '<div class="card" style="margin-bottom:18px">' +
        '<div class="card-body">' +
          '<div class="mini-stats">' +
            '<div class="mini-stat"><div class="label">Productos activos</div><div class="value" id="inv-stat-skus"></div></div>' +
            '<div class="mini-stat"><div class="label">Piezas en piso</div><div class="value" id="inv-stat-units"></div></div>' +
            '<div class="mini-stat"><div class="label">Valor a costo</div><div class="value" id="inv-stat-value"></div></div>' +
            '<div class="mini-stat"><div class="label">Bajo mínimo</div><div class="value" id="inv-stat-low"></div></div>' +
          '</div>' +
        '</div>' +
      '</div>' +

      '<section class="card flush">' +
        '<div class="toolbar">' +
          '<div class="search-box">' + M.icon('search', 16) +
            '<input type="search" id="inv-search" placeholder="Buscar producto, SKU o proveedor…" value="' + M.esc(f.q) + '" autocomplete="off">' +
          '</div>' +
          '<select id="inv-cat" aria-label="Categoría">' +
            '<option value="Todas">Todas las categorías</option>' +
            categorias.map(function (c) { return '<option value="' + M.esc(c) + '"' + (f.cat === c ? ' selected' : '') + '>' + M.esc(c) + '</option>'; }).join('') +
          '</select>' +
          '<select id="inv-stock" aria-label="Estado de stock">' +
            '<option value="todos"' + (f.stock === 'todos' ? ' selected' : '') + '>Todo el stock</option>' +
            '<option value="critico"' + (f.stock === 'critico' ? ' selected' : '') + '>Bajo mínimo</option>' +
            '<option value="agotado"' + (f.stock === 'agotado' ? ' selected' : '') + '>Agotados</option>' +
            '<option value="disponible"' + (f.stock === 'disponible' ? ' selected' : '') + '>Disponibles</option>' +
          '</select>' +
          '<select id="inv-sort" aria-label="Ordenar">' +
            '<option value="nombre"' + (f.sort === 'nombre' ? ' selected' : '') + '>Nombre A–Z</option>' +
            '<option value="precio"' + (f.sort === 'precio' ? ' selected' : '') + '>Precio mayor</option>' +
            '<option value="stock"' + (f.sort === 'stock' ? ' selected' : '') + '>Menor stock</option>' +
            '<option value="reciente"' + (f.sort === 'reciente' ? ' selected' : '') + '>Más recientes</option>' +
          '</select>' +
          '<span class="count" id="inv-count"></span>' +
        '</div>' +
        '<div class="table-wrap"><table class="table">' +
          '<thead><tr>' +
            '<th>Producto</th><th>Categoría</th><th class="num">Precio</th>' +
            (verCostos ? '<th class="num">Costo</th><th class="num">Margen</th>' : '') +
            '<th>Stock</th>' + (puedeEditar ? '<th class="actions">Acciones</th>' : '') +
          '</tr></thead>' +
          '<tbody id="inv-tbody"></tbody>' +
        '</table></div>' +
      '</section>';

    var tbody = M.$('#inv-tbody', root);

    function filtrados() {
      var list = M.db.productos.filter(function (p) {
        if (f.cat !== 'Todas' && p.categoria !== f.cat) return false;
        if (f.stock === 'critico' && !(Number(p.stock) > 0 && Number(p.stock) <= Number(p.minimo))) return false;
        if (f.stock === 'agotado' && Number(p.stock) > 0) return false;
        if (f.stock === 'disponible' && Number(p.stock) <= Number(p.minimo)) return false;
        if (!f.q) return true;
        return M.match(p.nombre, f.q) || M.match(p.sku, f.q) || M.match(p.categoria, f.q) ||
          M.match(p.proveedor, f.q) || M.match(p.material, f.q);
      });
      list.sort(function (a, b) {
        if (f.sort === 'precio') return Number(b.precio) - Number(a.precio);
        if (f.sort === 'stock') return Number(a.stock) - Number(b.stock);
        if (f.sort === 'reciente') return new Date(b.creado) - new Date(a.creado);
        return a.nombre.localeCompare(b.nombre, 'es');
      });
      return list;
    }

    function paintStats() {
      M.$('#inv-stat-skus', root).textContent = M.num(M.db.productos.length);
      M.$('#inv-stat-units', root).textContent = M.num(M.unidadesInventario());
      M.$('#inv-stat-value', root).textContent = M.money(M.valorInventario(), { decimals: 0 });
      M.$('#inv-stat-low', root).textContent = M.num(M.alertasStock().length);
    }

    function renderTable() {
      var list = filtrados();
      M.$('#inv-count', root).textContent = list.length + ' de ' + M.db.productos.length + ' productos';
      if (!list.length) {
        tbody.innerHTML = '<tr><td colspan="' + (4 + (verCostos ? 2 : 0) + (puedeEditar ? 1 : 0)) + '"><div class="empty-block"><span class="ico">' + M.icon('box', 30) + '</span>' +
          '<h3>Sin resultados</h3><p>Ajusta la búsqueda o los filtros.' + (puedeEditar ? ' También puedes crear un producto nuevo.' : '') + '</p>' +
          (puedeEditar ? '<button class="btn btn-primary btn-sm" id="inv-empty-nuevo">' + M.icon('plus', 14) + ' Nuevo producto</button>' : '') +
          '</div></td></tr>';
        return;
      }
      tbody.innerHTML = list.map(function (p) {
        var t = M.tone(p.categoria);
        var st = M.stockStatus(p);
        var margen = Number(p.precio) > 0 ? ((Number(p.precio) - Number(p.costo)) / Number(p.precio)) * 100 : 0;
        return '<tr>' +
          '<td><div class="cell-product">' +
            M.productThumb(p) +
            '<div class="meta"><div class="name">' + M.esc(p.nombre) + '</div><div class="sku">' + M.esc(p.sku) + (p.material ? ' · ' + M.esc(p.material) : '') + '</div></div>' +
          '</div></td>' +
          '<td>' + M.chipBadge(p.categoria, t) + '</td>' +
          '<td class="num"><strong>' + M.money(p.precio) + '</strong></td>' +
          (verCostos ? '<td class="num muted">' + M.money(p.costo) + '</td>' +
          '<td class="num">' + M.pct(margen, 0) + '</td>' : '') +
          '<td><span class="badge ' + st.className + '">' + p.stock + ' uds</span> <span class="tiny muted">mín ' + p.minimo + '</span></td>' +
          (puedeEditar ? '<td class="actions">' +
            '<button class="icon-btn" data-edit="' + p.id + '" title="Editar producto">' + M.icon('edit', 15) + '</button>' +
            '<button class="icon-btn" data-entry="' + p.id + '" title="Registrar entrada">' + M.icon('download', 15) + '</button>' +
            '<button class="icon-btn danger" data-del="' + p.id + '" title="Eliminar producto">' + M.icon('trash', 15) + '</button>' +
          '</td>' : '') +
        '</tr>';
      }).join('');
    }

    function refresh() {
      paintStats();
      renderTable();
    }

    /* ---------- filtros ---------- */
    var search = M.$('#inv-search', root);
    search.addEventListener('input', M.debounce(function () {
      f.q = search.value.trim();
      renderTable();
    }, 120));

    M.$('#inv-cat', root).addEventListener('change', function (e) { f.cat = e.target.value; renderTable(); });
    M.$('#inv-stock', root).addEventListener('change', function (e) { f.stock = e.target.value; renderTable(); });
    M.$('#inv-sort', root).addEventListener('change', function (e) { f.sort = e.target.value; renderTable(); });

    /* ---------- acciones ---------- */
    tbody.addEventListener('click', function (e) {
      if (!puedeEditar) return;
      var edit = e.target.closest('[data-edit]');
      var entry = e.target.closest('[data-entry]');
      var del = e.target.closest('[data-del]');
      var emptyNew = e.target.closest('#inv-empty-nuevo');
      if (emptyNew) return M.openProductoForm();
      if (edit) return M.openProductoForm(edit.getAttribute('data-edit'));
      if (entry) return M.openEntrada(entry.getAttribute('data-entry'));
      if (del) {
        var p = M.producto(del.getAttribute('data-del'));
        if (!p) return;
        var enVentas = M.db.ventas.some(function (v) {
          return v.items.some(function (it) { return it.productoId === p.id; });
        });
        M.confirm({
          title: '¿Eliminar “' + p.nombre + '”?',
          message: 'Se quitará del catálogo junto con su historial de movimientos. Esta acción no se puede deshacer.',
          detail: enVentas ? 'Este producto aparece en ventas anteriores. Los tickets conservarán el nombre y precio registrados.' : '',
          confirmText: 'Eliminar producto',
          danger: true
        }).then(function (ok) {
          if (!ok) return;
          M.db.productos = M.db.productos.filter(function (x) { return x.id !== p.id; });
          M.db.movimientos = M.db.movimientos.filter(function (m) { return m.productoId !== p.id; });
          M.persist();
          M.toast('Producto eliminado del catálogo.', 'success');
          refresh();
        });
      }
    });

    var btnNuevo = M.$('#inv-nuevo', root);
    if (btnNuevo) btnNuevo.addEventListener('click', function () { M.openProductoForm(); });
    var btnEntrada = M.$('#inv-entrada', root);
    if (btnEntrada) btnEntrada.addEventListener('click', function () { M.openEntrada(); });

    M.$('#inv-export', root).addEventListener('click', function () {
      var rows = [['SKU', 'Producto', 'Categoría', 'Material', 'Medidas', 'Costo', 'Precio', 'Stock', 'Mínimo', 'Proveedor', 'Valor a costo']];
      filtrados().forEach(function (p) {
        rows.push([p.sku, p.nombre, p.categoria, p.material || '', p.medidas || '', p.costo, p.precio, p.stock, p.minimo, p.proveedor || '', Number(p.stock) * Number(p.costo)]);
      });
      M.download('inventario-' + M.isoDate(new Date()) + '.csv', '\uFEFF' + M.toCSV(rows), 'text/csv');
      M.toast('Inventario exportado en CSV.', 'success');
    });

    refresh();
  };

  /* =========================================================
     Formulario de producto
     ========================================================= */
  M.openProductoForm = function (id) {
    if (!M.puede('inventario', 'edit')) {
      M.toast('Tu rol solo puede consultar el inventario.', 'warning');
      return;
    }
    var p = id ? M.producto(id) : null;
    var editando = !!p;
    var categorias = M.categorias();
    var imagenActual = (p && p.imagen) || '';
    var imagenNueva = '';
    var valores = p || {
      nombre: '', sku: '', categoria: '', material: '', medidas: '',
      costo: '', precio: '', stock: 0, minimo: M.db.config.minimoDefault || 3,
      proveedor: '', notas: '', imagen: ''
    };

    M.modal({
      title: editando ? 'Editar producto' : 'Nuevo producto',
      subtitle: editando ? 'SKU ' + p.sku : 'Agrega una pieza al catálogo de la tienda.',
      size: 'lg',
      body:
        '<form id="prod-form" class="form-grid" novalidate>' +
          '<div class="field span2">' +
            '<span>Imagen del producto</span>' +
            '<div class="image-picker" id="prod-image-picker">' +
              '<div class="image-preview" id="prod-image-preview"></div>' +
              '<div class="image-picker-actions">' +
                '<div class="image-picker-buttons">' +
                  '<button type="button" class="btn btn-soft btn-sm" id="prod-image-select">' + M.icon('plus', 14) + ' Elegir imagen</button>' +
                  '<button type="button" class="btn btn-soft btn-sm" id="prod-image-remove">Quitar</button>' +
                '</div>' +
                '<small class="help">JPG, PNG o WebP. La foto se optimiza a 1400 px antes de subirse.</small>' +
                '<input type="file" id="prod-image-input" accept="image/jpeg,image/png,image/webp" hidden>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<label class="field span2"><span>Nombre del producto <i class="req">*</i></span>' +
            '<input name="nombre" value="' + M.esc(valores.nombre) + '" placeholder="Ej. Sofá Modular Aria" autocomplete="off">' +
            '<small class="error">Escribe el nombre del producto.</small></label>' +
          '<label class="field"><span>SKU / código <i class="req">*</i></span>' +
            '<input name="sku" value="' + M.esc(valores.sku) + '" placeholder="SOF-103" autocomplete="off">' +
            '<small class="error">SKU requerido y único.</small></label>' +
          '<label class="field"><span>Categoría <i class="req">*</i></span>' +
            '<input name="categoria" value="' + M.esc(valores.categoria) + '" list="cat-list" placeholder="Salas" autocomplete="off">' +
            '<datalist id="cat-list">' + categorias.map(function (c) { return '<option value="' + M.esc(c) + '"></option>'; }).join('') + '</datalist>' +
            '<small class="error">Indica una categoría.</small></label>' +
          '<label class="field"><span>Material / acabado</span>' +
            '<input name="material" value="' + M.esc(valores.material) + '" placeholder="Roble macizo, lino…"></label>' +
          '<label class="field"><span>Medidas</span>' +
            '<input name="medidas" value="' + M.esc(valores.medidas) + '" placeholder="200 × 90 × 76 cm"></label>' +
          '<label class="field"><span>Costo unitario <i class="req">*</i></span>' +
            '<input name="costo" type="number" min="0" step="0.01" value="' + M.esc(valores.costo) + '" placeholder="0.00">' +
            '<small class="error">Ingresa un costo válido.</small></label>' +
          '<label class="field"><span>Precio de venta <i class="req">*</i></span>' +
            '<input name="precio" type="number" min="0" step="0.01" value="' + M.esc(valores.precio) + '" placeholder="0.00">' +
            '<small class="error">Ingresa un precio válido.</small></label>' +
          '<label class="field"><span>' + (editando ? 'Stock actual' : 'Stock inicial') + '</span>' +
            '<input name="stock" type="number" min="0" step="1" value="' + M.esc(valores.stock) + '">' +
            '<small class="help">' + (editando ? 'Si cambia, se registra un ajuste en el historial.' : 'Se registra como entrada de inventario.') + '</small></label>' +
          '<label class="field"><span>Stock mínimo</span>' +
            '<input name="minimo" type="number" min="0" step="1" value="' + M.esc(valores.minimo) + '"></label>' +
          '<label class="field span2"><span>Proveedor</span>' +
            '<input name="proveedor" value="' + M.esc(valores.proveedor) + '" list="prov-list" placeholder="Muebles del Valle" autocomplete="off">' +
            '<datalist id="prov-list">' + (M.db.proveedores || []).map(function (pr) { return '<option value="' + M.esc(pr.nombre) + '"></option>'; }).join('') + '</datalist></label>' +
          '<label class="field span2"><span>Notas internas</span>' +
            '<textarea name="notas" placeholder="Detalles de entrega, variantes, etc.">' + M.esc(valores.notas) + '</textarea></label>' +
        '</form>',
      footer:
        '<button class="btn btn-soft" data-x="cancel">Cancelar</button>' +
        '<button class="btn btn-primary" type="submit" form="prod-form">' + M.icon('check', 16) + ' ' + (editando ? 'Guardar cambios' : 'Crear producto') + '</button>',
      onMount: function (m) {
        m.el.querySelector('[data-x="cancel"]').addEventListener('click', m.close);
        var form = M.$('#prod-form', m.el);
        var preview = M.$('#prod-image-preview', m.el);
        var inputImagen = M.$('#prod-image-input', m.el);
        var removeImagen = M.$('#prod-image-remove', m.el);
        var submitBtn = m.el.querySelector('button[type="submit"][form="prod-form"]');

        function paintImagen() {
          var src = imagenNueva || (imagenActual ? M.api.assetUrl(imagenActual) : '');
          preview.classList.toggle('has-img', !!src);
          preview.innerHTML = src
            ? '<img src="' + M.esc(src) + '" alt="Vista previa de la imagen">'
            : M.icon('box', 28) + '<span>Sin imagen</span>';
          removeImagen.disabled = !src;
        }

        M.$('#prod-image-select', m.el).addEventListener('click', function () {
          inputImagen.click();
        });
        inputImagen.addEventListener('change', function () {
          var file = inputImagen.files && inputImagen.files[0];
          if (!file) return;
          preview.classList.add('loading');
          M.comprimirImagen(file).then(function (dataUrl) {
            imagenNueva = dataUrl;
            paintImagen();
            M.toast('Imagen lista para guardar.', 'info');
          }).catch(function (err) {
            M.toast(err.message, 'error');
          }).then(function () {
            preview.classList.remove('loading');
            inputImagen.value = '';
          });
        });
        removeImagen.addEventListener('click', function () {
          imagenNueva = '';
          imagenActual = '';
          paintImagen();
        });
        paintImagen();

        form.addEventListener('submit', function (e) {
          e.preventDefault();
          var d = M.formData(form);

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
          M.$$('.field', form).forEach(function (x) { x.classList.remove('invalid'); });

          if (!d.nombre) return invalid('nombre');
          if (!d.sku) return invalid('sku');
          var sku = d.sku.toUpperCase();
          var duplicado = M.db.productos.some(function (x) {
            return x.sku.toUpperCase() === sku && (!editando || x.id !== p.id);
          });
          if (duplicado) return invalid('sku', 'Ya existe un producto con este SKU.');
          if (!d.categoria) return invalid('categoria');
          if (!(Number(d.costo) >= 0) || d.costo === '') return invalid('costo');
          if (!(Number(d.precio) > 0)) return invalid('precio');
          if (Number(d.stock) < 0) return invalid('stock');
          if (Number(d.minimo) < 0) return invalid('minimo');

          var stockDeseado = Math.round(Number(d.stock) || 0);

          function guardar(imagen) {
            if (editando) {
              p.nombre = d.nombre;
              p.sku = sku;
              p.categoria = d.categoria;
              p.material = d.material;
              p.medidas = d.medidas;
              p.costo = Number(d.costo);
              p.precio = Number(d.precio);
              p.minimo = Math.round(Number(d.minimo) || 0);
              p.proveedor = d.proveedor;
              p.notas = d.notas;
              p.imagen = imagen || '';
              var delta = stockDeseado - Number(p.stock);
              if (delta !== 0) {
                M.registrarMovimiento({
                  productoId: p.id,
                  cantidad: delta,
                  tipo: 'ajuste',
                  motivo: 'Ajuste desde la ficha del producto',
                  ref: ''
                });
              }
              M.persist();
              M.toast('Producto actualizado.', 'success');
            } else {
              var nuevo = {
                id: M.uid('prod'),
                sku: sku,
                nombre: d.nombre,
                categoria: d.categoria,
                material: d.material,
                medidas: d.medidas,
                costo: Number(d.costo),
                precio: Number(d.precio),
                stock: 0,
                minimo: Math.round(Number(d.minimo) || 0),
                proveedor: d.proveedor,
                notas: d.notas,
                imagen: imagen || '',
                activo: true,
                creado: new Date().toISOString()
              };
              M.db.productos.push(nuevo);
              if (stockDeseado > 0) {
                M.registrarMovimiento({
                  productoId: nuevo.id,
                  cantidad: stockDeseado,
                  tipo: 'entrada',
                  motivo: 'Stock inicial del producto',
                  ref: ''
                });
              }
              M.persist();
              M.toast('Producto creado con SKU ' + sku + '.', 'success');
            }
            m.close();
            M.renderCurrent();
          }

          if (!imagenNueva) return guardar(imagenActual);

          var htmlOriginal = submitBtn ? submitBtn.innerHTML : '';
          if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.innerHTML = M.icon('download', 16) + ' Subiendo imagen…';
          }
          M.api.uploadImage(imagenNueva).then(function (res) {
            guardar(res.url);
          }).catch(function (err) {
            if (submitBtn) {
              submitBtn.disabled = false;
              submitBtn.innerHTML = htmlOriginal;
            }
            M.toast('No se pudo subir la imagen: ' + err.message, 'error');
          });
        });
      }
    });
  };

  /* =========================================================
     Entrada de inventario
     ========================================================= */
  M.openEntrada = function (productoId) {
    if (!M.puede('inventario', 'edit')) {
      M.toast('Tu rol solo puede consultar el inventario.', 'warning');
      return;
    }
    var activos = M.db.productos.filter(function (p) { return p.activo !== false; });
    if (!activos.length) {
      M.toast('Primero crea un producto en el catálogo.', 'warning');
      return;
    }
    var preselected = productoId && M.producto(productoId) ? productoId : activos[0].id;
    var prod = M.producto(preselected);

    M.modal({
      title: 'Registrar entrada',
      subtitle: 'Repón stock y actualiza el costo de compra si lo necesitas.',
      size: 'md',
      body:
        '<form id="entrada-form" class="form-grid" novalidate>' +
          '<label class="field span2"><span>Producto <i class="req">*</i></span>' +
            '<select name="productoId">' +
              activos.map(function (p) {
                return '<option value="' + p.id + '"' + (p.id === preselected ? ' selected' : '') + '>' + M.esc(p.nombre) + ' · ' + M.esc(p.sku) + '</option>';
              }).join('') +
            '</select>' +
          '</label>' +
          '<label class="field"><span>Cantidad <i class="req">*</i></span>' +
            '<input name="cantidad" type="number" min="1" step="1" value="1">' +
            '<small class="error">Indica una cantidad mayor a cero.</small></label>' +
          '<label class="field"><span>Costo unitario</span>' +
            '<input name="costo" type="number" min="0" step="0.01" value="' + M.esc(prod.costo) + '">' +
            '<small class="help">Se actualiza el costo del producto.</small></label>' +
          '<label class="field"><span>Motivo</span>' +
            '<select name="motivo">' +
              '<option>Compra a proveedor</option><option>Devolución de cliente</option>' +
              '<option>Reposición de stock</option><option>Transferencia entre sucursales</option>' +
            '</select></label>' +
          '<label class="field"><span>Referencia / factura</span>' +
            '<input name="ref" placeholder="FAC-2041"></label>' +
          '<div class="span2" id="entrada-hint"></div>' +
        '</form>',
      footer:
        '<button class="btn btn-soft" data-x="cancel">Cancelar</button>' +
        '<button class="btn btn-primary" type="submit" form="entrada-form">' + M.icon('download', 16) + ' Registrar entrada</button>',
      onMount: function (m) {
        m.el.querySelector('[data-x="cancel"]').addEventListener('click', m.close);
        var form = M.$('#entrada-form', m.el);
        var select = form.querySelector('[name="productoId"]');
        var hint = M.$('#entrada-hint', m.el);

        function paintHint() {
          var p = M.producto(select.value);
          if (!p) return;
          hint.innerHTML = '<div class="confirm-detail" style="background:var(--surface-2);color:var(--ink-2)">' +
            'Stock actual de <strong>' + M.esc(p.nombre) + '</strong>: <strong>' + p.stock + ' piezas</strong> · mínimo ' + p.minimo + '.</div>';
          var costoInput = form.querySelector('[name="costo"]');
          if (costoInput) costoInput.value = p.costo;
        }
        select.addEventListener('change', paintHint);
        paintHint();

        form.addEventListener('submit', function (e) {
          e.preventDefault();
          var d = M.formData(form);
          var qty = Math.round(Number(d.cantidad) || 0);
          if (qty <= 0) {
            var field = form.querySelector('[name="cantidad"]').closest('.field');
            field.classList.add('invalid');
            form.querySelector('[name="cantidad"]').focus();
            return;
          }
          var mov = M.entradaInventario(d.productoId, qty, d.motivo, Number(d.costo) || null, d.ref);
          if (!mov) {
            M.toast('No se pudo registrar la entrada.', 'error');
            return;
          }
          var p = M.producto(d.productoId);
          M.toast('Entrada registrada: +' + qty + ' piezas de ' + p.nombre + '.', 'success');
          m.close();
          M.renderCurrent();
        });
      }
    });
  };

})(window.M);
