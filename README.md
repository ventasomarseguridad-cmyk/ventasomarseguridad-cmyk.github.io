# Avicola ERP

Aplicacion web y movil instalable para administrar una granja avicola de gallinas ponedoras.

## Como usar

1. Abre `index.html` en un navegador moderno o publica esta carpeta en cualquier hosting estatico.
2. Pulsa `Datos demo` para cargar informacion de ejemplo.
3. Registra gallinas, produccion, eventos sanitarios, vacunas, medicamentos, alimento y cuidadores.
4. Usa `Exportar CSV` o `Respaldo JSON` para sacar la informacion del dispositivo.

## Instalacion movil

En Android/Chrome: abre la app desde una URL y elige `Instalar app` o `Agregar a pantalla principal`.

En iPhone/Safari: abre la app desde una URL, toca `Compartir` y luego `Agregar a pantalla de inicio`.

## Archivos principales

- `index.html`: aplicacion principal.
- `styles.css`: interfaz responsive para web, tablet y movil.
- `app.js`: logica de negocio, formularios, alertas, graficas y persistencia local.
- `manifest.webmanifest`: configuracion PWA.
- `sw.js`: soporte offline.
- `schema.sql`: diseno de base de datos relacional para una version backend escalable.
