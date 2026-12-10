'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { Client, Pool } = require('pg');

const ROOT = path.join(__dirname, '..');
const ENV_PATH = path.join(ROOT, '.env');

require('dotenv').config({ path: ENV_PATH });

function adminConfig() {
  if (process.env.ADMIN_DATABASE_URL) {
    return { connectionString: process.env.ADMIN_DATABASE_URL };
  }
  return {
    host: process.env.PGHOST || '127.0.0.1',
    port: Number(process.env.PGPORT) || 5432,
    user: process.env.PGUSER || 'postgres',
    password: process.env.PGPASSWORD,
    database: 'postgres'
  };
}

function quoteLiteral(value) {
  return "'" + String(value).replace(/'/g, "''") + "'";
}

function upsertEnv(values) {
  let lines = [];
  if (fs.existsSync(ENV_PATH)) {
    lines = fs.readFileSync(ENV_PATH, 'utf8').split(/\r?\n/);
  }
  const pending = new Map(Object.entries(values));
  const output = lines.map((line) => {
    const match = /^([A-Z0-9_]+)=/.exec(line);
    if (match && pending.has(match[1])) {
      const value = pending.get(match[1]);
      pending.delete(match[1]);
      return match[1] + '=' + value;
    }
    return line;
  });
  for (const [key, value] of pending) output.push(key + '=' + value);
  fs.writeFileSync(ENV_PATH, output.join('\n').replace(/\n+$/, '') + '\n', 'utf8');
}

async function main() {
  const admin = new Client(adminConfig());
  try {
    await admin.connect();
  } catch (err) {
    console.error('No se pudo conectar como administrador de PostgreSQL.');
    console.error('Define PGPASSWORD (o ADMIN_DATABASE_URL) y vuelve a ejecutar npm run db:setup.');
    console.error('Detalle:', err.message);
    process.exitCode = 1;
    return;
  }

  const password = process.env.APP_DB_PASSWORD || crypto.randomBytes(18).toString('base64url');
  const roleName = 'robleco_app';
  const dbName = 'robleco';

  try {
    const role = await admin.query('SELECT 1 FROM pg_roles WHERE rolname = $1', [roleName]);
    if (!role.rowCount) {
      await admin.query('CREATE ROLE ' + roleName + ' LOGIN PASSWORD ' + quoteLiteral(password));
      console.log('Rol creado:', roleName);
    } else {
      await admin.query('ALTER ROLE ' + roleName + ' WITH LOGIN PASSWORD ' + quoteLiteral(password));
      console.log('Rol actualizado:', roleName);
    }

    const db = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
    if (!db.rowCount) {
      await admin.query('CREATE DATABASE ' + dbName + ' OWNER ' + roleName);
      console.log('Base creada:', dbName);
    } else {
      await admin.query('GRANT ALL PRIVILEGES ON DATABASE ' + dbName + ' TO ' + roleName);
      console.log('Base existente:', dbName);
    }
  } finally {
    await admin.end();
  }

  const appUrl = 'postgres://' + roleName + ':' + encodeURIComponent(password) +
    '@127.0.0.1:5432/' + dbName;
  upsertEnv({
    PORT: process.env.PORT || '3000',
    DATABASE_URL: appUrl,
    SESSION_HOURS: process.env.SESSION_HOURS || '12'
  });

  const pool = new Pool({ connectionString: appUrl });
  try {
    await pool.query(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
    console.log('Esquema aplicado.');
    const count = await pool.query('SELECT count(*)::int AS n FROM usuarios');
    if (count.rows[0].n === 0) {
      const { seedDatabase } = require('./seed');
      const result = await seedDatabase(pool, { resetUsers: false, actor: 'setup' });
      console.log('Datos de ejemplo cargados:', result.state.productos.length, 'productos,',
        result.state.ventas.length, 'ventas.');
    }
    console.log('');
    console.log('Listo. La conexión quedó guardada en server/.env.');
    console.log('Arranca el sistema con: npm start');
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Error al preparar la base:', err.message);
  process.exitCode = 1;
});
