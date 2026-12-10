'use strict';

const crypto = require('crypto');
const bcrypt = require('bcryptjs');

const ROLES = new Set(['admin', 'ventas', 'almacen', 'gerente']);
const SESSION_HOURS = Math.max(1, Number(process.env.SESSION_HOURS) || 12);

function sha256(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

function publicUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    nombre: row.nombre,
    rol: row.rol,
    activo: row.activo !== false,
    creado: row.creado instanceof Date ? row.creado.toISOString() : row.creado
  };
}

async function listPublicUsers(pool) {
  const result = await pool.query(
    'SELECT id, nombre, rol, activo, creado FROM usuarios ORDER BY creado, nombre'
  );
  return result.rows.map(publicUser);
}

async function createSession(pool, usuarioId) {
  const token = crypto.randomBytes(32).toString('hex');
  const expires = new Date(Date.now() + SESSION_HOURS * 3600 * 1000);
  await pool.query(
    'INSERT INTO sesiones (token_hash, usuario_id, expira) VALUES ($1, $2, $3)',
    [sha256(token), usuarioId, expires.toISOString()]
  );
  return { token, expira: expires.toISOString() };
}

async function login(pool, usuarioId, pin) {
  const result = await pool.query(
    'SELECT id, nombre, rol, pin_hash, activo, creado FROM usuarios WHERE id = $1',
    [usuarioId]
  );
  if (!result.rowCount) return { error: 'No se encontró el usuario.', status: 401 };
  const user = result.rows[0];
  if (!user.activo) return { error: 'La cuenta está desactivada.', status: 403 };
  const ok = await bcrypt.compare(String(pin || ''), user.pin_hash);
  if (!ok) return { error: 'PIN incorrecto.', status: 401 };

  await pool.query('DELETE FROM sesiones WHERE expira < now()');
  const session = await createSession(pool, user.id);
  await pool.query(
    'INSERT INTO auditoria (usuario_id, accion, detalle) VALUES ($1, $2, $3::jsonb)',
    [user.id, 'login', JSON.stringify({})]
  );
  return { token: session.token, expira: session.expira, usuario: publicUser(user) };
}

async function logout(pool, tokenHash) {
  await pool.query('DELETE FROM sesiones WHERE token_hash = $1', [tokenHash]);
}

function requireAuth(pool) {
  return async function (req, res, next) {
    const header = String(req.headers.authorization || '');
    const token = header.replace(/^Bearer\s+/i, '').trim();
    if (!token) return res.status(401).json({ error: 'Sesión requerida.' });
    try {
      const hash = sha256(token);
      const result = await pool.query(
        'SELECT u.id, u.nombre, u.rol, u.activo, u.creado ' +
        'FROM sesiones s JOIN usuarios u ON u.id = s.usuario_id ' +
        'WHERE s.token_hash = $1 AND s.expira > now()',
        [hash]
      );
      if (!result.rowCount || result.rows[0].activo === false) {
        return res.status(401).json({ error: 'La sesión expiró. Vuelve a entrar.' });
      }
      req.usuario = publicUser(result.rows[0]);
      req.tokenHash = hash;
      await pool.query('UPDATE sesiones SET visto = now() WHERE token_hash = $1', [hash]);
      return next();
    } catch (err) {
      return next(err);
    }
  };
}

function requireAdmin(req, res, next) {
  if (!req.usuario || req.usuario.rol !== 'admin') {
    return res.status(403).json({ error: 'Solo un administrador puede hacer esta operación.' });
  }
  return next();
}

async function validateUser(pool, data, currentId) {
  const nombre = String(data.nombre || '').trim();
  const rol = String(data.rol || '');
  const pin = String(data.pin || '').trim();
  const activo = data.activo !== false;

  if (!nombre) return { error: 'Escribe el nombre del usuario.' };
  if (!ROLES.has(rol)) return { error: 'Selecciona un rol válido.' };
  if (!currentId || pin) {
    if (!/^\d{4}$/.test(pin)) return { error: 'El PIN debe tener exactamente 4 dígitos.' };
  }

  if (currentId) {
    const current = await pool.query('SELECT id, rol, activo FROM usuarios WHERE id = $1', [currentId]);
    if (!current.rowCount) return { error: 'No se encontró el usuario.' };
    const actual = current.rows[0];
    if (actual.rol === 'admin' && actual.activo && (rol !== 'admin' || !activo)) {
      const otros = await pool.query(
        "SELECT count(*)::int AS n FROM usuarios WHERE rol = 'admin' AND activo AND id <> $1",
        [currentId]
      );
      if (otros.rows[0].n === 0) {
        return { error: 'Debe existir al menos un administrador activo.' };
      }
    }
  }

  if (pin) {
    const users = await pool.query('SELECT id, pin_hash FROM usuarios');
    for (const user of users.rows) {
      if (user.id === currentId) continue;
      if (await bcrypt.compare(pin, user.pin_hash)) {
        return { error: 'Ese PIN ya está en uso por otro usuario.' };
      }
    }
  }

  return { ok: true, nombre, rol, pin, activo };
}

async function createUser(pool, data) {
  const value = await validateUser(pool, data, null);
  if (value.error) return value;
  const id = 'usr_' + Date.now().toString(36) + crypto.randomBytes(3).toString('hex');
  const hash = await bcrypt.hash(value.pin, 10);
  const result = await pool.query(
    'INSERT INTO usuarios (id, nombre, rol, pin_hash, activo, creado) ' +
    'VALUES ($1, $2, $3, $4, $5, now()) RETURNING id, nombre, rol, activo, creado',
    [id, value.nombre, value.rol, hash, value.activo]
  );
  return { usuario: publicUser(result.rows[0]) };
}

async function updateUser(pool, id, data) {
  const value = await validateUser(pool, data, id);
  if (value.error) return value;
  if (value.pin) {
    const hash = await bcrypt.hash(value.pin, 10);
    await pool.query(
      'UPDATE usuarios SET nombre = $2, rol = $3, activo = $4, pin_hash = $5 WHERE id = $1',
      [id, value.nombre, value.rol, value.activo, hash]
    );
  } else {
    await pool.query(
      'UPDATE usuarios SET nombre = $2, rol = $3, activo = $4 WHERE id = $1',
      [id, value.nombre, value.rol, value.activo]
    );
  }
  const result = await pool.query(
    'SELECT id, nombre, rol, activo, creado FROM usuarios WHERE id = $1', [id]
  );
  return { usuario: publicUser(result.rows[0]) };
}

async function deleteUser(pool, id, currentUserId) {
  if (id === currentUserId) return { error: 'No puedes eliminar la sesión activa.' };
  const current = await pool.query('SELECT rol, activo FROM usuarios WHERE id = $1', [id]);
  if (!current.rowCount) return { error: 'No se encontró el usuario.' };
  if (current.rows[0].rol === 'admin' && current.rows[0].activo) {
    const otros = await pool.query(
      "SELECT count(*)::int AS n FROM usuarios WHERE rol = 'admin' AND activo AND id <> $1",
      [id]
    );
    if (otros.rows[0].n === 0) {
      return { error: 'Debe existir al menos un administrador activo.' };
    }
  }
  await pool.query('DELETE FROM usuarios WHERE id = $1', [id]);
  return { ok: true };
}

async function seedUsers(client, users) {
  for (const user of users) {
    const hash = await bcrypt.hash(String(user.pin || '1111'), 10);
    await client.query(
      'INSERT INTO usuarios (id, nombre, rol, pin_hash, activo, creado) ' +
      'VALUES ($1, $2, $3, $4, $5, $6) ' +
      'ON CONFLICT (id) DO NOTHING',
      [user.id, user.nombre, user.rol, hash, user.activo !== false, user.creado || new Date().toISOString()]
    );
  }
}

module.exports = {
  ROLES,
  sha256,
  publicUser,
  listPublicUsers,
  login,
  logout,
  requireAuth,
  requireAdmin,
  createUser,
  updateUser,
  deleteUser,
  seedUsers
};
