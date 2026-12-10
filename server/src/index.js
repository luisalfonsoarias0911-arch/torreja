'use strict';

const path = require('path');
const os = require('os');
const fs = require('fs');
const crypto = require('crypto');
const express = require('express');
const cors = require('cors');

const { pool, query, withTransaction } = require('./db');
const { syncNormalized } = require('./normalize');
const {
  listPublicUsers, login, logout, requireAuth, requireAdmin,
  createUser, updateUser, deleteUser
} = require('./auth');
const { readSeed } = require('./seed');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const ROOT = path.join(__dirname, '..', '..');
const WEBAPP_DIR = path.join(ROOT, 'webapp');
const INFORME_DIR = path.join(ROOT, 'informe');
const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(cors({
  origin: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json({ limit: '8mb' }));
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});

/* ---------- límite simple de intentos de PIN ---------- */
const attempts = new Map();
const WINDOW_MS = 5 * 60 * 1000;
const MAX_ATTEMPTS = 8;

function rateKey(req, usuarioId) {
  return String(req.ip || '') + '|' + String(usuarioId || '');
}

function tooManyAttempts(key) {
  const now = Date.now();
  const record = attempts.get(key);
  if (!record || now - record.first > WINDOW_MS) {
    attempts.set(key, { first: now, count: 1 });
    return false;
  }
  record.count += 1;
  return record.count > MAX_ATTEMPTS;
}

function clearAttempts(key) {
  attempts.delete(key);
}

/* ---------- utilidades ---------- */
const IMAGE_TYPES = {
  'image/jpeg': {
    ext: 'jpg',
    magic: (b) => b.length > 2 && b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF
  },
  'image/png': {
    ext: 'png',
    magic: (b) => b.length > 7 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4E && b[3] === 0x47
  },
  'image/webp': {
    ext: 'webp',
    magic: (b) => b.length > 11 &&
      b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP'
  },
  'image/gif': {
    ext: 'gif',
    magic: (b) => b.length > 5 && b.toString('ascii', 0, 3) === 'GIF'
  }
};
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

function canEditInventario(req) {
  return req.usuario && (req.usuario.rol === 'admin' || req.usuario.rol === 'almacen');
}

function validState(state) {
  return state && typeof state === 'object' &&
    Array.isArray(state.productos) && Array.isArray(state.ventas) &&
    state.config && typeof state.config === 'object';
}

function stripUsers(state) {
  const copy = JSON.parse(JSON.stringify(state));
  delete copy.usuarios;
  return copy;
}

function conflict(message) {
  const err = new Error(message);
  err.status = 409;
  return err;
}

async function currentState() {
  const result = await query('SELECT data, version, actualizado_en FROM estado_app WHERE id = 1');
  if (!result.rowCount) return null;
  return result.rows[0];
}

/* ---------- salud ---------- */
app.get('/api/health', async (req, res) => {
  try {
    const result = await query('SELECT now() AS ahora');
    const state = await currentState();
    res.json({
      ok: true,
      base: 'robleco',
      sgbd: 'PostgreSQL',
      version: state ? state.version : null,
      ahora: result.rows[0].ahora
    });
  } catch (err) {
    res.status(503).json({ ok: false, error: 'PostgreSQL no responde: ' + err.message });
  }
});

/* ---------- arranque público (pantalla de acceso) ---------- */
app.get('/api/bootstrap', async (req, res, next) => {
  try {
    const state = await currentState();
    if (!state) {
      return res.status(503).json({ error: 'La base no está inicializada. Ejecuta npm run db:setup.' });
    }
    const usuarios = await listPublicUsers(pool);
    res.json({
      version: state.version,
      config: state.data.config || {},
      usuarios,
      api: { nombre: 'Roble & Co.', version: 1 }
    });
  } catch (err) {
    next(err);
  }
});

/* ---------- autenticación ---------- */
app.post('/api/auth/login', async (req, res, next) => {
  const usuarioId = String(req.body && req.body.usuarioId || '');
  const pin = String(req.body && req.body.pin || '');
  const key = rateKey(req, usuarioId);
  if (tooManyAttempts(key)) {
    return res.status(429).json({ error: 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.' });
  }
  try {
    const result = await login(pool, usuarioId, pin);
    if (result.error) {
      return res.status(result.status || 401).json({ error: result.error });
    }
    clearAttempts(key);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

const auth = requireAuth(pool);

app.get('/api/auth/me', auth, (req, res) => {
  res.json({ usuario: req.usuario });
});

app.post('/api/auth/logout', auth, async (req, res, next) => {
  try {
    await logout(pool, req.tokenHash);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

/* ---------- estado operativo ---------- */
app.get('/api/state', auth, async (req, res, next) => {
  try {
    const state = await currentState();
    if (!state) return res.status(503).json({ error: 'La base no está inicializada.' });
    const usuarios = await listPublicUsers(pool);
    res.json({
      state: Object.assign({}, state.data, { usuarios }),
      version: state.version,
      actualizadoEn: state.actualizado_en
    });
  } catch (err) {
    next(err);
  }
});

app.put('/api/state', auth, async (req, res, next) => {
  const state = req.body && req.body.state;
  const version = Number(req.body && req.body.version);
  if (!validState(state)) {
    return res.status(400).json({ error: 'El estado recibido no tiene el formato esperado.' });
  }
  if (!Number.isInteger(version) || version < 1) {
    return res.status(400).json({ error: 'Falta la versión del estado.' });
  }
  const clean = stripUsers(state);

  try {
    const saved = await withTransaction(async (client) => {
      const result = await client.query(
        'UPDATE estado_app SET data = $1::jsonb, version = version + 1, ' +
        'actualizado_en = now(), actualizado_por = $2 ' +
        'WHERE id = 1 AND version = $3 RETURNING version, actualizado_en',
        [JSON.stringify(clean), req.usuario.id, version]
      );
      if (!result.rowCount) {
        throw conflict('Otra persona guardó cambios antes que tú. Recarga para ver la versión más reciente.');
      }
      await syncNormalized(client, clean);
      await client.query(
        'INSERT INTO auditoria (usuario_id, accion, detalle) VALUES ($1, $2, $3::jsonb)',
        [req.usuario.id, 'guardar_estado', JSON.stringify({
          version: result.rows[0].version,
          ventas: clean.ventas.length,
          productos: clean.productos.length
        })]
      );
      return result.rows[0];
    });
    res.json({ ok: true, version: saved.version, actualizadoEn: saved.actualizado_en });
  } catch (err) {
    if (err.status === 409) {
      const state = await currentState().catch(() => null);
      return res.status(409).json({
        error: err.message,
        version: state ? state.version : null
      });
    }
    next(err);
  }
});

app.post('/api/state/reset', auth, requireAdmin, async (req, res, next) => {
  try {
    const seed = readSeed();
    const clean = stripUsers(seed);
    const saved = await withTransaction(async (client) => {
      const result = await client.query(
        'UPDATE estado_app SET data = $1::jsonb, version = version + 1, ' +
        'actualizado_en = now(), actualizado_por = $2 WHERE id = 1 RETURNING version',
        [JSON.stringify(clean), req.usuario.id]
      );
      await syncNormalized(client, clean);
      await client.query(
        'INSERT INTO auditoria (usuario_id, accion) VALUES ($1, $2)',
        [req.usuario.id, 'restaurar_demo']
      );
      return result.rows[0];
    });
    const usuarios = await listPublicUsers(pool);
    res.json({ ok: true, version: saved.version, state: Object.assign({}, clean, { usuarios }) });
  } catch (err) {
    next(err);
  }
});

app.post('/api/state/clear', auth, requireAdmin, async (req, res, next) => {
  try {
    const state = await currentState();
    if (!state) return res.status(503).json({ error: 'La base no está inicializada.' });
    const clean = {
      meta: { version: 8, creado: new Date().toISOString(), demo: false },
      config: state.data.config,
      productos: [],
      clientes: [],
      proveedores: [],
      compras: [],
      pagos: [],
      ventas: [],
      movimientos: []
    };
    const saved = await withTransaction(async (client) => {
      const result = await client.query(
        'UPDATE estado_app SET data = $1::jsonb, version = version + 1, ' +
        'actualizado_en = now(), actualizado_por = $2 WHERE id = 1 RETURNING version',
        [JSON.stringify(clean), req.usuario.id]
      );
      await syncNormalized(client, clean);
      await client.query(
        'INSERT INTO auditoria (usuario_id, accion) VALUES ($1, $2)',
        [req.usuario.id, 'borrar_datos']
      );
      return result.rows[0];
    });
    const usuarios = await listPublicUsers(pool);
    res.json({ ok: true, version: saved.version, state: Object.assign({}, clean, { usuarios }) });
  } catch (err) {
    next(err);
  }
});

/* ---------- respaldos ---------- */
app.get('/api/backup', auth, requireAdmin, async (req, res, next) => {
  try {
    const state = await currentState();
    if (!state) return res.status(503).json({ error: 'La base no está inicializada.' });
    const usuarios = await listPublicUsers(pool);
    res.json({
      app: 'Roble & Co. · Ventas e inventario',
      exportado: new Date().toISOString(),
      data: Object.assign({}, state.data, { usuarios })
    });
  } catch (err) {
    next(err);
  }
});

app.post('/api/backup/import', auth, requireAdmin, async (req, res, next) => {
  try {
    const body = req.body || {};
    const state = body.data || body;
    if (!validState(state)) {
      return res.status(400).json({ error: 'El archivo no tiene el formato esperado.' });
    }
    const clean = stripUsers(state);
    const saved = await withTransaction(async (client) => {
      const result = await client.query(
        'UPDATE estado_app SET data = $1::jsonb, version = version + 1, ' +
        'actualizado_en = now(), actualizado_por = $2 WHERE id = 1 RETURNING version',
        [JSON.stringify(clean), req.usuario.id]
      );
      await syncNormalized(client, clean);
      await client.query(
        'INSERT INTO auditoria (usuario_id, accion) VALUES ($1, $2)',
        [req.usuario.id, 'importar_respaldo']
      );
      return result.rows[0];
    });
    const usuarios = await listPublicUsers(pool);
    res.json({ ok: true, version: saved.version, state: Object.assign({}, clean, { usuarios }) });
  } catch (err) {
    next(err);
  }
});

/* ---------- usuarios ---------- */
app.get('/api/usuarios', auth, requireAdmin, async (req, res, next) => {
  try {
    res.json({ usuarios: await listPublicUsers(pool) });
  } catch (err) {
    next(err);
  }
});

app.post('/api/usuarios', auth, requireAdmin, async (req, res, next) => {
  try {
    const result = await createUser(pool, req.body || {});
    if (result.error) return res.status(400).json({ error: result.error });
    await query('INSERT INTO auditoria (usuario_id, accion, detalle) VALUES ($1, $2, $3::jsonb)',
      [req.usuario.id, 'crear_usuario', JSON.stringify({ id: result.usuario.id })]);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

app.patch('/api/usuarios/:id', auth, requireAdmin, async (req, res, next) => {
  try {
    const id = req.params.id;
    const data = req.body || {};
    if (req.usuario.id === id && (data.rol !== req.usuario.rol || data.activo === false)) {
      return res.status(400).json({ error: 'No puedes cambiar tu propio rol ni desactivar tu sesión.' });
    }
    const result = await updateUser(pool, id, data);
    if (result.error) return res.status(400).json({ error: result.error });
    await query('INSERT INTO auditoria (usuario_id, accion, detalle) VALUES ($1, $2, $3::jsonb)',
      [req.usuario.id, 'actualizar_usuario', JSON.stringify({ id })]);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

app.delete('/api/usuarios/:id', auth, requireAdmin, async (req, res, next) => {
  try {
    const result = await deleteUser(pool, req.params.id, req.usuario.id);
    if (result.error) return res.status(400).json({ error: result.error });
    await query('INSERT INTO auditoria (usuario_id, accion, detalle) VALUES ($1, $2, $3::jsonb)',
      [req.usuario.id, 'eliminar_usuario', JSON.stringify({ id: req.params.id })]);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

/* ---------- imágenes de producto ---------- */
app.post('/api/uploads', auth, async (req, res, next) => {
  if (!canEditInventario(req)) {
    return res.status(403).json({ error: 'Tu rol no permite modificar el inventario.' });
  }
  try {
    const dataUrl = String(req.body && req.body.data || '');
    const match = /^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/=\r\n]+)$/.exec(dataUrl);
    if (!match) {
      return res.status(400).json({ error: 'La imagen debe ser JPG, PNG, WebP o GIF.' });
    }
    const tipo = match[1];
    const definition = IMAGE_TYPES[tipo];
    const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
    if (!buffer.length) {
      return res.status(400).json({ error: 'La imagen está vacía.' });
    }
    if (buffer.length > MAX_IMAGE_BYTES) {
      return res.status(413).json({ error: 'La imagen supera el límite de 5 MB.' });
    }
    if (!definition.magic(buffer)) {
      return res.status(400).json({ error: 'El archivo no parece ser una imagen válida.' });
    }
    const nombre = 'prod-' + Date.now().toString(36) + '-' +
      crypto.randomBytes(6).toString('hex') + '.' + definition.ext;
    await fs.promises.writeFile(path.join(UPLOADS_DIR, nombre), buffer);
    await query('INSERT INTO auditoria (usuario_id, accion, detalle) VALUES ($1, $2, $3::jsonb)',
      [req.usuario.id, 'subir_imagen', JSON.stringify({ archivo: nombre, bytes: buffer.length, tipo })]);
    res.status(201).json({ ok: true, url: '/uploads/' + nombre, bytes: buffer.length });
  } catch (err) {
    next(err);
  }
});

/* ---------- reportes SQL ---------- */
app.get('/api/reportes/stock-bajo', auth, async (req, res, next) => {
  try {
    const result = await query('SELECT * FROM vista_stock_bajo');
    res.json({ filas: result.rows });
  } catch (err) {
    next(err);
  }
});

app.get('/api/reportes/ventas-dia', auth, async (req, res, next) => {
  try {
    const result = await query('SELECT * FROM vista_ventas_dia LIMIT 90');
    res.json({ filas: result.rows });
  } catch (err) {
    next(err);
  }
});

/* ---------- estáticos ---------- */
app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '30d', immutable: true }));
app.use(express.static(WEBAPP_DIR, { extensions: ['html'], maxAge: 0 }));
app.use('/webapp', express.static(WEBAPP_DIR, { extensions: ['html'], maxAge: 0 }));
app.use('/informe', express.static(INFORME_DIR, { maxAge: 0 }));

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Ruta de API no encontrada.' });
});

app.use((err, req, res, next) => {
  console.error(err);
  if (res.headersSent) return next(err);
  res.status(err.status || 500).json({ error: err.message || 'Error interno del servidor.' });
});

function localAddresses() {
  const list = [];
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) list.push(net.address);
    }
  }
  return list;
}

const server = app.listen(PORT, HOST, () => {
  console.log('Roble & Co. · backend PostgreSQL');
  console.log('  Local:  http://127.0.0.1:' + PORT + '/');
  for (const ip of localAddresses()) {
    console.log('  Red:    http://' + ip + ':' + PORT + '/');
  }
  console.log('  Salud:  http://127.0.0.1:' + PORT + '/api/health');
});

function shutdown(signal) {
  console.log('\nCerrando ' + signal + '...');
  server.close(() => {
    pool.end().finally(() => process.exit(0));
  });
  setTimeout(() => process.exit(1), 5000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

module.exports = app;
