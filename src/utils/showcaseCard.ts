import { ThemeConfig } from '../types/theme';
import { getReadableOnColor, tokenToCssRgba, tokenToHexLabel } from './color';
import {
  KeyArtPreviewKind,
  getKeyArt,
  getKeyArtGlow,
  getKeyArtInk,
  getMech,
  renderGarlandPreview,
  renderKeyArtPreview,
} from './keyArt';
import { getPatternHeader, hasActivePattern, renderBgTextureCanvas } from './texture';

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * Generates a 1200x675 high-res PNG showcase card for sharing themes in communities
 * (Telegram, Reddit, GitHub, X) alongside the .zip or .pack file.
 */
export async function generateShowcaseCardBlob(
  config: ThemeConfig,
  wallpaperUrl?: string | null
): Promise<Blob> {
  const W = 1200;
  const H = 675;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas no disponible');

  const c = config.colors;

  // 1. Studio dark canvas backdrop
  ctx.fillStyle = '#0B0C10';
  ctx.fillRect(0, 0, W, H);

  // Soft ambient accent wash on top-left
  const accentGlow = ctx.createRadialGradient(220, 120, 20, 220, 120, 520);
  accentGlow.addColorStop(0, tokenToCssRgba({ hex: c.color_accent.hex, alpha: 24 }));
  accentGlow.addColorStop(1, 'rgba(11, 12, 16, 0)');
  ctx.fillStyle = accentGlow;
  ctx.fillRect(0, 0, W, H);

  // Subtle top hairline
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(48, 48, W - 96, 1);

  // 2. Left editorial column (Theme info + Swatches)
  const leftX = 56;
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 15px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('TEMA PARA PIXELBOARD · GBOARD', leftX, 92);

  // Theme Name
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 40px "Plus Jakarta Sans", system-ui, sans-serif';
  const title = (config.name || 'Mi Tema PixelBoard').slice(0, 24);
  ctx.fillText(title, leftX, 146);

  // Author & specs line
  const specs = [
    config.is_light_theme ? 'Modo Claro' : 'Modo Oscuro',
    config.colors.color_base_bg.alpha < 100
      ? `Translúcido ${config.colors.color_base_bg.alpha}%`
      : 'Sólido 100%',
    config.keyShape === 'rectangular'
      ? 'Rectangular'
      : config.keyShape === 'expressive'
        ? 'Expressive'
        : 'Material 3',
    config.texture.enabled
      ? hasActivePattern(config.texture)
        ? 'Dibujo propio'
        : 'PNG Esmerilado'
      : null,
  ]
    .filter(Boolean)
    .join(' · ');

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '500 16px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(specs, leftX, 182);

  if (config.author?.trim()) {
    ctx.fillStyle = '#5EEAD4';
    ctx.font = '600 15px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(`Diseñado por ${config.author.trim()}`, leftX, 214);
  }

  // Color swatches grid (2x3)
  const swatches: Array<{ label: string; tok: typeof c.color_base_bg }> = [
    { label: 'Base', tok: c.color_base_bg },
    { label: 'Teclas', tok: c.color_key_bg },
    { label: 'Acción', tok: c.color_key_action },
    { label: 'Acento', tok: c.color_accent },
    { label: 'Texto', tok: c.color_text },
    { label: 'Borde', tok: c.color_border },
  ];

  const swStartY = 266;
  const swW = 205;
  const swH = 68;
  const swGap = 14;

  swatches.forEach((sw, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const sx = leftX + col * (swW + swGap);
    const sy = swStartY + row * (swH + swGap);

    roundRect(ctx, sx, sy, swW, swH, 10);
    ctx.fillStyle = '#13161F';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Color chip
    roundRect(ctx, sx + 12, sy + 14, 40, 40, 8);
    ctx.fillStyle = '#1E222E';
    ctx.fill();
    ctx.fillStyle = tokenToCssRgba(sw.tok);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.stroke();

    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 12px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(sw.label, sx + 64, sy + 30);

    ctx.fillStyle = '#F1F5F9';
    ctx.font = '500 13px "JetBrains Mono", monospace';
    ctx.fillText(tokenToHexLabel(sw.tok), sx + 64, sy + 49);
  });

  // Footer credit bottom-left
  ctx.fillStyle = '#64748B';
  ctx.font = '500 14px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('PixelBoard Studio by wrbycker · Tema .zip / .pack', leftX, H - 46);

  // 3. Right column: Phone backdrop + Real Keyboard Vector Render
  const phoneX = 535;
  const phoneY = 76;
  const phoneW = 605;
  const phoneH = 524;

  ctx.save();
  roundRect(ctx, phoneX, phoneY, phoneW, phoneH, 26);
  ctx.clip();

  // Draw wallpaper behind keyboard to showcase real translucency
  const wpImg = await loadImage(wallpaperUrl || './wallpapers/aurora.jpg');
  if (wpImg) {
    const imgRatio = wpImg.width / wpImg.height;
    const boxRatio = phoneW / phoneH;
    let dw = phoneW;
    let dh = phoneH;
    let dx = phoneX;
    let dy = phoneY;
    if (imgRatio > boxRatio) {
      dw = phoneH * imgRatio;
      dx = phoneX - (dw - phoneW) / 2;
    } else {
      dh = phoneW / imgRatio;
      dy = phoneY - (dh - phoneH) / 2;
    }
    ctx.drawImage(wpImg, dx, dy, dw, dh);
  } else {
    const grad = ctx.createLinearGradient(phoneX, phoneY, phoneX + phoneW, phoneY + phoneH);
    grad.addColorStop(0, '#1B2542');
    grad.addColorStop(1, '#0A101E');
    ctx.fillStyle = grad;
    ctx.fillRect(phoneX, phoneY, phoneW, phoneH);
  }

  // Keyboard container positioned at bottom of frame
  const kbY = phoneY + 148;
  const kbH = phoneH - 148;

  const patternHeader = getPatternHeader(config);

  // Con teclas dibujadas, el color de cada fila va en la tecla y no en el fondo.
  const keyArt = getKeyArt(config.texture);
  if (config.texture.enabled && !keyArt) {
    const texCanvas = renderBgTextureCanvas(
      config.texture,
      undefined,
      patternHeader
    );
    // Un dibujo se ajusta al ancho y se alinea abajo, sin deformarse.
    const cropH = hasActivePattern(config.texture)
      ? Math.min(texCanvas.height, (texCanvas.width * kbH) / phoneW)
      : texCanvas.height;
    ctx.drawImage(
      texCanvas,
      0,
      texCanvas.height - cropH,
      texCanvas.width,
      cropH,
      phoneX,
      kbY,
      phoneW,
      kbH
    );
  } else {
    ctx.fillStyle = getMech(config)?.huecos ?? tokenToCssRgba(c.color_base_bg);
    ctx.fillRect(phoneX, kbY, phoneW, kbH);
  }

  // Suggestion bar (seamless with base background unless explicitly two-tone)
  const barH = 48;
  const hasTwoToneHeader =
    !patternHeader &&
    (c.color_bar_bg.hex.toUpperCase() !== c.color_base_bg.hex.toUpperCase() ||
    c.color_bar_bg.alpha !== c.color_base_bg.alpha);
  if (hasTwoToneHeader) {
    ctx.fillStyle = tokenToCssRgba(c.color_bar_bg);
    ctx.fillRect(phoneX, kbY, phoneW, barH);
    ctx.fillStyle = tokenToCssRgba(c.color_border);
    ctx.fillRect(phoneX, kbY + barH - 1, phoneW, 1);
  }

  const garland = renderGarlandPreview(config);
  if (garland) {
    ctx.drawImage(garland, phoneX, kbY, phoneW, barH + 10);
  }

  const headerText = patternHeader?.text ?? tokenToCssRgba(c.color_text);
  const headerSec = patternHeader?.text ?? tokenToCssRgba(c.color_text_sec);
  ctx.fillStyle = headerSec;
  ctx.font = '500 16px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PixelBoard', phoneX + phoneW * 0.25, kbY + 30);
  ctx.fillStyle = headerText;
  ctx.fillText('Studio', phoneX + phoneW * 0.5, kbY + 30);
  ctx.fillStyle = headerSec;
  ctx.fillText('wrbycker', phoneX + phoneW * 0.75, kbY + 30);

  // Keys rendering
  const padX = 14;
  const keyGap = 7;
  const rowGap = 11;
  const keyH = 62;
  const keyR =
    config.keyShape === 'rectangular'
      ? 3
      : config.keyShape === 'expressive'
        ? 18
        : 10;
  const showBorders =
    config.prefer_key_border && config.borderWidth !== '0dp';
  const borderW = showBorders ? Math.max(1, parseFloat(config.borderWidth) || 1) : 0;

  const drawKey = (
    x: number,
    y: number,
    w: number,
    h: number,
    label: string,
    bg: string,
    fg: string,
    kind: KeyArtPreviewKind,
    row: number,
    radius = keyR,
    pressed = false
  ) => {
    const art = renderKeyArtPreview(config, kind, row, pressed);
    if (art) {
      const glow = getKeyArtGlow(config, kind);
      ctx.save();
      if (glow) {
        ctx.shadowColor = glow;
        ctx.shadowBlur = 8;
      }
      ctx.drawImage(art, x, y, w, h);
      ctx.restore();
    } else {
      roundRect(ctx, x, y, w, h, radius);
      ctx.fillStyle = bg;
      ctx.fill();
      if (showBorders && borderW > 0) {
        ctx.strokeStyle = tokenToCssRgba(c.color_border);
        ctx.lineWidth = borderW;
        ctx.stroke();
      }
    }
    ctx.fillStyle = getKeyArtInk(config, kind, row) ?? fg;
    ctx.font = '500 22px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  };

  const innerW = phoneW - padX * 2;
  const row1 = ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'];
  const row2 = ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'ñ'];
  const row3 = ['z', 'x', 'c', 'v', 'b', 'n', 'm'];

  const startY = kbY + barH + 18;
  const w10 = (innerW - keyGap * 9) / 10;

  // Row 1
  row1.forEach((k, i) => {
    const kx = phoneX + padX + i * (w10 + keyGap);
    const isSamplePressed = k === 'e';
    drawKey(
      kx,
      startY,
      w10,
      keyH,
      k,
      isSamplePressed ? tokenToCssRgba(c.color_key_pressed) : tokenToCssRgba(c.color_key_bg),
      tokenToCssRgba(c.color_text),
      'tecla',
      1,
      keyR,
      isSamplePressed
    );
  });

  // Row 2
  const r2Y = startY + keyH + rowGap;
  row2.forEach((k, i) => {
    const kx = phoneX + padX + i * (w10 + keyGap);
    drawKey(kx, r2Y, w10, keyH, k, tokenToCssRgba(c.color_key_bg), tokenToCssRgba(c.color_text), 'tecla', 2);
  });

  // Row 3
  const r3Y = r2Y + keyH + rowGap;
  const sideW = w10 * 1.45;
  const w7Area = innerW - sideW * 2 - keyGap * 2;
  const w7 = (w7Area - keyGap * 6) / 7;
  const actionR = config.keyShape === 'expressive' ? 31 : keyR;

  drawKey(phoneX + padX, r3Y, sideW, keyH, '⇧', tokenToCssRgba(c.color_key_action), tokenToCssRgba(c.color_text), 'mod', 3, actionR);
  row3.forEach((k, i) => {
    const kx = phoneX + padX + sideW + keyGap + i * (w7 + keyGap);
    drawKey(kx, r3Y, w7, keyH, k, tokenToCssRgba(c.color_key_bg), tokenToCssRgba(c.color_text), 'tecla', 3);
  });
  drawKey(
    phoneX + phoneW - padX - sideW,
    r3Y,
    sideW,
    keyH,
    '⌫',
    tokenToCssRgba(c.color_key_action),
    tokenToCssRgba(c.color_text),
    'mod',
    3,
    actionR
  );

  // Row 4
  const r4Y = r3Y + keyH + rowGap;
  const symW = 84;
  const enterW = 90;
  const smallW = 50;
  const spaceW = innerW - symW - enterW - smallW * 2 - keyGap * 4;
  let cx = phoneX + padX;

  drawKey(cx, r4Y, symW, keyH, '?123', tokenToCssRgba(c.color_key_action), tokenToCssRgba(c.color_text), 'mod', 4, actionR);
  cx += symW + keyGap;
  drawKey(cx, r4Y, smallW, keyH, ',', tokenToCssRgba(c.color_key_action), tokenToCssRgba(c.color_text), 'coma', 4);
  cx += smallW + keyGap;
  drawKey(cx, r4Y, spaceW, keyH, keyArt ? '' : 'Español', tokenToCssRgba(c.color_key_bg), tokenToCssRgba(c.color_text_sec), 'espacio', 4);
  cx += spaceW + keyGap;
  drawKey(cx, r4Y, smallW, keyH, '.', tokenToCssRgba(c.color_key_action), tokenToCssRgba(c.color_text), 'coma', 4);
  cx += smallW + keyGap;
  drawKey(
    cx,
    r4Y,
    enterW,
    keyH,
    '↵',
    tokenToCssRgba(c.color_accent),
    getReadableOnColor(c.color_accent.hex),
    'enter',
    4,
    actionR
  );

  ctx.restore();

  // Frame border
  roundRect(ctx, phoneX, phoneY, phoneW, phoneH, 26);
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 2;
  ctx.stroke();

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('No se pudo exportar la tarjeta PNG'));
      },
      'image/png',
      1.0
    );
  });
}
