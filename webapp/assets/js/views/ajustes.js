/* =========================================================
   Vista · Ajustes, respaldo y datos
   ========================================================= */
(function (M) {
  'use strict';

  M.views = M.views || {};

  M.views.ajustes = function (root) {
    var cfg = M.db.config;
    var db = M.db;
    var raw = '';
    try { raw = JSON.stringify(db); } catch (e) {}
    var bytes = new Blob([raw]).size;
    var sizeLabel = bytes > 1048576 ? (bytes / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(bytes / 1024)) + ' KB';

    root.innerHTML =
      '<div class="page-head">' +
        '<div>' +
          '<h1>Ajustes</h1>' +
          '<p class="sub">Datos de la tienda, preferencias de venta y respaldos de tu información.</p>' +
        '</div>' +
      '</div>' +

      '<div class="settings-grid">' +
        '<section class="card">' +
          '<div class="card-head"><div><h2 class="section-title">Datos de la tienda</h2><p class="section-sub">Aparecen en los tickets y reportes.</p></div></div>' +
          '<div class="card-body">' +
            '<form id="cfg-tienda" class="form-grid">' +
              '<label class="field span2"><span>Nombre comercial</span><input name="tienda" value="' + M.esc(cfg.tienda) + '" required></label>' +
              '<label class="field span2"><span>Lema / descripción corta</span><input name="slogan" value="' + M.esc(cfg.slogan || '') + '"></label>' +
              '<label class="field"><span>Teléfono</span><input name="telefono" value="' + M.esc(cfg.telefono || '') + '"></label>' +
              '<label class="field"><span>Correo</span><input name="email" type="email" value="' + M.esc(cfg.email || '') + '"></label>' +
              '<label class="field span2"><span>Dirección</span><input name="direccion" value="' + M.esc(cfg.direccion || '') + '"></label>' +
              '<label class="field"><span>Ciudad</span><input name="ciudad" value="' + M.esc(cfg.ciudad || '') + '"></label>' +
              '<label class="field"><span>RFC</span><input name="rfc" value="' + M.esc(cfg.rfc || '') + '"></label>' +
            '</form>' +
          '</div>' +
          '<div class="card-foot"><span class="tiny muted">Se guarda en PostgreSQL.</span>' +
            '<button class="btn btn-primary btn-sm" type="submit" form="cfg-tienda">' + M.icon('check', 15) + ' Guardar</button></div>' +
        '</section>' +

        '<section class="card">' +
          '<div class="card-head"><div><h2 class="section-title">Preferencias de venta</h2><p class="section-sub">Cálculos, moneda y mensaje del ticket.</p></div></div>' +
          '<div class="card-body">' +
            '<form id="cfg-venta" class="form-grid">' +
              '<label class="field"><span>Moneda</span><select name="moneda">' +
                ['MXN', 'USD', 'EUR', 'COP', 'CLP', 'ARS', 'PEN'].map(function (m) {
                  return '<option value="' + m + '"' + (cfg.moneda === m ? ' selected' : '') + '>' + m + ' · ' + ({ MXN: 'Peso mexicano', USD: 'Dólar', EUR: 'Euro', COP: 'Peso colombiano', CLP: 'Peso chileno', ARS: 'Peso argentino', PEN: 'Sol' }[m]) + '</option>';
                }).join('') +
              '</select></label>' +
              '<label class="field"><span>IVA (%)</span><input name="iva" type="number" min="0" max="100" step="0.01" value="' + M.esc(cfg.iva) + '"></label>' +
              '<label class="field"><span>Stock mínimo por defecto</span><input name="minimoDefault" type="number" min="0" step="1" value="' + M.esc(cfg.minimoDefault) + '">' +
                '<small class="help">Se usa al crear productos nuevos.</small></label>' +
              '<label class="field"><span>Folio actual</span><input name="folio" type="number" min="1" step="1" value="' + M.esc(cfg.folio) + '">' +
                '<small class="help">Siguiente número de venta.</small></label>' +
              '<label class="field span2"><span>Mensaje al pie del ticket</span><textarea name="ticketMensaje" rows="2">' + M.esc(cfg.ticketMensaje || '') + '</textarea></label>' +
            '</form>' +
          '</div>' +
          '<div class="card-foot"><span class="tiny muted">Los precios incluyen IVA.</span>' +
            '<button class="btn btn-primary btn-sm" type="submit" form="cfg-venta">' + M.icon('check', 15) + ' Guardar</button></div>' +
        '</section>' +

        '<section class="card">' +
          '<div class="card-head"><div><h2 class="section-title">Respaldo y datos</h2><p class="section-sub">Descarga una copia o restaura tu información.</p></div></div>' +
          '<div class="card-body">' +
            '<div style="margin-bottom:16px">' +
              '<div class="stat-line"><span class="muted">Productos</span><strong>' + M.num(db.productos.length) + '</strong></div>' +
              '<div class="stat-line"><span class="muted">Ventas registradas</span><strong>' + M.num(db.ventas.length) + '</strong></div>' +
              '<div class="stat-line"><span class="muted">Clientes</span><strong>' + M.num(db.clientes.length) + '</strong></div>' +
              '<div class="stat-line"><span class="muted">Movimientos</span><strong>' + M.num(db.movimientos.length) + '</strong></div>' +
              '<div class="stat-line"><span class="muted">Tamaño del estado</span><strong>' + sizeLabel + '</strong></div>' +
            '</div>' +
            '<div class="data-actions">' +
              '<button class="data-action" id="cfg-backup"><span class="da-ico">' + M.icon('download', 16) + '</span><span><strong>Descargar respaldo</strong><span>Archivo JSON con todos tus datos</span></span></button>' +
              '<button class="data-action" id="cfg-import"><span class="da-ico">' + M.icon('upload', 16) + '</span><span><strong>Importar respaldo</strong><span>Restaura desde un archivo JSON</span></span></button>' +
              '<button class="data-action" id="cfg-demo"><span class="da-ico">' + M.icon('refresh', 16) + '</span><span><strong>Restaurar datos de ejemplo</strong><span>Vuelve al catálogo y ventas de demostración</span></span></button>' +
              '<button class="data-action danger" id="cfg-clear"><span class="da-ico">' + M.icon('trash', 16) + '</span><span><strong>Borrar todos los datos</strong><span>Empieza con el sistema vacío</span></span></button>' +
            '</div>' +
            '<input type="file" id="cfg-file" accept="application/json,.json" hidden>' +
          '</div>' +
        '</section>' +

        '<section class="card">' +
          '<div class="card-head"><div><h2 class="section-title">Acerca del sistema</h2><p class="section-sub">Roble &amp; Co. · punto de venta e inventario</p></div></div>' +
          '<div class="card-body">' +
            '<div class="row" style="gap:13px;align-items:flex-start;margin-bottom:14px">' +
              '<div class="brand-mark" style="background:linear-gradient(150deg,#f3e7d8,#d9c3aa);color:#3a2414">R&amp;</div>' +
              '<div><div style="font-family:var(--serif);font-size:17px;font-weight:600;letter-spacing:-.02em">Roble &amp; Co.</div>' +
              '<div class="small muted">Sistema de ventas e inventario · v2.0</div></div>' +
            '</div>' +
            '<p class="small muted" style="line-height:1.65">Los datos se guardan en PostgreSQL y se comparten entre la WebApp y la APK. El servidor valida el PIN y conserva una auditoría de los cambios. Descarga un respaldo con frecuencia.</p>' +
            '<div class="stat-line mt-16"><span class="muted">Creado</span><strong>' + M.fmtDate(db.meta && db.meta.creado ? db.meta.creado : new Date()) + '</strong></div>' +
            '<div class="stat-line"><span class="muted">Modo</span><strong>' + (db.meta && db.meta.demo ? 'Datos de ejemplo' : 'Datos propios') + '</strong></div>' +
            '<div class="stat-line"><span class="muted">Almacenamiento</span><strong>PostgreSQL · centralizado</strong></div>' +
            '<div class="stat-line"><span class="muted">Servidor</span><strong style="font-size:10.5px;font-weight:500">' + M.esc(M.api.base()) + '</strong></div>' +
            '<div class="confirm-detail" style="background:var(--surface-2);color:var(--muted);margin-top:14px">' +
              'Consejo: usa <strong>Ctrl/Cmd + P</strong> desde un ticket para imprimirlo, y exporta reportes en CSV para abrirlos en Excel.' +
            '</div>' +
          '</div>' +
        '</section>' +
      '</div>';

    /* ---------- guardar tienda ---------- */
    M.$('#cfg-tienda', root).addEventListener('submit', function (e) {
      e.preventDefault();
      var d = M.formData(e.target);
      if (!d.tienda) {
        M.toast('El nombre comercial no puede quedar vacío.', 'warning');
        return;
      }
      Object.assign(cfg, d);
      M.persist();
      M.syncBrand();
      M.toast('Datos de la tienda guardados.', 'success');
      M.renderCurrent();
    });

    /* ---------- guardar preferencias ---------- */
    M.$('#cfg-venta', root).addEventListener('submit', function (e) {
      e.preventDefault();
      var d = M.formData(e.target);
      cfg.moneda = d.moneda;
      cfg.iva = M.clamp(Number(d.iva) || 0, 0, 100);
      cfg.minimoDefault = Math.max(0, Math.round(Number(d.minimoDefault) || 0));
      cfg.folio = Math.max(1, Math.round(Number(d.folio) || 1));
      cfg.ticketMensaje = d.ticketMensaje;
      M.persist();
      M.toast('Preferencias actualizadas.', 'success');
      M.renderCurrent();
    });

    /* ---------- respaldo ---------- */
    M.$('#cfg-backup', root).addEventListener('click', function () {
      M.download('respaldo-roble-' + M.isoDate(new Date()) + '.json', M.backupJSON(), 'application/json');
      M.toast('Respaldo descargado.', 'success');
    });

    var file = M.$('#cfg-file', root);
    M.$('#cfg-import', root).addEventListener('click', function () { file.click(); });
    file.addEventListener('change', function () {
      var f = file.files && file.files[0];
      if (!f) return;
      var reader = new FileReader();
      reader.onload = function () {
        M.confirm({
          title: '¿Importar respaldo?',
          message: 'Se reemplazarán todos los datos actuales por los del archivo. Te recomendamos descargar un respaldo antes de continuar.',
          confirmText: 'Sí, importar',
          danger: true
        }).then(function (ok) {
          if (!ok) return;
          return M.importJSON(String(reader.result)).then(function (res) {
            if (res.error) {
              M.toast(res.error, 'error');
              return;
            }
            M.toast('Respaldo importado correctamente.', 'success');
            if (!M.refreshSession()) return;
            M.syncBrand();
            M.go('panel');
          });
        });
      };
      reader.readAsText(f);
      file.value = '';
    });

    M.$('#cfg-demo', root).addEventListener('click', function () {
      M.confirm({
        title: '¿Restaurar datos de ejemplo?',
        message: 'Se reemplazará todo el contenido actual por el catálogo y las ventas de demostración. Descarga un respaldo si quieres conservar tus datos.',
        confirmText: 'Restaurar demo',
        danger: true
      }).then(function (ok) {
        if (!ok) return;
        return M.resetDemo().then(function () {
          M.invState = { q: '', cat: 'Todas', stock: 'todos', sort: 'nombre' };
          M.cliState = { q: '', tipo: 'todos' };
          M.movState = { q: '', tipo: 'todos' };
          M.resetPOS();
          M.toast('Datos de ejemplo restaurados.', 'success');
          if (!M.refreshSession()) return;
          M.syncBrand();
          M.go('panel');
        }).catch(function (err) {
          M.toast('No se pudo restaurar: ' + err.message, 'error');
        });
      });
    });

    M.$('#cfg-clear', root).addEventListener('click', function () {
      M.confirm({
        title: '¿Borrar todos los datos?',
        message: 'Se eliminarán productos, ventas, clientes y movimientos. Esta acción no se puede deshacer.',
        detail: 'Descarga un respaldo antes de continuar si necesitas conservar la información.',
        confirmText: 'Borrar todo',
        danger: true
      }).then(function (ok) {
        if (!ok) return;
        return M.clearAll().then(function () {
          M.invState = { q: '', cat: 'Todas', stock: 'todos', sort: 'nombre' };
          M.cliState = { q: '', tipo: 'todos' };
          M.movState = { q: '', tipo: 'todos' };
          M.resetPOS();
          M.syncBrand();
          M.toast('Sistema vacío. Ya puedes empezar a capturar.', 'success');
          M.go('panel');
        }).catch(function (err) {
          M.toast('No se pudo borrar: ' + err.message, 'error');
        });
      });
    });
  };

})(window.M);
