# Roble & Co. · Proyecto de ventas e inventario

Entrega del **Corte I** para la mueblería Roble & Co.: informe del proyecto, aplicación web y aplicación móvil Android.

## Contenido del repositorio

| Carpeta | Entrega | Acceso |
| --- | --- | --- |
| [`informe/`](informe/) | Informe del Proyecto | [HTML](informe/Informe-Roble-Co.html) · [PDF](informe/Informe-Roble-Co.pdf) |
| [`informe/`](informe/) | Informe complementario de Base de Datos | [HTML](informe/Informe-Base-de-Datos-Roble-Co.html) · [PDF](informe/Informe-Base-de-Datos-Roble-Co.pdf) |
| [`webapp/`](webapp/) | Proyecto WebApps | [Abrir aplicación](webapp/index.html) · [Documentación](webapp/README.md) |
| [`mobile/`](mobile/) | Proyecto Mobile App | [Descargar APK](mobile/RobleCo-1.0.apk) · [Código fuente](mobile/source/) · [Documentación](mobile/README.md) |

## Acceso en línea

- **Página de entrega:** https://luisalfonsoarias0911-arch.github.io/torreja/
- **Informe:** https://luisalfonsoarias0911-arch.github.io/torreja/informe/Informe-Roble-Co.html
- **Informe de base de datos:** https://luisalfonsoarias0911-arch.github.io/torreja/informe/Informe-Base-de-Datos-Roble-Co.html
- **WebApp con PostgreSQL:** http://192.168.0.115:3000/ (requiere `npm start` en el equipo servidor)
- **APK:** [`mobile/RobleCo-1.0.apk`](mobile/RobleCo-1.0.apk) (debe recompilarse para apuntar a la red local)

## Usuarios de demostración

| Usuario | Rol | PIN |
| --- | --- | --- |
| Lucía Herrera | Administrador | `1234` |
| Diego Ramírez | Ventas / Cajero | `1111` |
| Mariana Solís | Almacén | `2222` |
| Rafael Ortega | Gerente | `3333` |

Cambia estos PIN y crea usuarios reales desde **Usuarios y roles** antes de capturar información real.

## Qué incluye

- **WebApp:** panel, punto de venta, inventario, clientes, proveedores, movimientos, reportes, usuarios con roles y ajustes con respaldo JSON.
- **Acceso:** usuario + PIN de 4 dígitos; roles Administrador, Ventas, Almacén y Gerente.
- **Productos con imagen:** cada producto puede tener una foto. La WebApp la optimiza a 1400 px y la sube al backend; en PostgreSQL solo se guarda la ruta del archivo en `server/uploads`.
- **Base compartida:** WebApp y APK leen y escriben el mismo estado en PostgreSQL. Los cambios de una se ven en la otra al recargar.
- **Mobile App:** APK Android que carga la WebApp desde el backend de la red local y conserva una copia empaquetada como respaldo. Incluye impresión de tickets mediante el diálogo de Android.
- **Informe:** 12 secciones y 7 anexos con alcance, arquitectura, modelo de datos, pruebas, riesgos y recomendaciones.
- **Informe de base de datos:** documento complementario con la propuesta relacional (`robleco`) en PostgreSQL, dominios, DDL, independencia de datos y diagnóstico de brechas del prototipo actual.

## Cómo arrancar el sistema

Requisitos: Node.js 20 o superior y PostgreSQL 16 o superior en ejecución.

```powershell
cd server
npm install
$env:PGPASSWORD = "contraseña_del_usuario_postgres"
npm run db:setup
npm start
```

`npm run db:setup` crea el rol `robleco_app`, la base `robleco`, aplica el esquema, carga los datos de ejemplo y guarda la conexión en `server/.env`. Después:

- **WebApp local:** http://127.0.0.1:3000/
- **WebApp en la red local:** http://192.168.0.115:3000/
- **Salud de PostgreSQL:** http://127.0.0.1:3000/api/health

La WebApp también puede abrirse con un servidor estático, pero necesita el backend encendido para iniciar sesión y guardar cambios.

## Arquitectura y datos

- **Backend:** Node.js + Express + `pg`, en `server/`, escucha en `0.0.0.0:3000`.
- **Base de datos:** PostgreSQL, base `robleco`. El estado operativo vive en `estado_app` (JSONB) y se refleja en tablas relacionales (`productos`, `ventas`, `compras`, `movimientos`, etc.) para consultas y reportes SQL.
- **Autenticación:** PIN con bcrypt, sesiones con token en la tabla `sesiones`, roles y auditoría.
- **Imágenes:** se suben a `server/uploads` y se sirven en `/uploads/...`; el producto guarda esa ruta.
- **Cliente:** SPA estática en `webapp/`. El token de sesión se guarda en `sessionStorage`; los datos siempre se leen y guardan contra la API.
- **APK:** contenedor WebView que apunta a `http://192.168.0.115:3000/` y permite tráfico HTTP local (`usesCleartextTraffic`). No usa GitHub Pages ni datos locales como fuente principal.

> La contraseña de PostgreSQL solo se usa al ejecutar `npm run db:setup`; no se guarda en el repositorio. `server/.env` está excluido de Git.

## Seguridad

Los PIN se guardan con hash bcrypt en PostgreSQL y las sesiones expiran. Los permisos se validan en el backend y también se reflejan en la interfaz. Para uso real, cambia los PIN de demostración, protege el equipo y limita el acceso a la red local. Consulta la sección 09 del informe para los riesgos y las recomendaciones.

## Créditos

Proyecto académico desarrollado para Roble & Co. · Diciembre de 2026 · MXN con IVA del 16% incluido.
