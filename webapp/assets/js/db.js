/* =========================================================
   Roble & Co. — almacenamiento, datos demo y reglas de negocio
   ========================================================= */
(function (M) {
  'use strict';

  var KEY = 'robleco_erp_v1';
  M.SEED_VERSION = 7;
  M.STORAGE_KEY = KEY;
  M.SESSION_KEY = 'robleco_sesion_v1';
  M.stateVersion = 0;
  M._saveChain = Promise.resolve();

  /* ---------- roles y permisos ---------- */
  M.ROLES = {
    admin: {
      label: 'Administrador',
      short: 'AD',
      desc: 'Control total del sistema: ventas, inventario, compras, reportes, ajustes y usuarios.',
      tone: { bg: '#efe1d3', ink: '#6b4326' }
    },
    ventas: {
      label: 'Ventas / Cajero',
      short: 'VT',
      desc: 'Cobra en el punto de venta y da de alta clientes. Consulta inventario sin modificarlo.',
      tone: { bg: '#e4efe8', ink: '#3f7457' }
    },
    almacen: {
      label: 'Almacén',
      short: 'AL',
      desc: 'Controla inventario, movimientos, compras a proveedores y cuentas por pagar.',
      tone: { bg: '#e5edf1', ink: '#3d6275' }
    },
    gerente: {
      label: 'Gerente',
      short: 'GE',
      desc: 'Consulta toda la operación y los reportes sin modificar la información.',
      tone: { bg: '#e5e2ec', ink: '#544a70' }
    }
  };
  M.ROLE_ORDER = ['admin', 'ventas', 'almacen', 'gerente'];

  M.MODULOS = {
    panel: 'Panel',
    ventas: 'Punto de venta',
    inventario: 'Inventario',
    clientes: 'Clientes',
    proveedores: 'Proveedores',
    movimientos: 'Movimientos',
    reportes: 'Reportes',
    usuarios: 'Usuarios y roles',
    ajustes: 'Ajustes'
  };

  /* edit = consultar y modificar · view = solo consultar */
  M.PERMISOS = {
    admin: {
      panel: 'edit', ventas: 'edit', inventario: 'edit', clientes: 'edit',
      proveedores: 'edit', movimientos: 'edit', reportes: 'edit', usuarios: 'edit', ajustes: 'edit'
    },
    ventas: {
      panel: 'view', ventas: 'edit', inventario: 'view', clientes: 'edit'
    },
    almacen: {
      panel: 'view', inventario: 'edit', proveedores: 'edit', movimientos: 'edit'
    },
    gerente: {
      panel: 'view', inventario: 'view', clientes: 'view', proveedores: 'view',
      movimientos: 'view', reportes: 'view'
    }
  };

  var USUARIOS_DEMO = [
    { nombre: 'Lucía Herrera', rol: 'admin', pin: '1234' },
    { nombre: 'Diego Ramírez', rol: 'ventas', pin: '1111' },
    { nombre: 'Mariana Solís', rol: 'almacen', pin: '2222' },
    { nombre: 'Rafael Ortega', rol: 'gerente', pin: '3333' }
  ];

  function buildUsuarios(now) {
    return USUARIOS_DEMO.map(function (u, i) {
      return {
        id: 'usr_' + (i + 1),
        nombre: u.nombre,
        rol: u.rol,
        pin: u.pin,
        activo: true,
        creado: daysFrom(now || new Date(), -180 + i * 12).toISOString()
      };
    });
  }

  M.defaultUsuarios = function () { return buildUsuarios(new Date()); };

  /* ---------- generador pseudoaleatorio determinista ---------- */
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function at(date, h, m) {
    var d = new Date(date.getTime());
    d.setHours(h, m, 0, 0);
    return d;
  }

  function daysFrom(base, n) {
    var d = new Date(base.getTime());
    d.setDate(d.getDate() + n);
    return d;
  }

  /* ---------- catálogo base ---------- */
  var CATALOGO = [
    { sku: 'SOF-101', nombre: 'Sofá Modular Aria', categoria: 'Salas', material: 'Lino gris claro', medidas: '280 × 95 × 80 cm', costo: 8900, precio: 17900, base: 9, minimo: 2, proveedor: 'Muebles del Valle' },
    { sku: 'SOF-102', nombre: 'Sofá Cama Nórdico', categoria: 'Salas', material: 'Tela antimanchas', medidas: '210 × 90 × 85 cm', costo: 9400, precio: 18900, base: 2, minimo: 2, proveedor: 'Nórdica Home' },
    { sku: 'SLL-101', nombre: 'Sillón Oslo con Otomán', categoria: 'Salas', material: 'Bouclé crema', medidas: '92 × 80 × 75 cm', costo: 3600, precio: 7490, base: 6, minimo: 3, proveedor: 'Nórdica Home' },
    { sku: 'MES-101', nombre: 'Mesa de Centro Roble', categoria: 'Mesas', material: 'Roble macizo', medidas: '120 × 60 × 42 cm', costo: 1900, precio: 4290, base: 9, minimo: 4, proveedor: 'Taller Roble' },
    { sku: 'COM-101', nombre: 'Comedor Verona 6 Sillas', categoria: 'Comedores', material: 'Parota y metal', medidas: '200 × 100 × 76 cm', costo: 13900, precio: 27900, base: 3, minimo: 2, proveedor: 'Muebles del Valle' },
    { sku: 'COM-102', nombre: 'Comedor Extensible Luma', categoria: 'Comedores', material: 'Fresno natural', medidas: '160–210 × 90 × 76 cm', costo: 16800, precio: 33500, base: 2, minimo: 2, proveedor: 'Línea Luma' },
    { sku: 'SLL-102', nombre: 'Silla Toscana', categoria: 'Sillas', material: 'Roble y tejido trenzado', medidas: '46 × 52 × 84 cm', costo: 980, precio: 2390, base: 34, minimo: 10, proveedor: 'Taller Roble' },
    { sku: 'SLL-103', nombre: 'Silla Tapizada Nara', categoria: 'Sillas', material: 'Terciopelo verde', medidas: '48 × 54 × 82 cm', costo: 1250, precio: 2990, base: 20, minimo: 8, proveedor: 'Nórdica Home' },
    { sku: 'REC-101', nombre: 'Recámara Kyoto King', categoria: 'Recámaras', material: 'Nogal y lino', medidas: '200 × 180 × 110 cm', costo: 15600, precio: 31900, base: 1, minimo: 2, proveedor: 'Muebles del Valle' },
    { sku: 'REC-102', nombre: 'Cabecera Oslo Queen', categoria: 'Recámaras', material: 'Bouclé gris', medidas: '170 × 110 × 10 cm', costo: 3400, precio: 7290, base: 5, minimo: 3, proveedor: 'Nórdica Home' },
    { sku: 'CLO-101', nombre: 'Ropero 4 Puertas Alba', categoria: 'Almacenaje', material: 'MDF laqueado', medidas: '220 × 60 × 200 cm', costo: 8200, precio: 16900, base: 4, minimo: 2, proveedor: 'Alba Storage' },
    { sku: 'CLO-102', nombre: 'Cómoda 6 Cajones', categoria: 'Almacenaje', material: 'Roble claro', medidas: '120 × 45 × 80 cm', costo: 4300, precio: 8790, base: 6, minimo: 3, proveedor: 'Taller Roble' },
    { sku: 'ESC-101', nombre: 'Escritorio Compacto Nord', categoria: 'Oficina', material: 'Fresno y acero', medidas: '120 × 55 × 75 cm', costo: 2800, precio: 5890, base: 7, minimo: 3, proveedor: 'Nórdica Home' },
    { sku: 'LIB-101', nombre: 'Librero Escalera', categoria: 'Almacenaje', material: 'Pino natural', medidas: '80 × 35 × 180 cm', costo: 2100, precio: 4590, base: 0, minimo: 2, proveedor: 'Alba Storage' },
    { sku: 'MES-102', nombre: 'Mesa de Noche Duo', categoria: 'Recámaras', material: 'Roble', medidas: '45 × 40 × 55 cm', costo: 890, precio: 1990, base: 18, minimo: 6, proveedor: 'Taller Roble' },
    { sku: 'BEN-101', nombre: 'Banca de Entrada', categoria: 'Recibidores', material: 'Madera y ratán', medidas: '110 × 40 × 45 cm', costo: 1500, precio: 3290, base: 1, minimo: 3, proveedor: 'Línea Luma' }
  ];

  var CLIENTES = [
    { nombre: 'Ana Lucía Herrera', telefono: '55 1290 4471', email: 'ana.herrera@mail.com', direccion: 'Av. Coyoacán 1420, Del Valle', notas: 'Prefiere entregas por la tarde.' },
    { nombre: 'Carlos Mendoza', telefono: '55 8834 2210', email: 'cmendoza@mail.com', direccion: 'Cerrada de Álamos 21, Nápoles', notas: '' },
    { nombre: 'Fernanda Ríos', telefono: '55 6104 9932', email: 'fer.rios@mail.com', direccion: 'Av. México 88, Condesa', notas: 'Cliente recurrente · decoradora.' },
    { nombre: 'Grupo Terra · Arq. Diego Solís', telefono: '55 4471 2086', email: 'proyectos@grupoterra.mx', direccion: 'Prol. Vasconcelos 300, Santa Fe', notas: 'Factura a nombre de Grupo Terra SA de CV.' },
    { nombre: 'Mariana Beltrán', telefono: '55 3028 7715', email: 'mariana.b@mail.com', direccion: 'Calle 5 de Mayo 12, Coyoacán', notas: '' },
    { nombre: 'Roberto Aguilar', telefono: '55 7719 6640', email: 'raguilar@mail.com', direccion: 'Av. Universidad 501, Copilco', notas: 'Solicitó muestra de telas.' }
  ];

  var PROVEEDORES = [
    { nombre: 'Muebles del Valle', contacto: 'Jorge Salinas', telefono: '55 1204 8830', email: 'ventas@mueblesdelvalle.mx', direccion: 'Av. Industrial 240, Vallejo', rfc: 'MDV180922K12', diasCredito: 30, notas: 'Entrega a domicilio incluida en compras mayores a 5 piezas.' },
    { nombre: 'Nórdica Home', contacto: 'Paula Ferrer', telefono: '55 3987 1124', email: 'paula@nordicahome.mx', direccion: 'Blvd. Manuel Ávila Camacho 88, Naucalpan', rfc: 'NHO210614Q73', diasCredito: 15, notas: 'Catálogo de telas y bouclé. Pedidos con 2 semanas de anticipación.' },
    { nombre: 'Taller Roble', contacto: 'Miguel Ángel Ortiz', telefono: '55 6721 4408', email: 'taller@roble.mx', direccion: 'Calle Artesanos 14, Coyoacán', rfc: 'TRO150308H45', diasCredito: 30, notas: 'Fabricación a medida. Excelente calidad en maderas macizas.' },
    { nombre: 'Línea Luma', contacto: 'Sofía Cárdenas', telefono: '55 2044 7761', email: 'sofia@linealuma.mx', direccion: 'Av. López Mateos 1200, Guadalajara', rfc: 'LLU190127P28', diasCredito: 15, notas: 'Muebles extensibles y recibidores. Factura por correo.' },
    { nombre: 'Alba Storage', contacto: 'Ricardo Peña', telefono: '55 8812 3390', email: 'ricardo@albastorage.mx', direccion: 'Parque Industrial Norte 56, Tultitlán', rfc: 'AST170905R61', diasCredito: 30, notas: 'Almacenaje y clósets. Entrega en 5 días hábiles.' }
  ];

  /* compras demo: sku, piezas, antigüedad, factura, condición y abono inicial */
  var COMPRAS_DEMO = [
    { sku: 'SLL-102', qty: 12, days: 20, ref: 'FAC-8841', condicion: 'credito', diasCredito: 30, abono: 4000 },
    { sku: 'SLL-103', qty: 8, days: 12, ref: 'FAC-9012', condicion: 'credito', diasCredito: 15, abono: 3000 },
    { sku: 'CLO-102', qty: 5, days: 6, ref: 'FAC-9188', condicion: 'contado' },
    { sku: 'SOF-101', qty: 2, days: 38, ref: 'FAC-8620', condicion: 'credito', diasCredito: 30, abono: 10000 },
    { sku: 'COM-102', qty: 1, days: 10, ref: 'FAC-9104', condicion: 'credito', diasCredito: 15, abono: 0 },
    { sku: 'LIB-101', qty: 4, days: 26, ref: 'FAC-8975', condicion: 'credito', diasCredito: 30, abono: 0 },
    { sku: 'REC-102', qty: 3, days: 48, ref: 'FAC-8511', condicion: 'contado' },
    { sku: 'MES-101', qty: 6, days: 33, ref: 'FAC-8744', condicion: 'credito', diasCredito: 15, abono: 0 }
  ];

  function defaultConfig() {
    return {
      tienda: 'Roble & Co.',
      slogan: 'Muebles que cuentan historias',
      direccion: 'Av. Reforma 128, Col. Centro',
      ciudad: 'Ciudad de México',
      telefono: '55 4821 9070',
      email: 'hola@robleco.mx',
      rfc: 'ROB240115H21',
      moneda: 'MXN',
      iva: 16,
      ivaIncluido: true,
      minimoDefault: 3,
      ticketMensaje: '¡Gracias por amueblar tu hogar con nosotros!',
      folio: 1040,
      compraFolio: 1001
    };
  }

  function proveedorPorNombre(proveedores, nombre) {
    return (proveedores || []).find(function (p) { return p.nombre === nombre; }) || null;
  }

  /* ---------- sesión / permisos ---------- */
  M.usuario = function (id) {
    return (M.db && M.db.usuarios || []).find(function (u) { return u.id === id; }) || null;
  };

  M.rolActual = function () {
    return (M.currentUser && M.currentUser.rol) || '';
  };

  M.nivel = function (modulo) {
    var map = M.PERMISOS[M.rolActual()];
    return (map && map[modulo]) || 'none';
  };

  M.puede = function (modulo, accion) {
    var nivel = M.nivel(modulo);
    if (nivel === 'none') return false;
    if (accion === 'edit' || accion === 'crear' || accion === 'eliminar') return nivel === 'edit';
    return true;
  };

  M.rolLabel = function (rol) {
    return (M.ROLES[rol] && M.ROLES[rol].label) || 'Sin rol';
  };

  M.esAdmin = function () {
    return M.rolActual() === 'admin';
  };

  M.verCostos = function () {
    return M.rolActual() === 'admin' || M.rolActual() === 'almacen' || M.rolActual() === 'gerente';
  };

  M.primerModulo = function () {
    var orden = ['panel', 'ventas', 'inventario', 'clientes', 'proveedores', 'movimientos', 'reportes', 'usuarios', 'ajustes'];
    for (var i = 0; i < orden.length; i++) {
      if (M.puede(orden[i])) return orden[i];
    }
    return 'panel';
  };

  M.validarPin = function (usuarioId, pin) {
    var u = M.usuario(usuarioId);
    return !!u && u.activo !== false && String(u.pin) === String(pin);
  };

  M.validarUsuario = function (data, id) {
    var nombre = String(data.nombre || '').trim();
    var rol = data.rol;
    var pin = String(data.pin || '').trim();
    if (!nombre) return { error: 'Escribe el nombre del usuario.' };
    if (!M.ROLES[rol]) return { error: 'Selecciona un rol válido.' };
    if (!/^\d{4}$/.test(pin)) return { error: 'El PIN debe tener exactamente 4 dígitos.' };
    var repetido = (M.db.usuarios || []).some(function (u) {
      return u.id !== id && String(u.pin) === pin;
    });
    if (repetido) return { error: 'Ese PIN ya está en uso por otro usuario.' };

    var activo = data.activo !== false;
    var esUltimoAdmin = (M.db.usuarios || []).filter(function (u) {
      return u.rol === 'admin' && u.activo !== false && u.id !== id;
    }).length === 0;
    if (esUltimoAdmin && (rol !== 'admin' || !activo)) {
      return { error: 'Debe existir al menos un administrador activo.' };
    }
    return { ok: true, nombre: nombre, rol: rol, pin: pin, activo: activo };
  };

  M.crearUsuario = function (data) {
    return M.api.createUser(data).then(function (res) {
      M.db.usuarios.push(res.usuario);
      return { usuario: res.usuario };
    }).catch(function (err) {
      return { error: err.message };
    });
  };

  M.actualizarUsuario = function (id, data) {
    var user = M.usuario(id);
    if (!user) return Promise.resolve({ error: 'No se encontró el usuario.' });
    if (M.currentUser && M.currentUser.id === id && (data.rol !== user.rol || data.activo === false)) {
      return Promise.resolve({ error: 'No puedes cambiar tu propio rol ni desactivar tu sesión.' });
    }
    return M.api.updateUser(id, data).then(function (res) {
      for (var i = 0; i < M.db.usuarios.length; i++) {
        if (M.db.usuarios[i].id === id) M.db.usuarios[i] = res.usuario;
      }
      return { usuario: res.usuario };
    }).catch(function (err) {
      return { error: err.message };
    });
  };

  M.eliminarUsuario = function (id) {
    if (M.currentUser && M.currentUser.id === id) {
      return Promise.resolve({ error: 'No puedes eliminar la sesión activa.' });
    }
    var user = M.usuario(id);
    if (!user) return Promise.resolve({ error: 'No se encontró el usuario.' });
    return M.api.deleteUser(id).then(function () {
      M.db.usuarios = M.db.usuarios.filter(function (u) { return u.id !== id; });
      return { ok: true };
    }).catch(function (err) {
      return { error: err.message };
    });
  };

  function fechaLocal(value) {
    if (!value) return new Date();
    if (value instanceof Date) return new Date(value.getTime());
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value));
    if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0, 0);
    var d = new Date(value);
    return isNaN(d.getTime()) ? new Date() : d;
  }

  function buildProveedoresFromProducts(productos) {
    var nombres = [];
    (productos || []).forEach(function (p) {
      if (p.proveedor && nombres.indexOf(p.proveedor) === -1) nombres.push(p.proveedor);
    });
    var base = {};
    PROVEEDORES.forEach(function (p) { base[p.nombre] = p; });
    return nombres.map(function (nombre, i) {
      var meta = base[nombre] || {};
      return {
        id: 'prov_' + (i + 1),
        nombre: nombre,
        contacto: meta.contacto || '',
        telefono: meta.telefono || '',
        email: meta.email || '',
        direccion: meta.direccion || '',
        rfc: meta.rfc || '',
        diasCredito: meta.diasCredito || 30,
        notas: meta.notas || '',
        activo: true,
        creado: daysFrom(new Date(), -300 + i * 20).toISOString()
      };
    });
  }

  function buildComprasDemo(now, productos, proveedores) {
    var compras = [];
    var pagos = [];
    var folio = 1001;

    COMPRAS_DEMO.forEach(function (r, idx) {
      var prod = (productos || []).find(function (p) { return p.sku === r.sku; });
      if (!prod) return;
      var prov = proveedorPorNombre(proveedores, prod.proveedor) || proveedores[0];
      if (!prov) return;

      var fecha = at(daysFrom(now, -r.days), 10 + (idx % 5), 15 + ((idx * 7) % 40));
      var cantidad = r.qty;
      var costo = Number(prod.costo) || 0;
      var subtotal = round2(costo * cantidad);
      var iva = round2(subtotal * 0.16);
      var total = round2(subtotal + iva);
      var pagado = r.condicion === 'contado' ? total : Math.min(total, Number(r.abono) || 0);
      var compra = {
        id: 'cmp_' + (idx + 1),
        folio: 'CMP-' + folio,
        ref: r.ref,
        fecha: fecha.toISOString(),
        proveedorId: prov.id,
        proveedorNombre: prov.nombre,
        items: [{ productoId: prod.id, sku: prod.sku, nombre: prod.nombre, cantidad: cantidad, costo: costo }],
        subtotal: subtotal,
        iva: iva,
        total: total,
        estado: pagado >= total - 0.01 ? 'pagada' : 'pendiente',
        vencimiento: daysFrom(fecha, r.condicion === 'contado' ? 0 : (r.diasCredito || 0)).toISOString(),
        notas: r.condicion === 'contado' ? 'Compra de contado.' : 'Compra a crédito.',
        creado: fecha.toISOString()
      };
      if (pagado > 0) {
        pagos.push({
          id: 'pago_' + (idx + 1),
          compraId: compra.id,
          proveedorId: prov.id,
          fecha: at(daysFrom(fecha, Math.min(4, Math.max(0, r.days - 2))), 12, 30).toISOString(),
          monto: round2(pagado),
          metodo: 'Transferencia',
          referencia: r.condicion === 'contado' ? 'Pago de contado' : 'Abono inicial',
          notas: ''
        });
      }
      compras.push(compra);
      folio++;
    });

    return { compras: compras, pagos: pagos, folio: folio };
  }

  function ensureSupplierData(db) {
    var changed = false;
    if (!Array.isArray(db.proveedores)) {
      db.proveedores = buildProveedoresFromProducts(db.productos);
      changed = true;
    }
    if (!Array.isArray(db.pagos)) {
      db.pagos = [];
      changed = true;
    }
    if (!Array.isArray(db.compras)) {
      db.compras = [];
      if (db.meta && db.meta.demo !== false) {
        var demo = buildComprasDemo(new Date(), db.productos, db.proveedores);
        db.compras = demo.compras;
        db.pagos = demo.pagos;
        db.config.compraFolio = demo.folio;
      }
      changed = true;
    }
    if (!db.config.compraFolio) {
      db.config.compraFolio = 1001 + (db.compras || []).length;
      changed = true;
    }
    return changed;
  }

  function ensureUsers(db) {
    var changed = false;
    if (!Array.isArray(db.usuarios) || !db.usuarios.length) {
      db.usuarios = buildUsuarios(new Date());
      changed = true;
    }
    db.usuarios.forEach(function (u) {
      if (!M.ROLES[u.rol]) { u.rol = 'ventas'; changed = true; }
      if (u.activo === undefined) { u.activo = true; changed = true; }
      if (!/^\d{4}$/.test(String(u.pin || ''))) { u.pin = '1111'; changed = true; }
    });
    return changed;
  }

  function buildSeed() {
    var now = new Date();
    var rand = mulberry32(3182026);

    var productos = CATALOGO.map(function (p, i) {
      return {
        id: 'prod_' + (i + 1),
        sku: p.sku,
        nombre: p.nombre,
        categoria: p.categoria,
        material: p.material,
        medidas: p.medidas,
        costo: p.costo,
        precio: p.precio,
        stock: p.base,
        minimo: p.minimo,
        proveedor: p.proveedor,
        imagen: '',
        activo: true,
        creado: daysFrom(now, -320 + i * 4).toISOString(),
        notas: ''
      };
    });

    var clientes = CLIENTES.map(function (c, i) {
      return {
        id: 'cli_' + (i + 1),
        nombre: c.nombre,
        telefono: c.telefono,
        email: c.email,
        direccion: c.direccion,
        notas: c.notas,
        creado: daysFrom(now, -260 + i * 18).toISOString()
      };
    });

    var proveedores = PROVEEDORES.map(function (p, i) {
      return {
        id: 'prov_' + (i + 1),
        nombre: p.nombre,
        contacto: p.contacto,
        telefono: p.telefono,
        email: p.email,
        direccion: p.direccion,
        rfc: p.rfc,
        diasCredito: p.diasCredito,
        notas: p.notas,
        activo: true,
        creado: daysFrom(now, -310 + i * 22).toISOString()
      };
    });

    var comprasDemo = buildComprasDemo(now, productos, proveedores);

    var movimientos = [];

    /* ---- ventas de los últimos 75 días ---- */
    var ventas = [];
    var folio = 1040;
    var offsets = [0, 0, 1, 1, 2, 3, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20,
      21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 33, 34, 35, 36, 38, 39, 40, 42, 43, 44, 45,
      47, 48, 49, 50, 52, 53, 54, 55, 57, 58, 59, 60, 62, 63, 64, 66, 68, 70, 72, 74];
    var metodos = ['Efectivo', 'Efectivo', 'Efectivo', 'Efectivo', 'Tarjeta', 'Tarjeta', 'Tarjeta', 'Tarjeta', 'Transferencia', 'MSI 3 meses'];

    offsets.sort(function (a, b) { return b - a; });

    var hoySeq = 0;
    offsetLoop:
    offsets.forEach(function (offset) {
      var fecha = at(daysFrom(now, -offset), 10 + Math.floor(rand() * 10), Math.floor(rand() * 60));
      if (offset === 0) {
        fecha = new Date(now.getTime() - (35 + hoySeq * 65) * 60000);
        if (M.isoDate(fecha) !== M.isoDate(now)) fecha = new Date(now.getTime() - (2 + hoySeq) * 60000);
        hoySeq++;
      }
      var count = 1 + (rand() < 0.35 ? 1 : 0) + (rand() < 0.12 ? 1 : 0);
      var usados = {};
      var items = [];
      for (var k = 0; k < count; k++) {
        var disponibles = productos.filter(function (p) { return !usados[p.id]; });
        if (!disponibles.length) break;
        var prod = disponibles[Math.floor(rand() * disponibles.length)];
        usados[prod.id] = true;
        var qty = 1;
        if (prod.categoria === 'Sillas') qty = 2 + Math.floor(rand() * 3);
        else if (prod.categoria === 'Mesas' || prod.categoria === 'Recibidores') qty = 1 + (rand() < 0.3 ? 1 : 0);
        else qty = 1 + (rand() < 0.22 ? 1 : 0);
        items.push({
          productoId: prod.id,
          sku: prod.sku,
          nombre: prod.nombre,
          precio: prod.precio,
          costo: prod.costo,
          cantidad: qty
        });
        movimientos.push({
          id: M.uid('mov'),
          fecha: fecha.toISOString(),
          tipo: 'venta',
          productoId: prod.id,
          cantidad: -qty,
          motivo: 'Venta en mostrador',
          ref: 'VTA-' + folio
        });
      }
      if (!items.length) return;
      var bruto = M.sum(items, function (it) { return it.precio * it.cantidad; });
      var descPct = rand() < 0.22 ? (rand() < 0.5 ? 5 : 10) : 0;
      var descuento = Math.round(bruto * descPct) / 100;
      var total = bruto - descuento;
      var ivaRate = 0.16;
      var iva = total - total / (1 + ivaRate);
      var cliente = rand() < 0.68 ? clientes[Math.floor(rand() * clientes.length)] : null;
      var metodo = metodos[Math.floor(rand() * metodos.length)];
      var recibido = 0, cambio = 0;
      if (metodo === 'Efectivo') {
        recibido = Math.ceil(total / 100) * 100;
        if (rand() < 0.3) recibido = Math.ceil(total / 500) * 500;
        cambio = recibido - total;
      }
      ventas.push({
        id: M.uid('sale'),
        folio: 'VTA-' + folio,
        fecha: fecha.toISOString(),
        clienteId: cliente ? cliente.id : null,
        clienteNombre: cliente ? cliente.nombre : 'Público general',
        items: items,
        bruto: Math.round(bruto * 100) / 100,
        descuento: Math.round(descuento * 100) / 100,
        subtotal: Math.round((total - iva) * 100) / 100,
        iva: Math.round(iva * 100) / 100,
        total: Math.round(total * 100) / 100,
        costo: Math.round(M.sum(items, function (it) { return it.costo * it.cantidad; }) * 100) / 100,
        metodo: metodo,
        efectivoRecibido: recibido ? Math.round(recibido * 100) / 100 : 0,
        cambio: cambio ? Math.round(cambio * 100) / 100 : 0,
        estado: 'pagada',
        notas: ''
      });
      folio++;
    });

    /* ---- reposiciones recientes (compras a proveedor) ---- */
    var reponido = {};
    COMPRAS_DEMO.forEach(function (r) {
      var prod = productos.find(function (p) { return p.sku === r.sku; });
      if (!prod) return;
      reponido[prod.id] = (reponido[prod.id] || 0) + r.qty;
      movimientos.push({
        id: M.uid('mov'),
        fecha: at(daysFrom(now, -r.days), 11, 25).toISOString(),
        tipo: 'entrada',
        productoId: prod.id,
        cantidad: r.qty,
        motivo: 'Compra a proveedor',
        ref: r.ref
      });
    });

    /* ---- inventario inicial: stock actual + todo lo vendido − reposiciones ---- */
    var vendidas = {};
    ventas.forEach(function (v) {
      v.items.forEach(function (it) {
        vendidas[it.productoId] = (vendidas[it.productoId] || 0) + it.cantidad;
      });
    });
    productos.forEach(function (p) {
      movimientos.push({
        id: M.uid('mov'),
        fecha: daysFrom(now, -95).toISOString(),
        tipo: 'entrada',
        productoId: p.id,
        cantidad: Math.max(0, Number(p.stock) + (vendidas[p.id] || 0) - (reponido[p.id] || 0)),
        motivo: 'Inventario inicial',
        ref: 'INV-0001'
      });
    });

    ventas.sort(function (a, b) { return new Date(a.fecha) - new Date(b.fecha); });
    movimientos.sort(function (a, b) { return new Date(a.fecha) - new Date(b.fecha); });

    return {
      meta: { version: M.SEED_VERSION, creado: new Date().toISOString(), demo: true },
      config: Object.assign(defaultConfig(), { folio: folio, compraFolio: comprasDemo.folio }),
      usuarios: buildUsuarios(now),
      productos: productos,
      clientes: clientes,
      proveedores: proveedores,
      compras: comprasDemo.compras,
      pagos: comprasDemo.pagos,
      ventas: ventas,
      movimientos: movimientos
    };
  }

  M.buildSeed = buildSeed;

  /* ---------- carga / guardado contra PostgreSQL ---------- */
  M.loadBootstrap = function () {
    return M.api.bootstrap().then(function (data) {
      M.db = {
        meta: { version: M.SEED_VERSION, creado: new Date().toISOString(), demo: true },
        config: data.config || {},
        usuarios: data.usuarios || [],
        productos: [],
        clientes: [],
        proveedores: [],
        compras: [],
        pagos: [],
        ventas: [],
        movimientos: []
      };
      return M.db;
    });
  };

  M.loadDB = function () {
    return M.api.getState().then(function (data) {
      var db = data.state;
      if (!db || !db.config) throw new Error('El servidor no devolvió un estado válido.');
      M.db = db;
      if (!Array.isArray(M.db.movimientos)) M.db.movimientos = [];
      if (!Array.isArray(M.db.clientes)) M.db.clientes = [];
      if (!Array.isArray(M.db.proveedores)) M.db.proveedores = buildProveedoresFromProducts(M.db.productos);
      if (!Array.isArray(M.db.compras)) M.db.compras = [];
      if (!Array.isArray(M.db.pagos)) M.db.pagos = [];
      if (!Array.isArray(M.db.usuarios)) M.db.usuarios = [];
      M.stateVersion = Number(data.version) || 1;
      return M.db;
    });
  };

  M.persist = function () {
    if (!M.db) return Promise.resolve(false);
    var snapshot = JSON.parse(JSON.stringify(M.db));
    delete snapshot.usuarios;

    M._saveChain = M._saveChain.then(function () {
      return M.api.saveState(snapshot, M.stateVersion).then(function (res) {
        M.stateVersion = Number(res.version) || M.stateVersion;
        return true;
      }).catch(function (err) {
        if (err.status === 409) {
          M.toast('Otra persona guardó cambios. Recargando la versión más reciente…', 'warning');
          setTimeout(function () { location.reload(); }, 1400);
        } else if (err.status === 401) {
          M.toast('La sesión expiró. Vuelve a entrar.', 'error');
          setTimeout(function () { location.reload(); }, 1400);
        } else {
          M.toast('No se pudo guardar en PostgreSQL: ' + err.message, 'error');
        }
        return false;
      });
    });
    return M._saveChain;
  };

  M.resetDemo = function () {
    return M.api.reset().then(function (res) {
      M.db = res.state;
      M.stateVersion = Number(res.version) || M.stateVersion;
      return M.db;
    });
  };

  M.clearAll = function () {
    return M.api.clear().then(function (res) {
      M.db = res.state;
      M.stateVersion = Number(res.version) || M.stateVersion;
      return M.db;
    });
  };

  /* ---------- búsquedas ---------- */
  M.producto = function (id) {
    return (M.db.productos || []).find(function (p) { return p.id === id; }) || null;
  };
  M.cliente = function (id) {
    return (M.db.clientes || []).find(function (c) { return c.id === id; }) || null;
  };
  M.venta = function (id) {
    return (M.db.ventas || []).find(function (v) { return v.id === id; }) || null;
  };
  M.proveedor = function (id) {
    return (M.db.proveedores || []).find(function (p) { return p.id === id; }) || null;
  };
  M.compra = function (id) {
    return (M.db.compras || []).find(function (c) { return c.id === id; }) || null;
  };
  M.nextFolio = function () {
    return 'VTA-' + M.db.config.folio;
  };
  M.nextCompraFolio = function () {
    return 'CMP-' + (Number(M.db.config.compraFolio) || 1001);
  };

  M.categorias = function () {
    var set = {};
    M.db.productos.forEach(function (p) { set[p.categoria] = true; });
    return Object.keys(set).sort(function (a, b) { return a.localeCompare(b, 'es'); });
  };

  M.ventasPagadas = function () {
    return M.db.ventas.filter(function (v) { return v.estado === 'pagada'; });
  };

  /* ---------- stock / movimientos ---------- */
  M.registrarMovimiento = function (data) {
    var prod = M.producto(data.productoId);
    if (!prod) return null;
    var cantidad = Math.round(Number(data.cantidad) || 0);
    if (!cantidad) return null;
    prod.stock = Math.max(0, (Number(prod.stock) || 0) + cantidad);
    var mov = {
      id: M.uid('mov'),
      fecha: data.fecha || new Date().toISOString(),
      tipo: data.tipo || (cantidad > 0 ? 'entrada' : 'salida'),
      productoId: prod.id,
      cantidad: cantidad,
      motivo: data.motivo || '',
      ref: data.ref || ''
    };
    M.db.movimientos.push(mov);
    return mov;
  };

  M.ajustarStock = function (productoId, delta, motivo, ref) {
    if (M.currentUser && !M.puede('inventario', 'edit')) return null;
    var mov = M.registrarMovimiento({
      productoId: productoId,
      cantidad: delta,
      tipo: 'ajuste',
      motivo: motivo || 'Ajuste manual',
      ref: ref || ''
    });
    M.persist();
    return mov;
  };

  M.entradaInventario = function (productoId, cantidad, motivo, costoUnitario, ref) {
    if (M.currentUser && !M.puede('inventario', 'edit')) return null;
    var prod = M.producto(productoId);
    if (!prod) return null;
    var qty = Math.round(Number(cantidad) || 0);
    if (qty <= 0) return null;
    if (costoUnitario && Number(costoUnitario) > 0) prod.costo = Number(costoUnitario);
    var mov = M.registrarMovimiento({
      productoId: productoId,
      cantidad: qty,
      tipo: 'entrada',
      motivo: motivo || 'Compra a proveedor',
      ref: ref || ''
    });
    M.persist();
    return mov;
  };

  /* ---------- ventas ---------- */
  M.crearVenta = function (payload) {
    if (M.currentUser && !M.puede('ventas', 'edit')) {
      return { error: 'Tu rol no permite registrar ventas.' };
    }
    var items = (payload.items || []).filter(function (it) { return it.cantidad > 0; });
    if (!items.length) return { error: 'El carrito está vacío.' };

    for (var i = 0; i < items.length; i++) {
      var prod = M.producto(items[i].productoId);
      if (!prod) return { error: 'Uno de los productos ya no existe.' };
      if (prod.stock < items[i].cantidad) {
        return { error: 'No hay stock suficiente de “' + prod.nombre + '” (disponible: ' + prod.stock + ').' };
      }
    }

    var bruto = M.sum(items, function (it) { return it.precio * it.cantidad; });
    var descPct = M.clamp(Number(payload.descuentoPct) || 0, 0, 100);
    var descuento = bruto * (descPct / 100);
    var total = Math.max(0, bruto - descuento);
    var ivaRate = (Number(M.db.config.iva) || 0) / 100;
    var subtotal = M.db.config.ivaIncluido === false ? total : total / (1 + ivaRate);
    var iva = total - subtotal;
    var recibido = Number(payload.efectivoRecibido) || 0;
    var cambio = payload.metodo === 'Efectivo' && recibido > total ? recibido - total : 0;
    var folio = M.nextFolio();
    var cliente = M.cliente(payload.clienteId);

    var venta = {
      id: M.uid('sale'),
      folio: folio,
      fecha: new Date().toISOString(),
      clienteId: cliente ? cliente.id : null,
      clienteNombre: cliente ? cliente.nombre : 'Público general',
      items: items.map(function (it) {
        return {
          productoId: it.productoId,
          sku: it.sku,
          nombre: it.nombre,
          precio: Number(it.precio),
          costo: Number(it.costo),
          cantidad: Number(it.cantidad)
        };
      }),
      bruto: round2(bruto),
      descuento: round2(descuento),
      subtotal: round2(subtotal),
      iva: round2(iva),
      total: round2(total),
      costo: round2(M.sum(items, function (it) { return Number(it.costo) * Number(it.cantidad); })),
      metodo: payload.metodo || 'Efectivo',
      efectivoRecibido: payload.metodo === 'Efectivo' ? round2(recibido) : 0,
      cambio: round2(cambio),
      estado: 'pagada',
      notas: payload.notas || ''
    };

    items.forEach(function (it) {
      var prod = M.producto(it.productoId);
      prod.stock = Math.max(0, prod.stock - Number(it.cantidad));
      M.db.movimientos.push({
        id: M.uid('mov'),
        fecha: venta.fecha,
        tipo: 'venta',
        productoId: prod.id,
        cantidad: -Number(it.cantidad),
        motivo: 'Venta ' + folio,
        ref: folio
      });
    });

    M.db.ventas.push(venta);
    M.db.config.folio = (Number(M.db.config.folio) || 1040) + 1;
    M.persist();
    return { venta: venta };
  };

  M.cancelarVenta = function (id, motivo) {
    if (M.currentUser && !M.esAdmin()) return false;
    var venta = M.venta(id);
    if (!venta || venta.estado === 'cancelada') return false;
    venta.estado = 'cancelada';
    venta.cancelada = new Date().toISOString();
    venta.motivoCancelacion = motivo || 'Cancelación de venta';
    venta.items.forEach(function (it) {
      var prod = M.producto(it.productoId);
      if (!prod) return;
      prod.stock += Number(it.cantidad);
      M.db.movimientos.push({
        id: M.uid('mov'),
        fecha: venta.cancelada,
        tipo: 'cancelacion',
        productoId: prod.id,
        cantidad: Number(it.cantidad),
        motivo: 'Cancelación de ' + venta.folio,
        ref: venta.folio
      });
    });
    M.persist();
    return true;
  };

  function round2(n) {
    return Math.round((Number(n) || 0) * 100) / 100;
  }

  /* ---------- clientes ---------- */
  M.clientesStats = function () {
    var pagadas = M.ventasPagadas();
    var map = {};
    M.db.clientes.forEach(function (c) {
      map[c.id] = { cliente: c, compras: 0, total: 0, ultima: null, unidades: 0 };
    });
    pagadas.forEach(function (v) {
      if (!v.clienteId) return;
      if (!map[v.clienteId]) return;
      map[v.clienteId].compras += 1;
      map[v.clienteId].total += v.total;
      map[v.clienteId].unidades += M.sum(v.items, function (it) { return it.cantidad; });
      if (!map[v.clienteId].ultima || new Date(v.fecha) > new Date(map[v.clienteId].ultima)) {
        map[v.clienteId].ultima = v.fecha;
      }
    });
    return Object.keys(map).map(function (k) { return map[k]; });
  };

  /* ---------- proveedores / compras / abonos ---------- */
  M.comprasDeProveedor = function (proveedorId) {
    return (M.db.compras || [])
      .filter(function (c) { return c.proveedorId === proveedorId; })
      .sort(function (a, b) { return new Date(b.fecha) - new Date(a.fecha); });
  };

  M.pagosDeCompra = function (compraId) {
    return (M.db.pagos || [])
      .filter(function (p) { return p.compraId === compraId; })
      .sort(function (a, b) { return new Date(b.fecha) - new Date(a.fecha); });
  };

  M.pagosDeProveedor = function (proveedorId) {
    return (M.db.pagos || [])
      .filter(function (p) { return p.proveedorId === proveedorId; })
      .sort(function (a, b) { return new Date(b.fecha) - new Date(a.fecha); });
  };

  M.pagadoCompra = function (compra) {
    if (!compra) return 0;
    return round2(M.sum(M.pagosDeCompra(compra.id), function (p) { return p.monto; }));
  };

  M.saldoCompra = function (compra) {
    if (!compra || compra.estado === 'cancelada') return 0;
    return Math.max(0, round2((Number(compra.total) || 0) - M.pagadoCompra(compra)));
  };

  M.saldoProveedor = function (proveedorId) {
    return round2(M.sum(M.comprasDeProveedor(proveedorId), function (c) {
      return M.saldoCompra(c);
    }));
  };

  M.proveedoresStats = function () {
    var hoy = M.startOfDay(new Date());
    return (M.db.proveedores || []).map(function (prov) {
      var compras = M.comprasDeProveedor(prov.id).filter(function (c) { return c.estado !== 'cancelada'; });
      var pagado = round2(M.sum(compras, function (c) { return M.pagadoCompra(c); }));
      var total = round2(M.sum(compras, function (c) { return Number(c.total) || 0; }));
      var saldo = round2(M.sum(compras, function (c) { return M.saldoCompra(c); }));
      var vencido = round2(M.sum(compras, function (c) {
        var s = M.saldoCompra(c);
        return s > 0.009 && c.vencimiento && new Date(c.vencimiento) < hoy ? s : 0;
      }));
      var pendientes = compras.filter(function (c) { return M.saldoCompra(c) > 0.009; });
      var proximo = null;
      pendientes.forEach(function (c) {
        if (c.vencimiento && (!proximo || new Date(c.vencimiento) < new Date(proximo))) proximo = c.vencimiento;
      });
      var ultima = null;
      compras.forEach(function (c) {
        if (!ultima || new Date(c.fecha) > new Date(ultima)) ultima = c.fecha;
      });
      return {
        proveedor: prov,
        compras: compras.length,
        pendientes: pendientes.length,
        total: total,
        pagado: pagado,
        saldo: saldo,
        vencido: vencido,
        proximoVencimiento: proximo,
        ultimaCompra: ultima
      };
    });
  };

  M.comprasVencidas = function () {
    var hoy = M.startOfDay(new Date());
    return (M.db.compras || []).filter(function (c) {
      return c.estado !== 'cancelada' && M.saldoCompra(c) > 0.009 && c.vencimiento && new Date(c.vencimiento) < hoy;
    });
  };

  M.totalPorPagar = function () {
    return round2(M.sum(M.db.compras || [], function (c) { return M.saldoCompra(c); }));
  };

  M.totalVencido = function () {
    return round2(M.sum(M.comprasVencidas(), function (c) { return M.saldoCompra(c); }));
  };

  M.crearCompra = function (payload) {
    if (M.currentUser && !M.puede('proveedores', 'edit')) {
      return { error: 'Tu rol no permite registrar compras.' };
    }
    var prov = M.proveedor(payload.proveedorId);
    if (!prov) return { error: 'Selecciona un proveedor.' };

    var items = (payload.items || []).filter(function (it) {
      return it && it.productoId && Number(it.cantidad) > 0;
    });
    if (!items.length) return { error: 'Agrega al menos un producto a la compra.' };

    var normalizados = [];
    for (var i = 0; i < items.length; i++) {
      var prod = M.producto(items[i].productoId);
      if (!prod) return { error: 'Uno de los productos ya no existe en el catálogo.' };
      var cantidad = Math.round(Number(items[i].cantidad) || 0);
      var costo = Number(items[i].costo);
      if (cantidad <= 0) return { error: 'La cantidad de “' + prod.nombre + '” debe ser mayor a cero.' };
      if (!(costo >= 0)) return { error: 'El costo de “' + prod.nombre + '” no es válido.' };
      normalizados.push({
        productoId: prod.id,
        sku: prod.sku,
        nombre: prod.nombre,
        cantidad: cantidad,
        costo: round2(costo)
      });
    }

    var fecha = fechaLocal(payload.fecha);
    var condicion = payload.condicion === 'contado' ? 'contado' : 'credito';
    var dias = Math.max(0, Math.round(Number(payload.diasCredito)));
    if (isNaN(dias)) dias = Number(prov.diasCredito) || 0;
    var subtotal = round2(M.sum(normalizados, function (it) { return it.costo * it.cantidad; }));
    var ivaRate = (Number(M.db.config.iva) || 0) / 100;
    var iva = round2(subtotal * ivaRate);
    var total = round2(subtotal + iva);
    var folio = M.nextCompraFolio();
    var vencimiento = condicion === 'contado' ? fecha : M.addDays(fecha, dias);

    var compra = {
      id: M.uid('cmp'),
      folio: folio,
      ref: payload.ref || '',
      fecha: fecha.toISOString(),
      proveedorId: prov.id,
      proveedorNombre: prov.nombre,
      items: normalizados,
      subtotal: subtotal,
      iva: iva,
      total: total,
      estado: condicion === 'contado' ? 'pagada' : 'pendiente',
      vencimiento: vencimiento.toISOString(),
      notas: payload.notas || '',
      creado: new Date().toISOString()
    };

    normalizados.forEach(function (it) {
      var prod = M.producto(it.productoId);
      if (!prod) return;
      prod.stock = Math.max(0, (Number(prod.stock) || 0) + it.cantidad);
      if (it.costo > 0) prod.costo = it.costo;
      if (!prod.proveedor) prod.proveedor = prov.nombre;
      M.db.movimientos.push({
        id: M.uid('mov'),
        fecha: compra.fecha,
        tipo: 'entrada',
        productoId: prod.id,
        cantidad: it.cantidad,
        motivo: 'Compra a proveedor',
        ref: compra.folio
      });
    });

    if (condicion === 'contado') {
      M.db.pagos.push({
        id: M.uid('pago'),
        compraId: compra.id,
        proveedorId: prov.id,
        fecha: compra.fecha,
        monto: total,
        metodo: payload.metodo || 'Transferencia',
        referencia: 'Pago de contado',
        notas: ''
      });
    }

    M.db.compras.push(compra);
    M.db.config.compraFolio = (Number(M.db.config.compraFolio) || 1001) + 1;
    M.persist();
    return { compra: compra };
  };

  M.registrarPago = function (payload) {
    if (M.currentUser && !M.puede('proveedores', 'edit')) {
      return { error: 'Tu rol no permite registrar abonos.' };
    }
    var compra = M.compra(payload.compraId);
    if (!compra) return { error: 'No se encontró la compra.' };
    if (compra.estado === 'cancelada') return { error: 'Esta compra está cancelada.' };

    var saldo = M.saldoCompra(compra);
    var monto = round2(payload.monto);
    if (!(monto > 0)) return { error: 'Ingresa un monto mayor a cero.' };
    if (monto > saldo + 0.009) {
      return { error: 'El abono supera el saldo pendiente (' + M.money(saldo) + ').' };
    }

    var pago = {
      id: M.uid('pago'),
      compraId: compra.id,
      proveedorId: compra.proveedorId,
      fecha: fechaLocal(payload.fecha).toISOString(),
      monto: monto,
      metodo: payload.metodo || 'Transferencia',
      referencia: payload.referencia || '',
      notas: payload.notas || ''
    };
    M.db.pagos.push(pago);

    if (round2(saldo - monto) <= 0.009) {
      compra.estado = 'pagada';
      compra.pagadaEn = pago.fecha;
    } else {
      compra.estado = 'pendiente';
    }

    M.persist();
    return { pago: pago };
  };

  M.eliminarPago = function (id) {
    if (M.currentUser && !M.puede('proveedores', 'edit')) return false;
    var pagos = M.db.pagos || [];
    var idx = pagos.findIndex(function (p) { return p.id === id; });
    if (idx === -1) return false;
    var pago = pagos[idx];
    pagos.splice(idx, 1);
    var compra = M.compra(pago.compraId);
    if (compra && compra.estado === 'pagada' && M.saldoCompra(compra) > 0.009) {
      compra.estado = 'pendiente';
      delete compra.pagadaEn;
    }
    M.persist();
    return true;
  };

  /* ---------- respaldo ---------- */
  M.backupJSON = function () {
    return JSON.stringify({
      app: 'Roble & Co. · Ventas e inventario',
      exportado: new Date().toISOString(),
      data: M.db
    }, null, 2);
  };

  M.importJSON = function (text) {
    try {
      var parsed = JSON.parse(text);
      var data = parsed && parsed.data ? parsed.data : parsed;
      if (!data || !Array.isArray(data.productos) || !Array.isArray(data.ventas) || !data.config) {
        return Promise.resolve({ error: 'El archivo no tiene el formato esperado.' });
      }
      return M.api.importBackup(data).then(function (res) {
        M.db = res.state;
        M.stateVersion = Number(res.version) || M.stateVersion;
        return { ok: true };
      }).catch(function (err) {
        return { error: err.message };
      });
    } catch (e) {
      return Promise.resolve({ error: 'No se pudo leer el archivo JSON.' });
    }
  };

  /* ---------- métricas rápidas ---------- */
  M.alertasStock = function () {
    return M.db.productos
      .filter(function (p) { return p.activo !== false && Number(p.stock) <= Number(p.minimo); })
      .sort(function (a, b) {
        var sa = Number(a.stock) / Math.max(1, Number(a.minimo));
        var sb = Number(b.stock) / Math.max(1, Number(b.minimo));
        return sa - sb;
      });
  };

  M.valorInventario = function () {
    return M.sum(M.db.productos, function (p) { return Number(p.costo) * Number(p.stock); });
  };

  M.unidadesInventario = function () {
    return M.sum(M.db.productos, function (p) { return Number(p.stock); });
  };

})(window.M);
