<p align="center"><img src="https://raw.githubusercontent.com/jperezg93-cloud/Wrbycker/main/assets/wrbycker-filosofia.svg" alt="wrbycker — Filosofía de creación" width="100%"></p>

---

<p align="center"><img src="./docs/pixelboard-cover.webp" alt="PixelBoard Studio by WrBycker" width="100%"></p>

<p align="center">
  <a href="https://jperezg93-cloud.github.io/Wrbycker---PixelBoard-Theme-Creador/">Abrir Studio</a> ·
  <a href="#inicio-rápido">Inicio rápido</a> ·
  <a href="#english">English</a>
</p>

[Licencia MIT](./LICENSE) · Código abierto

**Diseña temas de teclado, previsualiza colores y transparencias y exporta tus diseños desde el navegador.** Proyecto independiente y gratuito de Jael · WrBycker.

## Inicio rápido

1. Abre [PixelBoard Studio](https://jperezg93-cloud.github.io/Wrbycker---PixelBoard-Theme-Creador/).
2. Elige un preset o carga un fondo propio.
3. Ajusta colores, bordes y transparencia en la vista previa.
4. Exporta el tema y consulta las instrucciones de importación de tu versión del teclado.

## Qué incluye

- Presets y generación de paletas desde un color o imagen.
- Vista previa del teclado y ajustes de forma de teclas.
- Exportación ZIP y colecciones, edición CSS y tarjetas PNG.
- Compartir diseños mediante enlaces.
- PWA y despliegue con GitHub Pages.

La compatibilidad puede variar según la versión y el método de importación del teclado. Conserva una copia de tus temas antes de reemplazarlos.

## English

PixelBoard Studio is an independent, free browser-based keyboard theme editor by WrBycker. Create palettes, preview layouts and transparency, and export themes. Open the [live studio](https://jperezg93-cloud.github.io/Wrbycker---PixelBoard-Theme-Creador/) to get started. Import support depends on your keyboard version.

## Créditos

Proyecto independiente inspirado en el trabajo de Akshay Kadam sobre PixelBoard. Gracias al creador y a la comunidad del teclado. Sin afiliación oficial con Google ni con el creador original.

---


Estudio profesional e instalable (PWA) para diseñar, previsualizar, auditar y exportar temas individuales (`.zip`) y colecciones multi-tema (`.pack`) 100% compatibles con **PixelBoard** y **Gboard** (formato **Rboard v3**), incluyendo soporte completo para **temas translúcidos** y **teclas redondeadas**.

PixelBoard Studio nace de un proyecto que dejó de actualizarse, pero cuya utilidad sigue vigente. Como usuario de este teclado, decidí recuperar aquella idea, desarrollarla y devolverla gratuitamente a la comunidad.

## Cómo importar tus temas en Android (PixelBoard / Gboard)

1. Exporta tu diseño como `.zip` individual o acumula varios en `Mi_Coleccion.pack`.
2. En Android abre **Gboard → Tema → Temas personalizados (`Theme → Custom themes`)**.
3. Importa directamente tu archivo `.zip` o `.pack`, previsualízalo y aplícalo.

## Características principales

- **33 presets listos en 1 clic**: Glass (`Nothing Glass Dark`, `Nothing Glass Light`, `Crystal Light`, `Phantom Minimal`, `Frosted Blur Sim`, `Nordic Frost`), Sólidos (`Pure AMOLED`, `Espresso Matte`), Metálicos, Neón, Pastel (`Sakura Milk`), OS clásicos (iOS, Metro, One UI 7, Nothing Light), Material 3 Expressive, Liquid y colección `wrbycker` (`wrbycker Signature`, `wrbycker Pulse`).
- **Motor Rboard v3 blindado**:
  - Colores hex literales estrictos (`#RRGGBB` para opacos / `#RRGGBBAA` para translúcidos, sin `@def` encadenados).
  - Auto-contraste en `.icon.for-action-key` y `.keytop.pill-shaped > .icon.for-action-key` para que el icono de Enter sea siempre legible incluso con acentos claros.
  - Cobertura de los 23 selectores MD2 obligatorios + selectores avanzados (`.keytop`, `.keytop.dark`, `.keytop.for-action-key:pressed`, `.keytop.for-space-bar`, `.keytop.pill-shaped`, `.popup_v2`, `.track.for-gesture`, `.keyboard-body-area.for-preview`).
  - Soporte nativo de teclas redondeadas (`background_corner_radius`: `8`, `2`, `15` en `style_sheet_md2.css` y `roundedkeys_patch_border.css`).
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

---

![WrBycker · Filosofía de creación. Creamos desde ambos lados de la experiencia. Construimos como desarrolladores, experimentamos como usuarios y perfeccionamos hasta encontrar el equilibrio entre intención, funcionalidad y satisfacción. Una filosofía. Múltiples formas de crear. Created by Jael · WrBycker](docs/firma-wrbycker.svg)
