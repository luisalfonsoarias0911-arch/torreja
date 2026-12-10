'use strict';

const fs = require('fs');
const path = require('path');
const { withTransaction } = require('./db');
const { syncNormalized } = require('./normalize');
const { seedUsers } = require('./auth');

const SEED_PATH = path.join(__dirname, '..', 'seed', 'estado-inicial.json');

function readSeed() {
  return JSON.parse(fs.readFileSync(SEED_PATH, 'utf8'));
}

function operationalState(seed) {
  const state = JSON.parse(JSON.stringify(seed));
  delete state.usuarios;
  return state;
}

async function seedDatabase(pool, options) {
  const opts = options || {};
  const seed = readSeed();
  const state = operationalState(seed);

  await withTransaction(async (client) => {
    if (opts.resetUsers) {
      await client.query('DELETE FROM sesiones');
      await client.query('DELETE FROM usuarios');
    }
    await seedUsers(client, seed.usuarios || []);
    await client.query(
      'INSERT INTO estado_app (id, data, version, actualizado_en, actualizado_por) ' +
      'VALUES (1, $1::jsonb, 1, now(), $2) ' +
      'ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, version = estado_app.version + 1, ' +
      'actualizado_en = now(), actualizado_por = EXCLUDED.actualizado_por',
      [JSON.stringify(state), opts.actor || 'seed']
    );
    await syncNormalized(client, state);
  });

  return { state, usuarios: seed.usuarios || [] };
}

async function main() {
  const { pool } = require('./db');
  try {
    const count = await pool.query('SELECT count(*)::int AS n FROM usuarios');
    if (count.rows[0].n > 0 && !process.argv.includes('--force')) {
      console.log('La base ya tiene usuarios. Usa --force para reemplazar el estado de demostración.');
      return;
    }
    const result = await seedDatabase(pool, { resetUsers: true, actor: 'seed-cli' });
    console.log('Datos de ejemplo cargados:', result.state.productos.length, 'productos,',
      result.state.ventas.length, 'ventas,', result.state.movimientos.length, 'movimientos.');
  } finally {
    await pool.end();
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error('No se pudo cargar la semilla:', err.message);
    process.exitCode = 1;
  });
}

module.exports = { readSeed, seedDatabase };
