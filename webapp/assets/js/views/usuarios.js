/* =========================================================
   Vista · Usuarios, roles y permisos
   ========================================================= */
(function (M) {
  'use strict';

  M.views = M.views || {};

  function modulosDeRol(rol) {
    var map = M.PERMISOS[rol] || {};
    return Object.keys(M.MODULOS).filter(function (mod) { return map[mod]; }).map(function (mod) {
      var nivel = map[mod];
      return '<span>' + M.esc(M.MODULOS[mod]) + (nivel === 'edit' ? '' : ' · ver') + '</span>';
    }).join('');
  }

  M.views.usuarios = function (root) {
    var users = (M.db.usuarios || []).slice().sort(function (a, b) {
      return M.ROLE_ORDER.indexOf(a.rol) - M.ROLE_ORDER.indexOf(b.rol) || a.nombre.localeCompare(b.nombre, 'es');
    });

    root.innerHTML =
      '<div class="page-head">' +
        '<div>' +
          '<h1>Usuarios y roles</h1>' +
          '<p class="sub">Define quién puede vender, mover inventario, comprar a proveedores y consultar reportes.</p>' +
        '</div>' +
        '<div class="page-head-actions">' +
          '<button class="btn btn-primary" id="usr-nuevo">' + M.icon('plus', 16) + ' Nuevo usuario</button>' +
        '</div>' +
      '</div>' +

      '<div class="access-note">' + M.icon('shield', 16) +
        '<span>El acceso se valida al iniciar sesión y en cada sección. Ocultar un módulo del menú no basta: las rutas y las acciones de escritura también quedan bloqueadas.</span>' +
      '</div>' +

      '<section class="card" style="margin-bottom:18px">' +
        '<div class="card-head"><div><h2 class="section-title">Matriz de roles</h2>' +
          '<p class="section-sub">Cada rol tiene un alcance distinto. Los permisos se aplican de inmediato.</p></div></div>' +
        '<div class="card-body"><div class="roles-grid">' +
          M.ROLE_ORDER.map(function (rol) {
            var r = M.ROLES[rol];
            return '<article class="role-card">' +
              '<div class="role-card-top">' +
                '<span class="role-card-mark" style="background:' + r.tone.bg + ';color:' + r.tone.ink + '">' + r.short + '</span>' +
                '<h3>' + M.esc(r.label) + '</h3>' +
              '</div>' +
              '<p>' + M.esc(r.desc) + '</p>' +
              '<div class="role-modules">' + modulosDeRol(rol) + '</div>' +
            '</article>';
          }).join('') +
        '</div></div>' +
      '</section>' +

      '<section class="card flush">' +
        '<div class="card-head" style="padding:18px 20px 14px"><div><h2 class="section-title">Equipo con acceso</h2>' +
          '<p class="section-sub">' + users.length + ' usuario' + (users.length === 1 ? '' : 's') + ' · PIN de 4 dígitos por persona</p></div></div>' +
        '<div class="table-wrap"><table class="table">' +
          '<thead><tr><th>Usuario</th><th>Rol</th><th>PIN</th><th>Estado</th><th class="actions">Acciones</th></tr></thead>' +
          '<tbody id="usr-tbody"></tbody>' +
        '</table></div>' +
      '</section>';

    var tbody = M.$('#usr-tbody', root);

    function renderTable() {
      if (!users.length) {
        tbody.innerHTML = '<tr><td colspan="5"><div class="empty-block"><span class="ico">' + M.icon('users', 30) + '</span>' +
          '<h3>Sin usuarios</h3><p>Crea al menos un administrador para operar el sistema.</p></div></td></tr>';
        return;
      }
      tbody.innerHTML = users.map(function (u) {
        var rol = M.ROLES[u.rol] || {};
        var tone = rol.tone || { bg: '#efe1d3', ink: '#6b4326' };
        var actual = M.currentUser && M.currentUser.id === u.id;
        return '<tr>' +
          '<td><div class="user-cell">' +
            '<span class="avatar" style="background:' + tone.bg + ';color:' + tone.ink + '">' + M.esc(M.initials(u.nombre)) + '</span>' +
            '<div><div class="name">' + M.esc(u.nombre) + '</div>' +
            '<div class="tiny muted">' + (actual ? 'Sesión actual' : 'Desde ' + M.fmtDate(u.creado)) + '</div></div>' +
          '</div></td>' +
          '<td><span class="role-chip" style="background:' + tone.bg + ';color:' + tone.ink + '">' + M.esc(rol.label || 'Sin rol') + '</span></td>' +
          '<td><span class="pin-mask">••••</span> <span class="tiny muted">4 dígitos</span></td>' +
          '<td>' + (u.activo !== false
            ? '<span class="status-dot">Activo</span>'
            : '<span class="status-dot off">Inactivo</span>') + '</td>' +
          '<td class="actions">' +
            '<button class="icon-btn" data-edit="' + u.id + '" title="Editar usuario">' + M.icon('edit', 15) + '</button>' +
            (actual ? '' : '<button class="icon-btn danger" data-del="' + u.id + '" title="Eliminar usuario">' + M.icon('trash', 15) + '</button>') +
          '</td>' +
        '</tr>';
      }).join('');
    }

    function refresh() {
      users = (M.db.usuarios || []).slice().sort(function (a, b) {
        return M.ROLE_ORDER.indexOf(a.rol) - M.ROLE_ORDER.indexOf(b.rol) || a.nombre.localeCompare(b.nombre, 'es');
      });
      renderTable();
    }

    tbody.addEventListener('click', function (e) {
      var edit = e.target.closest('[data-edit]');
      var del = e.target.closest('[data-del]');
      if (edit) return M.openUsuarioForm(edit.getAttribute('data-edit'), refresh);
      if (del) {
        var u = M.usuario(del.getAttribute('data-del'));
        if (!u) return;
        M.confirm({
          title: '¿Eliminar a ' + u.nombre + '?',
          message: 'La cuenta dejará de aparecer en la pantalla de acceso. Su historial de operaciones se conserva.',
          detail: 'Rol: ' + M.rolLabel(u.rol),
          confirmText: 'Eliminar usuario',
          danger: true
        }).then(function (ok) {
          if (!ok) return;
          return M.eliminarUsuario(u.id).then(function (res) {
            if (res.error) {
              M.toast(res.error, 'error');
              return;
            }
            M.toast('Usuario eliminado.', 'success');
            refresh();
          });
        });
      }
    });

    M.$('#usr-nuevo', root).addEventListener('click', function () { M.openUsuarioForm(null, refresh); });

    renderTable();
  };

  M.openUsuarioForm = function (id, onSaved) {
    if (!M.esAdmin()) {
      M.toast('Solo un administrador puede gestionar usuarios.', 'warning');
      return;
    }
    var u = id ? M.usuario(id) : null;
    var editando = !!u;
    var actual = editando && M.currentUser && M.currentUser.id === u.id;
    var valores = u || { nombre: '', rol: 'ventas', activo: true };

    M.modal({
      title: editando ? 'Editar usuario' : 'Nuevo usuario',
      subtitle: editando ? 'Actualiza el nombre, rol o PIN de acceso.' : 'Crea una cuenta con su propio rol y PIN.',
      size: 'md',
      body:
        '<form id="usr-form" class="form-grid" novalidate>' +
          '<label class="field span2"><span>Nombre completo <i class="req">*</i></span>' +
            '<input name="nombre" value="' + M.esc(valores.nombre) + '" placeholder="Ej. Diego Ramírez" autocomplete="off">' +
            '<small class="error">Escribe el nombre del usuario.</small></label>' +
          '<label class="field"><span>Rol <i class="req">*</i></span>' +
            '<select name="rol"' + (actual ? ' disabled' : '') + '>' +
              M.ROLE_ORDER.map(function (rol) {
                return '<option value="' + rol + '"' + (valores.rol === rol ? ' selected' : '') + '>' + M.esc(M.ROLES[rol].label) + '</option>';
              }).join('') +
            '</select>' +
            (actual ? '<small class="help">No puedes cambiar tu propio rol.</small>' : '<small class="help">Define qué módulos verá y si puede editar.</small>') +
          '</label>' +
          '<label class="field"><span>PIN de acceso' + (editando ? '' : ' <i class="req">*</i>') + '</span>' +
            '<input name="pin" inputmode="numeric" maxlength="4" pattern="\\d{4}" value="" placeholder="' + (editando ? 'Nuevo PIN (opcional)' : '4 dígitos') + '" autocomplete="off">' +
            '<small class="error">Debe tener 4 dígitos y no repetirse.</small>' +
            (editando ? '<small class="help">Déjalo en blanco para conservar el PIN actual.</small>' : '') +
          '</label>' +
          '<div class="span2">' +
            '<label class="check-line" style="display:flex;align-items:center;gap:8px;font-size:12px;color:var(--ink-2)">' +
              '<input type="checkbox" name="activo"' + (valores.activo !== false ? ' checked' : '') + (actual ? ' disabled' : '') + '>' +
              '<span>Cuenta activa (puede iniciar sesión)</span>' +
            '</label>' +
          '</div>' +
          '<div class="span2" id="usr-role-note"></div>' +
        '</form>',
      footer:
        '<button class="btn btn-soft" data-x="cancel">Cancelar</button>' +
        '<button class="btn btn-primary" type="submit" form="usr-form">' + M.icon('check', 16) + ' ' + (editando ? 'Guardar cambios' : 'Crear usuario') + '</button>',
      onMount: function (m) {
        m.el.querySelector('[data-x="cancel"]').addEventListener('click', m.close);
        var form = M.$('#usr-form', m.el);
        var rolSelect = form.querySelector('[name="rol"]');
        var note = M.$('#usr-role-note', m.el);

        function paintNote() {
          var r = M.ROLES[rolSelect.value];
          if (!r) { note.innerHTML = ''; return; }
          note.innerHTML = '<div class="confirm-detail" style="background:var(--surface-2);color:var(--ink-2)">' +
            '<strong>' + M.esc(r.label) + '.</strong> ' + M.esc(r.desc) + '</div>';
        }
        if (!actual) rolSelect.addEventListener('change', paintNote);
        paintNote();

        form.addEventListener('submit', function (e) {
          e.preventDefault();
          var d = M.formData(form);
          if (actual) d.rol = u.rol;
          if (actual) d.activo = true;
          if (!d.nombre) {
            var wrap = form.querySelector('[name="nombre"]').closest('.field');
            wrap.classList.add('invalid');
            form.querySelector('[name="nombre"]').focus();
            return;
          }
          if ((!editando || d.pin) && !/^\d{4}$/.test(String(d.pin || ''))) {
            var pinWrap = form.querySelector('[name="pin"]').closest('.field');
            pinWrap.classList.add('invalid');
            form.querySelector('[name="pin"]').focus();
            return;
          }
          var submitBtn = m.el.querySelector('button[type="submit"]');
          if (submitBtn) submitBtn.disabled = true;
          var action = editando ? M.actualizarUsuario(u.id, d) : M.crearUsuario(d);
          action.then(function (res) {
            if (submitBtn) submitBtn.disabled = false;
            if (res.error) {
              M.toast(res.error, 'error');
              return;
            }
            if (actual) M.currentUser = res.usuario;
            M.toast(editando ? 'Usuario actualizado.' : 'Usuario creado.', 'success');
            m.close();
            if (actual) M.startApp(false);
            else if (onSaved) onSaved();
            else M.renderCurrent();
          });
        });
      }
    });
  };

})(window.M);
