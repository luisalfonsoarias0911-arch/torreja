# Roble & Co. · Aplicación Android

APK de la aplicación móvil de Roble & Co. Es un contenedor Android (WebView) que carga la misma WebApp publicada en GitHub Pages. Si el equipo no tiene internet, usa automáticamente una copia local empaquetada dentro de la APK.

## Descarga e instalación

- **APK:** [`RobleCo-1.0.apk`](RobleCo-1.0.apk)
- **Requisitos:** Android 7.0 o superior (API 24).
- Descarga la APK en el teléfono, abre el archivo y permite la instalación desde esta fuente si Android lo solicita.
- Al abrir la app, elige un usuario de demostración y captura su PIN.

## Cómo se conecta con la WebApp

1. La app intenta cargar `https://luisalfonsoarias0911-arch.github.io/torreja/webapp/`.
2. Si la red falla, la página responde con error o tarda más de 6 segundos, la app activa el **modo sin conexión** y sirve la copia local de la WebApp desde los recursos de la APK.
3. En ambos modos se conserva el mismo origen HTTPS, por lo que el almacenamiento local (`localStorage`) y los datos son los mismos.
4. La app expone un puente nativo `AndroidBridge.printTicket()`: cuando la WebApp genera un ticket, Android abre el diálogo de impresión del sistema.

## Datos y respaldo

- Los datos se guardan en el `localStorage` del WebView, con la misma clave `robleco_erp_v1` de la versión web.
- La APK **no comparte una base de datos con el navegador de otro equipo**: cada dispositivo conserva sus propios datos.
- Para respaldar, entra a **Ajustes → Respaldo y datos → Descargar respaldo**.
- La app no incluye facturación fiscal ni sincronización multiusuario.

## Compilar desde el código fuente

Requisitos: JDK 17, Android SDK 34 y Gradle 8.7 (o Android Studio reciente).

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
- No hay backend compartido ni sincronización entre dispositivos.
- La firma es de depuración (debug); para publicar en Google Play haría falta una firma de release.
- La impresión de tickets depende del servicio de impresión de Android.
