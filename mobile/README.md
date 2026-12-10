# Roble & Co. · Aplicación Android

APK de la aplicación móvil de Roble & Co. Es un contenedor Android (WebView) que carga la WebApp desde el backend PostgreSQL de la red local. La copia empaquetada de la WebApp queda como respaldo visual si el servidor no responde.

## Descarga e instalación

- **APK:** [`RobleCo-1.0.apk`](RobleCo-1.0.apk)
- **Requisitos:** Android 7.0 o superior (API 24), teléfono y computadora en la misma red local.
- Descarga la APK en el teléfono, abre el archivo y permite la instalación desde esta fuente si Android lo solicita.
- Al abrir la app, elige un usuario de demostración y captura su PIN.

> La APK incluida en el repositorio es la versión anterior y todavía apunta a GitHub Pages. Debe recompilarse con el código actualizado para usar `http://192.168.0.115:3000/`.

## Cómo se conecta con la WebApp

1. La app carga `http://192.168.0.115:3000/`, servido por el backend de `server/`.
2. La WebApp usa `http://192.168.0.115:3000/api` para leer y guardar el estado compartido en PostgreSQL.
3. El manifiesto permite tráfico HTTP local (`android:usesCleartextTraffic="true"`).
4. Si el servidor no responde en 6 segundos o hay un error de red, la app activa el **modo sin conexión** y sirve la copia empaquetada de la WebApp. En ese modo no hay datos compartidos ni persistencia: es solo una vista de respaldo.
5. La app expone un puente nativo `AndroidBridge.printTicket()`: cuando la WebApp genera un ticket, Android abre el diálogo de impresión del sistema.

## Datos y respaldo

- Los datos se guardan en PostgreSQL, en la computadora que ejecuta `npm start`; no en el teléfono.
- La APK y el navegador comparten la misma base: una venta capturada en el teléfono aparece en la WebApp al recargar.
- Las fotos de producto se guardan en `server/uploads` y se sirven por HTTP.
- Para respaldar, entra a **Ajustes → Respaldo y datos → Descargar respaldo** y conserva también `server/uploads`.

## Compilar desde el código fuente

Requisitos: JDK 17, Android SDK 34 y Gradle 8.7 (o Android Studio reciente). Antes de compilar, verifica que `192.168.0.115` sea la IP del equipo donde corre el backend; si cambia, actualiza `APP_HOST` en `MainActivity.java` y `config.js`.

```powershell
cd mobile/source
gradle assembleDebug
```

El APK se genera en `mobile/source/app/build/outputs/apk/debug/app-debug.apk`. El proyecto copia automáticamente la carpeta `webapp/` a los assets de la APK antes de compilar.

También puedes abrir `mobile/source` con Android Studio, esperar la sincronización y usar **Build → Build App Bundle(s) / APK(s) → Build APK(s)**.

## Estructura

```
mobile/
├── RobleCo-1.0.apk       APK instalable (build debug)
├── README.md             este documento
└── source/               proyecto Android nativo en Java
    ├── app/src/main/
    │   ├── AndroidManifest.xml
    │   ├── java/com/robleco/app/MainActivity.java
    │   └── res/
    └── ...
```

## Limitaciones

- Es una app contenedora: no es una aplicación nativa con pantallas propias.
- Requiere que el equipo con PostgreSQL y el backend estén encendidos y en la misma red local.
- La URL del backend está fija en esta compilación (`192.168.0.115:3000`); si cambia la IP hay que recompilar.
- La firma es de depuración (debug); para publicar en Google Play haría falta una firma de release.
- La impresión de tickets depende del servicio de impresión de Android.
