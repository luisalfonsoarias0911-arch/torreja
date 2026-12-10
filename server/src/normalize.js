'use strict';

/* Reconstruye las tablas relacionales a partir del estado de la aplicación.
   Se ejecuta dentro de la misma transacción que guarda el estado. */

function num(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function int(value) {
  return Math.round(num(value));
}

function text(value) {
  if (value === undefined || value === null) return null;
  const s = String(value).trim();
  return s === '' ? null : s;
}

function date(value) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function norm(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function slug(value) {
  return norm(value)
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'sin';
}

async function insertMany(client, table, columns, rows) {
  if (!rows.length) return;
  const chunkSize = 250;
  for (let start = 0; start < rows.length; start += chunkSize) {
    const chunk = rows.slice(start, start + chunkSize);
    const params = [];
    const groups = [];
    let n = 1;
    for (const row of chunk) {
      const placeholders = columns.map(() => '$' + (n++));
      groups.push('(' + placeholders.join(', ') + ')');
      for (const column of columns) params.push(row[column]);
    }
    await client.query(
      'INSERT INTO ' + table + ' (' + columns.join(', ') + ') VALUES ' + groups.join(', '),
      params
    );
  }
}

async function syncNormalized(client, state) {
  const productos = Array.isArray(state.productos) ? state.productos : [];
  const clientes = Array.isArray(state.clientes) ? state.clientes : [];
  const proveedores = Array.isArray(state.proveedores) ? state.proveedores : [];
  const ventas = Array.isArray(state.ventas) ? state.ventas : [];
  const compras = Array.isArray(state.compras) ? state.compras : [];
  const pagos = Array.isArray(state.pagos) ? state.pagos : [];
  const movimientos = Array.isArray(state.movimientos) ? state.movimientos : [];

  await client.query(
    'TRUNCATE TABLE movimientos, pagos_compra, compra_detalle, compras, venta_detalle, ventas, productos, clientes, proveedores, categorias RESTART IDENTITY CASCADE'
  );

  /* ---------- categorías ---------- */
  const catByName = new Map();
  const catRows = [];
  for (const p of productos) {
    const nombre = text(p.categoria) || 'Sin categoría';
    if (catByName.has(nombre)) continue;
    let id = 'cat_' + slug(nombre);
    if (catRows.some((c) => c.id === id)) id += '_' + (catRows.length + 1);
    catByName.set(nombre, id);
    catRows.push({ id, nombre });
  }
  await insertMany(client, 'categorias', ['id', 'nombre'], catRows);

  /* ---------- proveedores ---------- */
  const provRows = proveedores.map((p, i) => ({
    id: text(p.id) || 'prov_' + (i + 1),
    nombre: text(p.nombre) || 'Proveedor sin nombre',
    contacto: text(p.contacto),
    telefono: text(p.telefono),
    email: text(p.email),
    direccion: text(p.direccion),
    rfc: text(p.rfc),
    dias_credito: int(p.diasCredito || p.dias_credito || 30),
    notas: text(p.notas),
    activo: p.activo !== false,
    creado: date(p.creado)
  }));
  await insertMany(client, 'proveedores',
    ['id', 'nombre', 'contacto', 'telefono', 'email', 'direccion', 'rfc', 'dias_credito', 'notas', 'activo', 'creado'],
    provRows);
  const provByName = new Map(provRows.map((p) => [norm(p.nombre), p.id]));
  const provIds = new Set(provRows.map((p) => p.id));

  /* ---------- clientes ---------- */
  const cliRows = clientes.map((c, i) => ({
    id: text(c.id) || 'cli_' + (i + 1),
    nombre: text(c.nombre) || 'Cliente sin nombre',
    telefono: text(c.telefono),
    email: text(c.email),
    direccion: text(c.direccion),
    notas: text(c.notas),
    creado: date(c.creado)
  }));
  await insertMany(client, 'clientes',
    ['id', 'nombre', 'telefono', 'email', 'direccion', 'notas', 'creado'],
    cliRows);
  const cliIds = new Set(cliRows.map((c) => c.id));

  /* ---------- productos ---------- */
  const prodRows = productos.map((p, i) => {
    const catNombre = text(p.categoria) || 'Sin categoría';
    return {
      id: text(p.id) || 'prod_' + (i + 1),
      sku: text(p.sku) || 'SKU-' + (i + 1),
      nombre: text(p.nombre) || 'Producto sin nombre',
      categoria_id: catByName.get(catNombre) || null,
      categoria_nombre: catNombre,
      material: text(p.material),
      medidas: text(p.medidas),
      costo: num(p.costo),
      precio: num(p.precio),
      stock: int(p.stock),
      minimo: int(p.minimo),
      proveedor_id: provByName.get(norm(p.proveedor)) || null,
      proveedor_nombre: text(p.proveedor),
      imagen: text(p.imagen),
      activo: p.activo !== false,
      creado: date(p.creado),
      notas: text(p.notas)
    };
  });
  await insertMany(client, 'productos',
    ['id', 'sku', 'nombre', 'categoria_id', 'categoria_nombre', 'material', 'medidas',
      'costo', 'precio', 'stock', 'minimo', 'proveedor_id', 'proveedor_nombre', 'imagen', 'activo', 'creado', 'notas'],
    prodRows);
  const prodIds = new Set(prodRows.map((p) => p.id));

  /* ---------- ventas ---------- */
  const ventaRows = ventas.map((v, i) => ({
    id: text(v.id) || 'sale_' + (i + 1),
    folio: text(v.folio) || 'VTA-' + (i + 1),
    fecha: date(v.fecha) || new Date().toISOString(),
    cliente_id: cliIds.has(v.clienteId) ? v.clienteId : null,
    cliente_nombre: text(v.clienteNombre),
    bruto: num(v.bruto),
    descuento: num(v.descuento),
    subtotal: num(v.subtotal),
    iva: num(v.iva),
    total: num(v.total),
    costo: num(v.costo),
    metodo: text(v.metodo),
    efectivo_recibido: num(v.efectivoRecibido),
    cambio: num(v.cambio),
    estado: text(v.estado) || 'pagada',
    notas: text(v.notas),
    cancelada: date(v.cancelada),
    motivo_cancelacion: text(v.motivoCancelacion)
  }));
  await insertMany(client, 'ventas',
    ['id', 'folio', 'fecha', 'cliente_id', 'cliente_nombre', 'bruto', 'descuento', 'subtotal',
      'iva', 'total', 'costo', 'metodo', 'efectivo_recibido', 'cambio', 'estado', 'notas',
      'cancelada', 'motivo_cancelacion'],
    ventaRows);
  const ventaIds = new Set(ventaRows.map((v) => v.id));

  const ventaDetalle = [];
  ventas.forEach((v, i) => {
    const ventaId = text(v.id) || 'sale_' + (i + 1);
    if (!ventaIds.has(ventaId)) return;
    (Array.isArray(v.items) ? v.items : []).forEach((it) => {
      ventaDetalle.push({
        venta_id: ventaId,
        producto_id: prodIds.has(it.productoId) ? it.productoId : null,
        sku: text(it.sku),
        nombre: text(it.nombre),
        precio: num(it.precio),
        costo: num(it.costo),
        cantidad: int(it.cantidad)
      });
    });
  });
  await insertMany(client, 'venta_detalle',
    ['venta_id', 'producto_id', 'sku', 'nombre', 'precio', 'costo', 'cantidad'],
    ventaDetalle);

  /* ---------- compras ---------- */
  const compraRows = compras.map((c, i) => ({
    id: text(c.id) || 'cmp_' + (i + 1),
    folio: text(c.folio) || 'CMP-' + (i + 1),
    ref: text(c.ref),
    fecha: date(c.fecha) || new Date().toISOString(),
    proveedor_id: provIds.has(c.proveedorId) ? c.proveedorId : null,
    proveedor_nombre: text(c.proveedorNombre),
    subtotal: num(c.subtotal),
    iva: num(c.iva),
    total: num(c.total),
    estado: text(c.estado) || 'pendiente',
    vencimiento: date(c.vencimiento),
    notas: text(c.notas),
    creado: date(c.creado)
  }));
  await insertMany(client, 'compras',
    ['id', 'folio', 'ref', 'fecha', 'proveedor_id', 'proveedor_nombre', 'subtotal', 'iva',
      'total', 'estado', 'vencimiento', 'notas', 'creado'],
    compraRows);
  const compraIds = new Set(compraRows.map((c) => c.id));

  const compraDetalle = [];
  compras.forEach((c, i) => {
    const compraId = text(c.id) || 'cmp_' + (i + 1);
    if (!compraIds.has(compraId)) return;
    (Array.isArray(c.items) ? c.items : []).forEach((it) => {
      compraDetalle.push({
        compra_id: compraId,
        producto_id: prodIds.has(it.productoId) ? it.productoId : null,
        sku: text(it.sku),
        nombre: text(it.nombre),
        cantidad: int(it.cantidad),
        costo: num(it.costo)
      });
    });
  });
  await insertMany(client, 'compra_detalle',
    ['compra_id', 'producto_id', 'sku', 'nombre', 'cantidad', 'costo'],
    compraDetalle);

  /* ---------- pagos a proveedores ---------- */
  const pagoRows = pagos
    .filter((p) => compraIds.has(p.compraId))
    .map((p) => ({
      id: text(p.id) || 'pago_' + Math.random().toString(36).slice(2, 9),
      compra_id: p.compraId,
      proveedor_id: provIds.has(p.proveedorId) ? p.proveedorId : null,
      fecha: date(p.fecha) || new Date().toISOString(),
      monto: num(p.monto),
      metodo: text(p.metodo),
      referencia: text(p.referencia),
      notas: text(p.notas)
    }));
  await insertMany(client, 'pagos_compra',
    ['id', 'compra_id', 'proveedor_id', 'fecha', 'monto', 'metodo', 'referencia', 'notas'],
    pagoRows);

  /* ---------- movimientos ---------- */
  const movRows = movimientos.map((m, i) => ({
    id: text(m.id) || 'mov_' + (i + 1),
    fecha: date(m.fecha) || new Date().toISOString(),
    tipo: text(m.tipo),
    producto_id: prodIds.has(m.productoId) ? m.productoId : null,
    cantidad: int(m.cantidad),
    motivo: text(m.motivo),
    ref: text(m.ref)
  }));
  await insertMany(client, 'movimientos',
    ['id', 'fecha', 'tipo', 'producto_id', 'cantidad', 'motivo', 'ref'],
    movRows);
}

module.exports = { syncNormalized, insertMany };
