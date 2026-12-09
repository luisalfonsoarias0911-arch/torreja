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
- **WebApp:** https://luisalfonsoarias0911-arch.github.io/torreja/webapp/
- **APK:** https://luisalfonsoarias0911-arch.github.io/torreja/mobile/RobleCo-1.0.apk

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
- **Mobile App:** APK Android que carga la WebApp publicada y conserva una copia local para operar sin internet. Incluye impresión de tickets mediante el diálogo de Android.
- **Informe:** 12 secciones y 7 anexos con alcance, arquitectura, modelo de datos, pruebas, riesgos y recomendaciones.
- **Informe de base de datos:** documento complementario con la propuesta relacional (`robleco`) en PostgreSQL, dominios, DDL, independencia de datos y diagnóstico de brechas del prototipo actual.

## Cómo abrir la WebApp localmente

La WebApp funciona con doble clic en `webapp/index.html` o mediante un servidor estático:

```powershell
cd webapp
python -m http.server 4173
```

Luego abre `http://localhost:4173/`.

## Arquitectura y datos

La WebApp es una SPA estática de HTML, CSS y JavaScript, sin framework ni compilación. Guarda todo el estado en `localStorage` bajo la clave `robleco_erp_v1`.

La APK es un contenedor WebView de la misma aplicación. Carga la versión publicada en GitHub Pages y, si no hay conexión, sirve la copia empaquetada. **No existe un backend compartido:** los datos de la APK viven en el dispositivo y no se sincronizan con el navegador de otro equipo. Para respaldar, usa **Ajustes → Respaldo y datos → Descargar respaldo**.

## Seguridad

Los PIN se guardan en texto plano dentro del almacenamiento local y los permisos se validan en el cliente. Es un control operativo para separar responsabilidades y evitar cambios accidentales, **no una autenticación robusta**. Consulta la sección 09 del informe para los riesgos y las recomendaciones.

## Créditos

Proyecto académico desarrollado para Roble & Co. · Diciembre de 2026 · MXN con IVA del 16% incluido.
