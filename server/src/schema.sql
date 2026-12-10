-- =========================================================
-- Roble & Co. · Esquema PostgreSQL
-- Base operativa + espejo relacional para consultas
-- =========================================================

CREATE TABLE IF NOT EXISTS usuarios (
  id          text PRIMARY KEY,
  nombre      text NOT NULL,
  rol         text NOT NULL CHECK (rol IN ('admin', 'ventas', 'almacen', 'gerente')),
  pin_hash    text NOT NULL,
  activo      boolean NOT NULL DEFAULT true,
  creado      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sesiones (
  token_hash  text PRIMARY KEY,
  usuario_id  text NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  creado      timestamptz NOT NULL DEFAULT now(),
  expira      timestamptz NOT NULL,
  visto       timestamptz
);

CREATE INDEX IF NOT EXISTS sesiones_usuario_idx ON sesiones (usuario_id);
CREATE INDEX IF NOT EXISTS sesiones_expira_idx ON sesiones (expira);

CREATE TABLE IF NOT EXISTS estado_app (
  id              smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  data            jsonb NOT NULL,
  version         integer NOT NULL DEFAULT 1,
  actualizado_en  timestamptz NOT NULL DEFAULT now(),
  actualizado_por text
);

CREATE TABLE IF NOT EXISTS auditoria (
  id          bigserial PRIMARY KEY,
  usuario_id  text,
  accion      text NOT NULL,
  detalle     jsonb,
  creado      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS auditoria_creado_idx ON auditoria (creado DESC);

-- ---------------------------------------------------------
-- Espejo relacional del estado (se reconstruye en cada guardado)
-- ---------------------------------------------------------

CREATE TABLE IF NOT EXISTS categorias (
  id      text PRIMARY KEY,
  nombre  text NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS proveedores (
  id            text PRIMARY KEY,
  nombre        text NOT NULL,
  contacto      text,
  telefono      text,
  email         text,
  direccion     text,
  rfc           text,
  dias_credito  integer NOT NULL DEFAULT 30,
  notas         text,
  activo        boolean NOT NULL DEFAULT true,
  creado        timestamptz
);

CREATE TABLE IF NOT EXISTS clientes (
  id        text PRIMARY KEY,
  nombre    text NOT NULL,
  telefono  text,
  email     text,
  direccion text,
  notas     text,
  creado    timestamptz
);

CREATE TABLE IF NOT EXISTS productos (
  id               text PRIMARY KEY,
  sku              text NOT NULL UNIQUE,
  nombre           text NOT NULL,
  categoria_id     text REFERENCES categorias(id),
  categoria_nombre text,
  material         text,
  medidas          text,
  costo            numeric(12,2) NOT NULL DEFAULT 0,
  precio           numeric(12,2) NOT NULL DEFAULT 0,
  stock            integer NOT NULL DEFAULT 0,
  minimo           integer NOT NULL DEFAULT 0,
  proveedor_id     text REFERENCES proveedores(id),
  proveedor_nombre text,
  imagen           text,
  activo           boolean NOT NULL DEFAULT true,
  creado           timestamptz,
  notas            text
);

ALTER TABLE productos ADD COLUMN IF NOT EXISTS imagen text;

CREATE INDEX IF NOT EXISTS productos_categoria_idx ON productos (categoria_id);
CREATE INDEX IF NOT EXISTS productos_proveedor_idx ON productos (proveedor_id);
CREATE INDEX IF NOT EXISTS productos_stock_idx ON productos (stock, minimo);

CREATE TABLE IF NOT EXISTS ventas (
  id                 text PRIMARY KEY,
  folio              text NOT NULL UNIQUE,
  fecha              timestamptz NOT NULL,
  cliente_id         text REFERENCES clientes(id),
  cliente_nombre     text,
  bruto              numeric(12,2) NOT NULL DEFAULT 0,
  descuento          numeric(12,2) NOT NULL DEFAULT 0,
  subtotal           numeric(12,2) NOT NULL DEFAULT 0,
  iva                numeric(12,2) NOT NULL DEFAULT 0,
  total              numeric(12,2) NOT NULL DEFAULT 0,
  costo              numeric(12,2) NOT NULL DEFAULT 0,
  metodo             text,
  efectivo_recibido  numeric(12,2) NOT NULL DEFAULT 0,
  cambio             numeric(12,2) NOT NULL DEFAULT 0,
  estado             text NOT NULL DEFAULT 'pagada',
  notas              text,
  cancelada          timestamptz,
  motivo_cancelacion text
);

CREATE INDEX IF NOT EXISTS ventas_fecha_idx ON ventas (fecha DESC);
CREATE INDEX IF NOT EXISTS ventas_cliente_idx ON ventas (cliente_id);

CREATE TABLE IF NOT EXISTS venta_detalle (
  id          bigserial PRIMARY KEY,
  venta_id    text NOT NULL REFERENCES ventas(id) ON DELETE CASCADE,
  producto_id text REFERENCES productos(id),
  sku         text,
  nombre      text,
  precio      numeric(12,2) NOT NULL DEFAULT 0,
  costo       numeric(12,2) NOT NULL DEFAULT 0,
  cantidad    integer NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS venta_detalle_venta_idx ON venta_detalle (venta_id);
CREATE INDEX IF NOT EXISTS venta_detalle_producto_idx ON venta_detalle (producto_id);

CREATE TABLE IF NOT EXISTS compras (
  id               text PRIMARY KEY,
  folio            text NOT NULL UNIQUE,
  ref              text,
  fecha            timestamptz NOT NULL,
  proveedor_id     text REFERENCES proveedores(id),
  proveedor_nombre text,
  subtotal         numeric(12,2) NOT NULL DEFAULT 0,
  iva              numeric(12,2) NOT NULL DEFAULT 0,
  total            numeric(12,2) NOT NULL DEFAULT 0,
  estado           text NOT NULL DEFAULT 'pendiente',
  vencimiento      timestamptz,
  notas            text,
  creado           timestamptz
);

CREATE INDEX IF NOT EXISTS compras_proveedor_idx ON compras (proveedor_id);
CREATE INDEX IF NOT EXISTS compras_fecha_idx ON compras (fecha DESC);

CREATE TABLE IF NOT EXISTS compra_detalle (
  id          bigserial PRIMARY KEY,
  compra_id   text NOT NULL REFERENCES compras(id) ON DELETE CASCADE,
  producto_id text REFERENCES productos(id),
  sku         text,
  nombre      text,
  cantidad    integer NOT NULL DEFAULT 0,
  costo       numeric(12,2) NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS compra_detalle_compra_idx ON compra_detalle (compra_id);

CREATE TABLE IF NOT EXISTS pagos_compra (
  id            text PRIMARY KEY,
  compra_id     text NOT NULL REFERENCES compras(id) ON DELETE CASCADE,
  proveedor_id  text REFERENCES proveedores(id),
  fecha         timestamptz NOT NULL,
  monto         numeric(12,2) NOT NULL DEFAULT 0,
  metodo        text,
  referencia    text,
  notas         text
);

CREATE INDEX IF NOT EXISTS pagos_compra_compra_idx ON pagos_compra (compra_id);
CREATE INDEX IF NOT EXISTS pagos_compra_proveedor_idx ON pagos_compra (proveedor_id);

CREATE TABLE IF NOT EXISTS movimientos (
  id          text PRIMARY KEY,
  fecha       timestamptz NOT NULL,
  tipo        text,
  producto_id text REFERENCES productos(id),
  cantidad    integer NOT NULL DEFAULT 0,
  motivo      text,
  ref         text
);

CREATE INDEX IF NOT EXISTS movimientos_producto_idx ON movimientos (producto_id);
CREATE INDEX IF NOT EXISTS movimientos_fecha_idx ON movimientos (fecha DESC);

-- Vistas de consulta para reportes SQL
CREATE OR REPLACE VIEW vista_stock_bajo AS
SELECT p.id, p.sku, p.nombre, p.stock, p.minimo, p.proveedor_nombre
FROM productos p
WHERE p.activo AND p.stock <= p.minimo
ORDER BY (p.stock::numeric / GREATEST(p.minimo, 1));

CREATE OR REPLACE VIEW vista_ventas_dia AS
SELECT date_trunc('day', v.fecha)::date AS dia,
       count(*) AS ventas,
       sum(v.total) AS total,
       sum(v.costo) AS costo,
       sum(v.total - v.costo) AS utilidad
FROM ventas v
WHERE v.estado = 'pagada'
GROUP BY 1
ORDER BY 1 DESC;
