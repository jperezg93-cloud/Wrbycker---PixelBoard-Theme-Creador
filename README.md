# PixelBoard Studio by wrbycker

Estudio profesional e instalable (PWA) para diseñar, previsualizar, auditar y exportar temas individuales (`.zip`) y colecciones multi-tema (`.pack`) 100% compatibles con **PixelBoard** y **Gboard** (formato **Rboard v3**), incluyendo soporte completo para **temas translúcidos** y **teclas redondeadas**.

PixelBoard Studio nace de un proyecto que dejó de actualizarse, pero cuya utilidad sigue vigente. Como usuario de este teclado, decidí recuperar aquella idea, desarrollarla y devolverla gratuitamente a la comunidad.

**Creado por Jael · WrBycker.**

> «No porque se haga igual, va a ser igual.»

## Cómo importar tus temas en Android (PixelBoard / Gboard)

1. Exporta tu diseño como `.zip` individual o acumula varios en `Mi_Coleccion.pack`.
2. En Android abre **Gboard → Tema → Temas personalizados (`Theme → Custom themes`)**.
3. Importa directamente tu archivo `.zip` o `.pack`, previsualízalo y aplícalo.

## Características principales

- **28 presets listos en 1 clic**: Glass (`Nothing Glass Dark`, `Crystal Light`, `Phantom Minimal`, `Pure AMOLED Glass`, `Frosted Blur Sim`), Sólidos, Metálicos, Neón, Pastel, OS clásicos (iOS, Metro, One UI 7, Nothing Light), Material 3 Expressive, Liquid y `wrbycker Signature`.
- **Motor Rboard v3 blindado**:
  - Colores estrictos ARGB de 8 dígitos (`#AARRGGBB`).
  - Auto-contraste en `.icon.action` y `.label.action` para que el icono de Enter sea siempre legible incluso con acentos claros.
  - Cobertura de los 22 selectores obligatorios + selectores modernos (`.key.action:pressed`, `.label.spacebar`, `.gesture-overlay`, `.header-tab:selected`, `.emoji-category:selected`, `.background.for-preview`).
  - Soporte nativo de teclas redondeadas (`background_corner_radius`: `8dp`, `2dp`, `14dp`).
  - Escalado nativo de textura `bg_texture.png` (`background_image_scale_mode`, `background_image_gravity`, `background_image_tile_mode`).
- **Herramientas para la comunidad (100% offline)**:
  - **Mi fondo + Paleta del fondo (Material You)**: sube tu propio wallpaper al simulador y extrae automáticamente una paleta completa con contraste AA.
  - **Generador rápido desde 1 color**: crea variantes *Auto Glass* o *Auto Sólido* en un clic.
  - **Compartir enlace (`#theme=...`)**: comparte cualquier diseño editable mediante URL sin base de datos.
  - **Tarjeta PNG (1200×675)**: exporta una imagen de presentación lista para Telegram, Reddit, Discord o X.
  - **Autor / firma**: firma opcional incluida en los comentarios CSS y en la tarjeta PNG.
- **PWA + GitHub Pages listo**: rutas relativas (`base: './'`) y workflow automático en `.github/workflows/deploy-pages.yml`.

## Desarrollo local

```bash
npm install
npm run dev
```

## Compilar y desplegar en GitHub Pages

```bash
npm run build
```

Al subir el repositorio a GitHub y activar **Settings → Pages → Source: GitHub Actions**, el workflow incluido compila y publica la PWA automáticamente en HTTPS.
