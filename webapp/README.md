# Roble & Co. · Sistema de ventas e inventario

Aplicación web para una mueblería: punto de venta, control de inventario, clientes, proveedores, cuentas por pagar, movimientos, reportes y respaldos. Está hecha con HTML, CSS y JavaScript sin framework, y guarda la información en PostgreSQL mediante el backend de `server/`.

## Cómo abrirla

1. Arranca PostgreSQL y el backend (consulta el README de la raíz del repositorio).
2. Abre `http://127.0.0.1:3000/` en el navegador.
3. Elige tu usuario, escribe tu PIN de 4 dígitos y entra.

La WebApp también puede servirse con un servidor estático, pero necesita la API encendida. Si abres `index.html` con doble clic, la configuración intenta conectar con `http://192.168.0.115:3000/api`; si el backend no está disponible verás un aviso de conexión.

## Acceso por roles

El sistema pide identificar a la persona antes de entrar. Cada usuario tiene un **PIN de 4 dígitos** y un rol que define qué módulos ve y qué puede modificar. Los permisos se validan al iniciar sesión, al navegar y en cada acción de escritura: ocultar un botón no es la única protección.

| Rol | Puede ver | Puede editar |
| --- | --- | --- |
| **Administrador** | Todo | Todo, incluidos usuarios y ajustes |
| **Ventas / Cajero** | Panel, punto de venta, inventario y clientes | Ventas y clientes |
| **Almacén** | Panel, inventario, proveedores y movimientos | Inventario, proveedores y movimientos |
| **Gerente** | Panel, inventario, clientes, proveedores, movimientos y reportes | Solo consulta |

Notas de acceso:

- El cajero puede **consultar** el inventario, pero no crear productos, registrar entradas ni ajustar stock. Tampoco ve costos ni márgenes.
- Proveedores, reportes, usuarios y ajustes quedan fuera del alcance del rol de ventas.
- Solo un administrador puede cancelar ventas y gestionar cuentas.
- Al cerrar la pestaña se cierra la sesión. El acceso se guarda en `sessionStorage`, no de forma permanente.

### Usuarios de demostración

| Usuario | Rol | PIN |
| --- | --- | --- |
| Lucía Herrera | Administrador | `1234` |
| Diego Ramírez | Ventas / Cajero | `1111` |
| Mariana Solís | Almacén | `2222` |
| Rafael Ortega | Gerente | `3333` |

Cambia estos PIN y crea tus propios usuarios desde **Usuarios y roles** antes de usar la app con información real.

### Sobre la seguridad

Los PIN se guardan con hash bcrypt en PostgreSQL y las sesiones se validan contra la tabla `sesiones` en el backend. Los permisos también se comprueban al guardar, no solo al ocultar botones. Para uso real, cambia los PIN de demostración, protege el equipo servidor y limita el acceso a la red local. Consulta la sección 09 del informe para los riesgos y las recomendaciones.

## Qué incluye

- **Panel**: ventas de hoy, ingresos de 30 días, ticket promedio, alertas de stock, gráfica de ingresos, últimas ventas e inventario por categoría.
- **Punto de venta**: búsqueda y filtros por categoría, carrito, cantidades, descuento porcentual, cliente, formas de pago (efectivo, tarjeta, transferencia, MSI), cálculo de cambio, ticket imprimible y descuento automático de inventario.
- **Inventario**: alta, edición y eliminación de productos, SKU único, costos, precios, márgenes, stock mínimo, entradas de mercancía, exportación a CSV y filtros por estado.
- **Imágenes de producto:** el formulario de producto permite elegir una foto JPG, PNG o WebP. La imagen se optimiza a 1400 px, se sube al backend y se muestra en inventario, punto de venta, panel y reportes. El producto guarda la ruta `/uploads/...`.
- **Clientes**: directorio, historial de compras, ticket promedio, total comprado y creación de una venta desde la ficha del cliente.
- **Proveedores**: directorio, compras de contado o a crédito, entrada automática de stock, abonos, estado de cuenta, saldo pendiente y vencimientos por proveedor.
- **Movimientos**: bitácora de entradas, ventas, ajustes y cancelaciones, con filtros y ajuste manual de stock.
- **Reportes**: rangos de fechas y atajos (7/30/90 días, mes, todo), ingresos, utilidad, margen, ventas por día, productos más vendidos, categorías, formas de pago, exportación a CSV y detalle de ventas con búsqueda y paginación.
- **Ajustes**: datos de la tienda, IVA, moneda, folio, mensaje del ticket, respaldo JSON, importación, restauración de datos demo y borrado total.
- **Usuarios y roles**: alta, edición y baja de cuentas, PIN de 4 dígitos, roles con permisos por módulo y matriz de acceso visible.

## Dónde se guardan los datos

Todo se guarda en **PostgreSQL** (base `robleco`) a través de la API del backend.

- La WebApp y la APK comparten el mismo estado: los cambios se ven al recargar la otra pantalla.
- El estado operativo vive en `estado_app` y se refleja en tablas relacionales para reportes SQL.
- Las imágenes se guardan como archivos en `server/uploads`; la base solo conserva la ruta.
- El token de sesión se guarda en `sessionStorage` y se pierde al cerrar la pestaña.

### Respaldo

En **Ajustes → Respaldo y datos**:

- **Descargar respaldo**: genera un archivo `.json` con productos, ventas, clientes, proveedores, compras, abonos, movimientos y configuración (no incluye los archivos de imagen).
- **Importar respaldo**: reemplaza los datos actuales por los del archivo.
- **Restaurar datos de ejemplo**: vuelve al catálogo y las ventas de demostración.
- **Borrar todos los datos**: deja el sistema vacío para empezar de cero.

Descarga un respaldo con frecuencia y conserva también la carpeta `server/uploads` para no perder las fotos.

## Consejos de uso

- Los precios capturados **incluyen IVA** (16% por defecto). El ticket desglosa el IVA incluido.
- El folio de venta se incrementa automáticamente; puedes ajustar el siguiente folio en Ajustes.
- Cada venta descuenta stock y genera un movimiento. Cancelar una venta devuelve las piezas al inventario.
- Si editas el stock desde la ficha de un producto, se registra como ajuste en el historial.
- En **Proveedores** puedes registrar compras de contado o a crédito. Las compras a crédito generan un saldo y una fecha de vencimiento; los abonos se aplican a la compra que elijas.
- En el punto de venta puedes presionar `/` para enfocar la búsqueda.
- En la pantalla de acceso puedes elegir usuario con las flechas y capturar el PIN con el teclado numérico.
- Los tickets se imprimen con el diálogo del navegador; permite las ventanas emergentes si no se abre. En la app Android, el ticket se envía al diálogo de impresión del sistema.

## Estructura

```
index.html
README.md
assets/
  css/styles.css
  js/
    config.js       URL de la API para web y APK
    api.js          Cliente HTTP, token y subida de imágenes
    utils.js        Utilidades, formato, modales, toasts y tickets
    db.js           Modelo, reglas de negocio y persistencia
    charts.js       Gráficas SVG (área, barras, dona)
    app.js          Navegación, shell y arranque
    views/
      panel.js
      pos.js
      inventario.js
      clientes.js
      proveedores.js
      movimientos.js
      reportes.js
      ajustes.js
      usuarios.js     Usuarios, PIN y matriz de roles
```

El backend y el esquema PostgreSQL están en `../server/`.

## Datos de ejemplo

La demostración incluye 16 productos, 6 clientes, 5 proveedores y 66 ventas de los últimos 75 días, con 5 productos en stock crítico para probar las alertas. También incluye compras a crédito con abonos y vencimientos para probar las cuentas por pagar. Puedes reemplazarlos por tu información real desde Ajustes o borrando todos los datos.
