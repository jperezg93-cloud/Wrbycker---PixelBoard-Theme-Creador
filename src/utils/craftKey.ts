import { ThemeColors, ThemePatternConfig, ThemePatternId } from '../types/theme';
import { hexToRgb, normalizeHex6 } from './color';

/**
 * Artesanías: Barro negro de Oaxaca, Chaquira huichola, Alebrijes y Maicitos. Cada
 * tecla es una figura con imagen propia y lo de afuera queda transparente, así que el
 * fondo se ve entre teclas. Gboard enseña ese fondo completo en su menú de accesos:
 * por eso ninguno depende de dónde caiga cada fila. Medidas en px de un Moto G85 con
 * Gboard a 1080 px.
 *
 * Shift, borrar, ?123, coma y punto comparten `mod`: una figura central y una pieza a
 * cada lado, separadas. En la coma y el punto el recorte cae en esa separación.
 */
type Ctx = CanvasRenderingContext2D;
type Kind = 'tecla' | 'mod' | 'espacio' | 'enter';
export type CraftPreviewKind = Kind | 'coma';
export type CraftId = 'barrooaxaca' | 'chaquira' | 'alebrijes' | 'maicitos';

const TAU = Math.PI * 2;

interface Paint {
  key: string;
  pressed: string;
  mod: string;
  enter: string;
  base: string;
  inks: string[];
}

interface Craft {
  inks: number;
  /** Dibuja una tecla centrada en (0, 0). */
  key: (ctx: Ctx, kind: Kind, pressed: boolean, p: Paint) => void;
  /** Fondo de 1080x1080: barra de sugerencias (308 a 433) y lo que enseñan los menús. */
  backdrop: (ctx: Ctx, inks: string[]) => void;
  /** Color liso de la barra de navegación. */
  nav: (inks: string[]) => string;
}

/**
 * `tecla` y `mod` salen a tamaño nativo, centradas y recortadas a la tecla. Miden más
 * que cualquier tecla (238x168 en el teclado numérico) para tapar todo su hueco.
 */
const IMAGES: Record<Kind, [number, number]> = {
  tecla: [260, 216],
  mod: [153, 216],
  espacio: [408, 216],
  enter: [153, 133],
};

function mix(a: string, b: string, t: number): string {
  const x = hexToRgb(a);
  const y = hexToRgb(b);
  const part = (u: number, v: number) =>
    Math.round(u + (v - u) * t)
      .toString(16)
      .padStart(2, '0');
  return `#${part(x.r, y.r)}${part(x.g, y.g)}${part(x.b, y.b)}`.toUpperCase();
}
const lighter = (c: string, t: number) => mix(c, '#FFFFFF', t);
const darker = (c: string, t: number) => mix(c, '#000000', t);

function alpha(hex: string, a: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

function dot(ctx: Ctx, x: number, y: number, r: number, color: string, ry = r): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, r, ry, 0, 0, TAU);
  ctx.fill();
}

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const path = new Path2D();
  path.roundRect(x, y, w, h, r);
  return path;
}

/** Puntos a la misma distancia sobre un rectángulo redondeado, con su dirección normal. */
function alongBox(
  a: number,
  b: number,
  r: number,
  step: number,
  draw: (x: number, y: number, angle: number, index: number) => void
): void {
  const sides = [2 * (a - r), 2 * (b - r)];
  const arc = (Math.PI / 2) * r;
  const total = 2 * (sides[0] + sides[1]) + 4 * arc;
  // Múltiplo de 4 para que las cuatro esquinas salgan iguales.
  const n = Math.max(8, Math.round(total / step / 4) * 4);
  for (let i = 0; i < n; i++) {
    let d = (sides[0] / 2 + (i * total) / n) % total;
    let angle = -Math.PI / 2;
    let x = -(a - r);
    let y = -b;
    for (let side = 0; side < 4; side++) {
      const length = sides[side % 2];
      const ux = -Math.sin(angle);
      const uy = Math.cos(angle);
      if (d <= length) {
        draw(x + ux * d, y + uy * d, angle, i);
        break;
      }
      d -= length;
      const cx = x + ux * length - Math.cos(angle) * r;
      const cy = y + uy * length - Math.sin(angle) * r;
      if (d <= arc) {
        const turn = angle + d / r;
        draw(cx + Math.cos(turn) * r, cy + Math.sin(turn) * r, turn, i);
        break;
      }
      d -= arc;
      angle += Math.PI / 2;
      x = cx + Math.cos(angle) * r;
      y = cy + Math.sin(angle) * r;
    }
  }
}

// === Barro negro de Oaxaca ==================================================
// Barro bruñido: cuerpo con brillo metálico y una orilla de pétalos calados.

function petal(ctx: Ctx, x: number, y: number, angle: number, rx: number, ry: number, c: string[]): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  // El filo claro queda abajo del hueco, como en una incisión con luz de arriba.
  ctx.save();
  ctx.rotate(-angle);
  ctx.translate(0.5, 1.1);
  ctx.rotate(angle);
  dot(ctx, 0, 0, rx, c[1], ry);
  ctx.restore();
  dot(ctx, 0, 0, rx, c[0], ry);
  ctx.restore();
}

function carvedFlower(ctx: Ctx, x: number, y: number, r: number, c: string[]): void {
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8;
    petal(ctx, x + Math.cos(a) * r * 0.64, y + Math.sin(a) * r * 0.64, a, r * 0.33, r * 0.16, c);
  }
  petal(ctx, x, y, 0, r * 0.16, r * 0.16, c);
}

function clay(ctx: Ctx, w: number, h: number, r: number, color: string, inks: string[], low: boolean): void {
  const body = rounded(-w / 2, -h / 2, w, h, r);
  const fill = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  fill.addColorStop(0, lighter(color, low ? 0.02 : 0.2));
  fill.addColorStop(0.32, color);
  fill.addColorStop(0.78, darker(color, 0.2));
  fill.addColorStop(1, darker(color, low ? 0.2 : 0.5));
  ctx.fillStyle = fill;
  ctx.fill(body);
  ctx.save();
  ctx.clip(body);
  // Bruñido: reflejo ancho arriba y uno delgado abajo.
  const shine = ctx.createRadialGradient(-w * 0.2, -h * 0.62, 4, -w * 0.2, -h * 0.62, h * 0.72);
  shine.addColorStop(0, alpha(inks[2], low ? 0.25 : 0.62));
  shine.addColorStop(0.55, alpha(inks[2], low ? 0.05 : 0.16));
  shine.addColorStop(1, alpha(inks[2], 0));
  ctx.fillStyle = shine;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.strokeStyle = alpha(inks[2], 0.55);
  ctx.lineWidth = 2;
  ctx.stroke(body);
  ctx.restore();
}

const barro: Craft = {
  inks: 3,
  nav: ([base]) => base,
  key(ctx, kind, pressed, p) {
    const color =
      kind === 'enter' ? (pressed ? darker(p.enter, 0.18) : p.enter) : pressed ? p.pressed : kind === 'mod' ? p.mod : p.key;
    const groove = [p.base, kind === 'enter' ? lighter(p.enter, 0.6) : p.inks[2]];
    const [w, h, r] =
      kind === 'tecla' ? [93, 106, 27] : kind === 'mod' ? [97, 106, 27] : kind === 'enter' ? [142, 106, 30] : [396, 106, 34];
    clay(ctx, w, h, r, color, p.inks, pressed);
    alongBox(w / 2 - 7.5, h / 2 - 7.5, r - 7.5, 11.5, (x, y, angle) => {
      // «?123» ocupa todo el ancho: ahí la orilla se abre.
      if (kind === 'mod' && Math.abs(x) > w / 2 - 12 && Math.abs(y) < 22) return;
      petal(ctx, x, y, angle, 4.2, 2.3, groove);
    });
    if (kind === 'mod') {
      for (const s of [-1, 1]) {
        ctx.save();
        ctx.translate(s * 60, 0);
        clay(ctx, 10.5, 96, 5, color, p.inks, pressed);
        for (let i = -3; i <= 3; i++) petal(ctx, 0, i * 12.5, Math.PI / 2, 3.6, 2, groove);
        ctx.restore();
      }
    }
    if (kind === 'espacio') {
      for (let i = 0; i < 5; i++) carvedFlower(ctx, (i - 2) * 72, 0, 25, groove);
      for (let i = 0; i < 6; i++) petal(ctx, (i - 2.5) * 72, 0, Math.PI / 2, 12, 3.4, groove);
    }
  },
  backdrop(ctx, [base, relief, shine]) {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 1080, 1080);
    // Casi negro sobre negro: entre teclas no se nota y en los menús da textura.
    const faint = [mix(base, relief, 0.34), mix(base, relief, 0.5)];
    for (let row = 0; row < 6; row++) {
      for (let col = 0; col <= 10; col++) {
        const x = col * 108 + (row % 2) * 54;
        carvedFlower(ctx, x, 490 + row * 112, 34, faint);
      }
    }
    const band = ctx.createLinearGradient(0, 300, 0, 420);
    const clayTop = mix(relief, shine, 0.3);
    const clayLow = mix(relief, shine, 0.12);
    band.addColorStop(0, clayTop);
    band.addColorStop(1, clayLow);
    ctx.fillStyle = band;
    ctx.fillRect(0, 300, 1080, 108);
    for (let i = 0; i < 20; i++) dot(ctx, 54 * i + 27, 407, 27, clayLow, 17);
    const cutout = [base, mix(relief, shine, 0.85)];
    // Detrás de las sugerencias, las flores van más suaves.
    const soft = [mix(clayLow, base, 0.3), mix(clayLow, shine, 0.16)];
    for (let i = 0; i <= 10; i += 2) {
      carvedFlower(ctx, i * 108, 356, 35, i === 4 || i === 6 ? soft : cutout);
    }
    for (let i = 0; i < 10; i++) {
      petal(ctx, 54 + i * 108, 356, Math.PI / 2, 13, 4, i > 2 && i < 7 ? soft : cutout);
    }
    for (let i = 0; i < 20; i++) {
      petal(ctx, 54 * i + 27, 410, Math.PI / 2, 7, 4, cutout);
      petal(ctx, 54 * i + 13, 404, 0.9, 5, 2.6, cutout);
      petal(ctx, 54 * i + 41, 404, -0.9, 5, 2.6, cutout);
    }
  },
};

// === Chaquira huichola ======================================================
// Cuentas de vidrio pegadas una por una, con grecas de colores en la orilla.

const beadCache = new Map<string, HTMLCanvasElement>();

function bead(ctx: Ctx, x: number, y: number, size: number, color: string): void {
  const k = 4;
  const px = Math.ceil(size * k);
  const id = `${color} ${px}`;
  let sprite = beadCache.get(id);
  if (!sprite) {
    sprite = document.createElement('canvas');
    sprite.width = sprite.height = px;
    const s = sprite.getContext('2d');
    if (!s) return;
    const r = px / 2;
    const glass = s.createRadialGradient(r * 0.72, r * 0.62, r * 0.08, r, r, r);
    glass.addColorStop(0, lighter(color, 0.5));
    glass.addColorStop(0.35, lighter(color, 0.08));
    glass.addColorStop(0.75, color);
    glass.addColorStop(1, darker(color, 0.45));
    dot(s, r, r, r * 0.97, color);
    s.fillStyle = glass;
    s.beginPath();
    s.arc(r, r, r * 0.97, 0, TAU);
    s.fill();
    dot(s, r, r * 1.06, r * 0.2, darker(color, 0.5));
    if (beadCache.size > 120) beadCache.clear();
    beadCache.set(id, sprite);
  }
  ctx.drawImage(sprite, x - size / 2, y - size / 2, size, size);
}

function beadwork(
  ctx: Ctx,
  nx: number,
  ny: number,
  pitch: number,
  ground: string,
  color: (u: number, v: number, edge: number, i: number, j: number) => string
): void {
  const w = nx * pitch;
  const h = ny * pitch;
  ctx.fillStyle = ground;
  ctx.fill(rounded(-w / 2 - 1, -h / 2 - 1, w + 2, h + 2, 5));
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const u = Math.floor(Math.abs(i - (nx - 1) / 2));
      const v = Math.floor(Math.abs(j - (ny - 1) / 2));
      const edge = Math.min(i, nx - 1 - i, j, ny - 1 - j);
      bead(ctx, (i - (nx - 1) / 2) * pitch, (j - (ny - 1) / 2) * pitch, pitch, color(u, v, edge, i, j));
    }
  }
}

const chaquira: Craft = {
  inks: 7,
  nav: ([base]) => base,
  key(ctx, kind, pressed, p) {
    const [, red, yellow, aqua, orange, green, white] = p.inks;
    const ground = darker(p.base, 0.5);
    const border = [red, yellow, aqua, yellow];
    if (kind === 'espacio') {
      const rings = [white, red, orange, yellow, green, aqua, p.key];
      beadwork(ctx, 47, 12, 8.42, ground, (u, v, edge) => {
        if (edge === 0) return border[(u + v) % 4];
        const d = Math.abs(((u + 6) % 12) - 6) + v;
        return pressed && d > 4 ? p.pressed : rings[Math.min(d, 6)];
      });
      return;
    }
    if (kind === 'enter') {
      const fill = pressed ? darker(p.enter, 0.25) : p.enter;
      beadwork(ctx, 17, 12, 8.4, ground, (u, v, edge) => {
        if (edge === 0) return [yellow, white, aqua, white][(u + v) % 4];
        return edge === 1 && u + v >= 11 ? yellow : fill;
      });
      return;
    }
    const inside = pressed ? p.pressed : kind === 'mod' ? p.mod : p.key;
    beadwork(ctx, 11, 12, kind === 'mod' ? 8.6 : 8.4, ground, (u, v, edge) => {
      // «?123» ocupa todo el ancho: ahí la greca se abre.
      if (kind === 'mod' && edge === 0 && u === 5 && v < 3) return inside;
      if (edge === 0) return u + v >= 10 ? white : border[(u + v) % 4];
      const corner = u + v;
      if (corner >= 8) return orange;
      if (corner === 7) return green;
      return inside;
    });
    if (kind === 'mod') {
      for (const s of [-1, 1]) {
        ctx.fillStyle = ground;
        ctx.fill(rounded(s * 60 - 5, -47, 10, 94, 5));
        for (let j = 0; j < 11; j++) bead(ctx, s * 60, (j - 5) * 8.4, 8.6, border[Math.abs(j - 5) % 4]);
      }
    }
  },
  backdrop(ctx, [base, red, yellow, aqua, orange, green, white]) {
    ctx.fillStyle = darker(base, 0.5);
    ctx.fillRect(0, 0, 1080, 1080);
    const pitch = 9;
    const rings = [white, red, orange, yellow, green];
    // Filas de la barra: 34 (y 310) a 46 (y 418).
    for (let j = 32; j < 120; j++) {
      for (let i = 0; i < 120; i++) {
        let color = base;
        if (j === 34 || j === 46) color = [red, yellow, aqua, yellow][Math.abs(i - 60) % 4];
        else if (j === 45 && Math.abs(i - 60) % 4 === 0) color = orange;
        else if (j === 47) color = Math.abs(i - 60) % 4 === 0 ? red : base;
        else if (j > 34 && j < 46) {
          // Flores de peyote entre los iconos, que caen en múltiplos impares de 12 cuentas.
          const d = Math.abs(((i + 12) % 24) - 12) + Math.abs(j - 40);
          const near = Math.abs(((i + 12) % 24) - 12) * Math.abs(j - 40);
          const ground = mix(base, aqua, 0.1);
          // Detrás de las sugerencias, las flores van más suaves.
          const behind = Math.abs(i - 60) < 18;
          color = d <= 4 && near !== 4 ? mix(rings[d], ground, behind ? 0.72 : 0) : ground;
        }
        bead(ctx, (i + 0.5) * pitch, (j + 0.5) * pitch, pitch, color);
      }
    }
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 1080, 308);
    // Gboard toma de aquí el color de las esquinas y de los botones redondos.
    ctx.fillRect(559, 559, 7, 7);
  },
};

// === Alebrijes ==============================================================
// Criaturas de colores: la tecla es una máscara con orejas y el pelaje es el fondo.

/** Cabeza con dos orejas; `w` es el ancho. */
function creature(w: number): Path2D {
  const a = w / 2;
  const path = new Path2D();
  path.moveTo(-a + 4, -50);
  path.quadraticCurveTo(-a + 20, -49, -a + 31, -40);
  path.quadraticCurveTo(0, -44, a - 31, -40);
  path.quadraticCurveTo(a - 20, -49, a - 4, -50);
  path.quadraticCurveTo(a + 1, -34, a, -14);
  path.lineTo(a, 18);
  path.quadraticCurveTo(a, 51, a - 32, 51);
  path.lineTo(-a + 32, 51);
  path.quadraticCurveTo(-a, 51, -a, 18);
  path.lineTo(-a, -14);
  path.quadraticCurveTo(-a - 1, -34, -a + 4, -50);
  path.closePath();
  return path;
}

/** Víbora: cola a la izquierda y cabeza a la derecha. */
function serpent(): Path2D {
  const path = new Path2D();
  path.moveTo(-198, 10);
  path.bezierCurveTo(-180, -30, -150, -50, -100, -50);
  path.lineTo(140, -50);
  path.bezierCurveTo(185, -50, 198, -25, 198, 0);
  path.bezierCurveTo(198, 25, 185, 50, 140, 50);
  path.lineTo(-100, 50);
  path.bezierCurveTo(-150, 50, -165, 20, -198, 10);
  path.closePath();
  return path;
}

const alebrije: Craft = {
  inks: 8,
  nav: (inks) => darker(inks[4], 0.62),
  key(ctx, kind, pressed, p) {
    const cream = p.inks[6];
    const { width, height } = ctx.canvas;
    const body = kind === 'espacio' ? serpent() : creature(kind === 'mod' ? 97 : kind === 'enter' ? 142 : 93);
    ctx.fillStyle = p.base;
    ctx.fillRect(-width / 2 - 1, -height / 2 - 1, width + 2, height + 2);
    const open = (path: Path2D) => {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = '#000000';
      ctx.fill(path);
      ctx.globalCompositeOperation = 'source-over';
    };
    if (kind === 'enter') {
      const fill = pressed ? darker(p.enter, 0.2) : p.enter;
      ctx.fillStyle = fill;
      ctx.fill(body);
      ctx.save();
      ctx.clip(body);
      alongBox(62, 42, 24, 14, (x, y, _a, i) => {
        dot(ctx, x, y + 3, 5, p.inks[i % 2 ? 2 : 4]);
        dot(ctx, x, y + 3, 2.2, cream);
      });
      ctx.restore();
      return;
    }
    open(body);
    if (kind === 'espacio') {
      ctx.save();
      ctx.clip(body);
      ctx.strokeStyle = alpha(p.base, 0.85);
      ctx.lineWidth = 2.6;
      for (let row = 0; row < 5; row++) {
        for (let col = 0; col < 13; col++) {
          const x = -190 + col * 25 + (row % 2) * 12.5;
          const y = -50 + row * 25;
          if (x > 112) continue;
          ctx.beginPath();
          ctx.arc(x - 6, y, 14.5, -Math.PI / 2, Math.PI / 2);
          ctx.stroke();
          dot(ctx, x - 1, y, 2.4, cream);
        }
      }
      if (pressed) {
        ctx.fillStyle = alpha(p.base, 0.4);
        ctx.fillRect(-200, -52, 400, 104);
      }
      ctx.restore();
      // Collar y cara.
      for (let i = -4; i <= 4; i++) dot(ctx, 124 - Math.abs(i) * 0.8, i * 11, 3.4, cream);
      for (const s of [-1, 1]) {
        dot(ctx, 158, s * 21, 12.5, p.base);
        dot(ctx, 158, s * 21, 10.5, cream);
        dot(ctx, 161, s * 21, pressed ? 2.5 : 5.5, p.base);
        dot(ctx, 190, s * 5, 2, p.base);
      }
      return;
    }
    const fill = pressed ? p.pressed : kind === 'mod' ? p.mod : p.key;
    ctx.save();
    ctx.clip(body);
    // Cara lisa detrás de la letra, con puntos de pincel en la orilla.
    const face = new Path2D();
    const [fx, fy, power] = kind === 'mod' ? [53, 41.5, 3.4] : [35, 39, 2.9];
    for (let i = 0; i < 96; i++) {
      const a = (i / 96) * TAU;
      const soft = (v: number) => Math.sign(v) * Math.abs(v) ** (2 / power);
      face.lineTo(fx * soft(Math.cos(a)), 2.5 + fy * soft(Math.sin(a)));
    }
    ctx.fillStyle = fill;
    ctx.fill(face);
    alongBox((kind === 'mod' ? 97 : 93) / 2 - 4.6, 43.5, 27, 9.6, (x, y) => {
      if (kind === 'mod' && Math.abs(x) > 40 && Math.abs(y) < 22) return;
      dot(ctx, x, y + 3, 1.9, cream);
    });
    for (const s of [-1, 1]) dot(ctx, s * ((kind === 'mod' ? 97 : 93) / 2 - 13), -41, 2.6, p.base, 3.4);
    ctx.restore();
    if (kind === 'mod') {
      // Alas de plumas.
      for (const s of [-1, 1]) {
        for (let i = 0; i < 4; i++) {
          const y = -31 + i * 21;
          const feather = new Path2D();
          feather.ellipse(s * 60, y, 5.6, 12, s * 0.16, 0, TAU);
          open(feather);
          dot(ctx, s * 60, y + 3, 1.8, cream);
        }
      }
    }
  },
  backdrop(ctx, inks) {
    const cream = inks[6];
    const ground = inks[7];
    const coat = () => {
      ctx.save();
      ctx.translate(540, 540);
      ctx.rotate(-0.42);
      const step = 66;
      const wave = (k: number, x: number) => k * step + 15 * Math.sin(x / 74 + k * 1.7);
      for (let k = -14; k < 14; k++) {
        const fur = inks[(k + 42) % 6];
        const mark = inks[(k + 42 + 2) % 6];
        ctx.fillStyle = fur;
        ctx.beginPath();
        for (let x = -820; x <= 820; x += 12) ctx.lineTo(x, wave(k, x));
        for (let x = 820; x >= -820; x -= 12) ctx.lineTo(x, wave(k + 1, x) + 1);
        ctx.fill();
        const type = (k + 42) % 4;
        for (let x = -810, i = 0; x <= 810; x += 27, i++) {
          const y = (wave(k, x) + wave(k + 1, x)) / 2;
          if (type === 0) {
            dot(ctx, x, y, 8.5, mark);
            dot(ctx, x, y, 3.6, cream);
          } else if (type === 1) {
            ctx.strokeStyle = mark;
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(x - 7, y - 13);
            ctx.lineTo(x + 5, y);
            ctx.lineTo(x - 7, y + 13);
            ctx.stroke();
          } else if (type === 2) {
            dot(ctx, x, y - 9, 4, mark);
            dot(ctx, x + 13, y + 9, 4, mark);
          } else {
            dot(ctx, x, y, 5, mark, 14);
            dot(ctx, x + 13, y, 2.4, cream);
          }
        }
      }
      for (let k = -14; k <= 14; k++) {
        for (let x = -810; x <= 810; x += 12) dot(ctx, x, wave(k, x), 2.7, cream);
      }
      ctx.restore();
    };
    coat();
    const night = darker(inks[4], 0.62);
    ctx.fillStyle = alpha(night, 0.72);
    ctx.fillRect(0, 300, 1080, 133);
    ctx.fillStyle = night;
    ctx.fillRect(0, 0, 1080, 316);
    for (let i = 0; i < 40; i++) dot(ctx, 13.5 + i * 27, 319, 4.5, inks[i % 6]);
    // Remate de púas, como el lomo de una criatura.
    for (let i = 0; i < 30; i++) {
      const x = i * 36;
      ctx.fillStyle = inks[i % 6];
      ctx.beginPath();
      ctx.moveTo(x, 404);
      ctx.lineTo(x + 36, 404);
      ctx.quadraticCurveTo(x + 24, 412, x + 18, 427);
      ctx.quadraticCurveTo(x + 12, 412, x, 404);
      ctx.fill();
      dot(ctx, x + 18, 410, 2.6, cream);
    }
    // Orilla lisa alrededor de las teclas: solo ahí se vería el pelaje suelto.
    ctx.fillStyle = ground;
    ctx.fillRect(0, 431, 1080, 11);
    ctx.fillRect(0, 433, 33, 647);
    ctx.fillRect(1048, 433, 32, 647);
    ctx.fillRect(0, 1069, 1080, 11);
    // Gboard toma de aquí el color de las esquinas y de los botones redondos.
    ctx.fillStyle = night;
    ctx.fillRect(558, 559, 9, 6);
  },
};

// === Maicitos ===============================================================
// Granos de maíz con cara. Al pulsarlos revientan en palomita.

function kernel(w: number, h: number): Path2D {
  const a = w / 2;
  const b = h / 2;
  const path = new Path2D();
  path.moveTo(0, -b);
  path.bezierCurveTo(a * 0.75, -b, a, -b * 0.72, a, -b * 0.2);
  path.bezierCurveTo(a, b * 0.4, a * 0.84, b, a * 0.46, b);
  path.quadraticCurveTo(0, b * 0.9, -a * 0.46, b);
  path.bezierCurveTo(-a * 0.84, b, -a, b * 0.4, -a, -b * 0.2);
  path.bezierCurveTo(-a, -b * 0.72, -a * 0.75, -b, 0, -b);
  path.closePath();
  return path;
}

function corn(ctx: Ctx, path: Path2D, w: number, h: number, color: string, outline: string, line = 3): void {
  const fill = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  fill.addColorStop(0, lighter(color, 0.3));
  fill.addColorStop(0.4, color);
  fill.addColorStop(1, mix(color, outline, 0.16));
  ctx.fillStyle = fill;
  ctx.fill(path);
  ctx.strokeStyle = outline;
  ctx.lineWidth = line;
  ctx.stroke(path);
  // Brillo.
  ctx.save();
  ctx.translate(-w * 0.35, -h * 0.14);
  ctx.rotate(0.12);
  dot(ctx, 0, 0, w * 0.032, alpha('#FFFFFF', 0.85), h * 0.11);
  ctx.restore();
}

type Mood = 'feliz' | 'dormido' | 'bravo' | 'susto';

function face(ctx: Ctx, y: number, gap: number, mood: Mood, outline: string, cheek: string, k = 1): void {
  for (const s of [-1, 1]) {
    const x = s * gap;
    if (mood !== 'susto') dot(ctx, x + s * 12 * k, y + 5 * k, 4.6 * k, alpha(cheek, 0.8), 3 * k);
    if (mood === 'dormido') {
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.6 * k;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(x, y + 2 * k, 5 * k, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      continue;
    }
    dot(ctx, x, y, 6.6 * k, outline);
    dot(ctx, x, y, 5.2 * k, '#FFFFFF');
    const r = mood === 'susto' ? 1.9 : 3.1;
    // Bizcos: cada ojo mira un poco hacia la letra.
    dot(ctx, x - s * (mood === 'susto' ? 0 : 1) * k, y + (mood === 'susto' ? 0 : 1.2) * k, r * k, outline);
    if (mood === 'bravo') {
      ctx.strokeStyle = outline;
      ctx.lineWidth = 3.2 * k;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x + s * 7 * k, y - 8 * k);
      ctx.lineTo(x - s * 5 * k, y - 4 * k);
      ctx.stroke();
    }
  }
}

function popcorn(ctx: Ctx, w: number, h: number, outline: string): void {
  const puffs: Array<[number, number, number]> = [
    [-0.27, -0.26, 0.24], [0.02, -0.31, 0.25], [0.29, -0.23, 0.23], [-0.34, 0.04, 0.2],
    [0.35, 0.06, 0.2], [-0.22, 0.28, 0.24], [0.07, 0.31, 0.23], [0.29, 0.28, 0.21],
  ];
  const all = (grow: number, color: string) => {
    for (const [x, y, r] of puffs) dot(ctx, x * w, y * h, r * w + grow, color);
    dot(ctx, 0, 0, w * 0.36 + grow, color);
  };
  all(1.5, outline);
  all(-1.5, '#FFF9E8');
  for (const [x, y, r] of puffs) dot(ctx, x * w * 1.05, y * h * 1.05 + 3, r * w * 0.55, alpha('#F4D58A', 0.3));
  dot(ctx, 0, 0, w * 0.34, alpha('#FFF9E8', 0.9));
}

function leaf(ctx: Ctx, x: number, y: number, angle: number, length: number, width: number, color: string, vein: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(length * 0.4, -width, length, 0);
  ctx.quadraticCurveTo(length * 0.4, width, 0, 0);
  ctx.fill();
  ctx.strokeStyle = vein;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(length * 0.08, 0);
  ctx.lineTo(length * 0.86, 0);
  ctx.stroke();
  ctx.restore();
}

const maicito: Craft = {
  inks: 5,
  nav: ([husk]) => husk,
  key(ctx, kind, pressed, p) {
    const [, , leafColor, outline, cheek] = p.inks;
    if (kind === 'tecla' || kind === 'mod') {
      const w = kind === 'mod' ? 96 : 92;
      if (kind === 'mod') {
        for (const s of [-1, 1]) {
          ctx.save();
          ctx.translate(s * 60, 46);
          leaf(ctx, 0, 0, -Math.PI / 2, 92, 9.5, leafColor, darker(leafColor, 0.35));
          ctx.restore();
        }
      }
      if (pressed) {
        popcorn(ctx, w, 104, outline);
      } else {
        corn(ctx, kernel(w, 105), w, 105, kind === 'mod' ? p.mod : p.key, outline);
      }
      // En las letras los ojos van separados: en medio cae la virgulilla de la Ñ.
      const mood = pressed ? 'susto' : kind === 'mod' ? 'dormido' : 'feliz';
      if (kind === 'mod') face(ctx, -36, 12, mood, outline, cheek);
      else face(ctx, -38, 23, mood, outline, cheek, 0.9);
      return;
    }
    if (kind === 'enter') {
      const body = rounded(-70, -52, 140, 104, 42);
      corn(ctx, body, 140, 104, pressed ? darker(p.enter, 0.2) : p.enter, outline);
      face(ctx, -33, 15, pressed ? 'susto' : 'bravo', outline, cheek);
      return;
    }
    // Espacio: un elote acostado que asoma de sus hojas.
    leaf(ctx, -60, 0, Math.PI - 0.3, 142, 46, leafColor, darker(leafColor, 0.35));
    leaf(ctx, -60, 0, Math.PI + 0.3, 142, 46, leafColor, darker(leafColor, 0.35));
    const cob = new Path2D();
    cob.moveTo(-150, -44);
    cob.bezierCurveTo(-60, -52, 60, -52, 130, -42);
    cob.bezierCurveTo(210, -28, 210, 28, 130, 42);
    cob.bezierCurveTo(60, 52, -60, 52, -150, 44);
    cob.bezierCurveTo(-172, 20, -172, -20, -150, -44);
    cob.closePath();
    ctx.fillStyle = mix(p.key, outline, 0.45);
    ctx.fill(cob);
    ctx.save();
    ctx.clip(cob);
    for (let row = -2; row <= 2; row++) {
      for (let col = 0; col < 17; col++) {
        const x = -160 + col * 22.5 + (row % 2 ? 11 : 0);
        const tone = (col * 7 + row * 3) % 5 === 0 ? p.mod : p.key;
        ctx.fillStyle = pressed ? lighter(tone, 0.35) : tone;
        ctx.fill(rounded(x - 10, row * 20 - 9, 20, 18, 7));
        dot(ctx, x - 4, row * 20 - 4, 3, alpha('#FFFFFF', 0.55), 2);
      }
    }
    ctx.restore();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3;
    ctx.stroke(cob);
    leaf(ctx, -198, 2, -0.42, 128, 24, leafColor, darker(leafColor, 0.35));
    leaf(ctx, -198, -2, 0.42, 128, 24, leafColor, darker(leafColor, 0.35));
    face(ctx, -8, 24, pressed ? 'susto' : 'feliz', outline, cheek, 1.9);
    ctx.fillStyle = outline;
    ctx.beginPath();
    if (pressed) ctx.ellipse(0, 20, 7, 9, 0, 0, TAU);
    else ctx.arc(0, 11, 14, 0.1, Math.PI - 0.1);
    ctx.fill();
    if (!pressed) dot(ctx, 0, 21, 7, cheek, 3.5);
  },
  backdrop(ctx, [husk, stripe, leafColor, outline, cheek]) {
    ctx.fillStyle = husk;
    ctx.fillRect(0, 0, 1080, 1080);
    // Nervaduras de la hoja, suaves para no competir con las teclas.
    for (let i = 0; i < 30; i++) {
      const x = i * 36;
      ctx.strokeStyle = stripe;
      ctx.lineWidth = i % 3 ? 3 : 7;
      ctx.beginPath();
      ctx.moveTo(x, 434);
      ctx.bezierCurveTo(x + 10, 640, x - 10, 860, x, 1080);
      ctx.stroke();
    }
    ctx.fillStyle = husk;
    ctx.fillRect(0, 0, 1080, 434);
    // Barra: elotitos entre los iconos y una hilera de granos abajo.
    for (let i = 0; i <= 10; i += 2) {
      const x = i * 108;
      const vein = darker(leafColor, 0.35);
      for (const s of [-1, 1]) leaf(ctx, x, 394, -Math.PI / 2 + s * 0.62, 62, 15, leafColor, vein);
      ctx.save();
      ctx.translate(x, 352);
      corn(ctx, rounded(-14, -34, 28, 68, 14), 28, 68, '#FFCB2E', outline, 2);
      for (let r = 0; r < 5; r++) {
        for (const c of [-1, 0, 1]) dot(ctx, c * 7.5, -22 + r * 11, 3, mix('#FFCB2E', outline, 0.24), 3.8);
      }
      face(ctx, -10, 6.5, 'feliz', outline, cheek, 0.62);
      ctx.restore();
      for (const s of [-1, 1]) leaf(ctx, x + s * 2, 396, -Math.PI / 2 + s * 0.3, 42, 12, leafColor, vein);
    }
    for (let i = 0; i < 30; i++) {
      ctx.save();
      ctx.translate(18 + i * 36, 411);
      ctx.rotate(Math.PI);
      const k = kernel(32, 32);
      ctx.rotate(Math.PI);
      corn(ctx, k, 32, 32, i % 5 === 2 ? '#FFF0C2' : '#FFCB2E', outline, 2);
      face(ctx, -3, 6, i % 5 === 2 ? 'dormido' : 'feliz', outline, cheek, 0.56);
      ctx.restore();
    }
  },
};

const CRAFTS: Record<CraftId, Craft> = {
  barrooaxaca: barro,
  chaquira,
  alebrijes: alebrije,
  maicitos: maicito,
};

export function isCraft(id: ThemePatternId): id is CraftId {
  return Object.hasOwn(CRAFTS, id);
}

export const CRAFT_IDS = Object.keys(CRAFTS) as CraftId[];

export function craftInkCount(id: CraftId): number {
  return CRAFTS[id].inks;
}

export function drawCraftBackdrop(id: CraftId, ctx: Ctx, inks: string[]): void {
  CRAFTS[id].backdrop(ctx, inks);
}

export function craftNavColor(art: ThemePatternConfig): string {
  return CRAFTS[art.id as CraftId].nav(art.colors.map((color) => normalizeHex6(color)));
}

function getPaint(c: ThemeColors, art: ThemePatternConfig): Paint {
  return {
    key: normalizeHex6(c.color_key_bg.hex),
    pressed: normalizeHex6(c.color_key_pressed.hex),
    mod: normalizeHex6(c.color_key_action.hex),
    enter: normalizeHex6(c.color_accent.hex),
    base: normalizeHex6(c.color_base_bg.hex),
    inks: art.colors.map((color) => normalizeHex6(color)),
  };
}

/**
 * Imagen exportada de una tecla. Gboard pinta otra tecla debajo de Enter, así que Enter
 * lleva su trozo de `backdrop` y queda opaca; siempre cae en el mismo sitio.
 */
export function renderCraftKey(
  colors: ThemeColors,
  art: ThemePatternConfig,
  kind: Kind,
  pressed: boolean,
  backdrop?: HTMLCanvasElement
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = IMAGES[kind];
  const ctx = canvas.getContext('2d');
  if (ctx) {
    if (backdrop && kind === 'enter') ctx.drawImage(backdrop, -897, -938);
    ctx.translate(canvas.width / 2, canvas.height / 2);
    CRAFTS[art.id as CraftId].key(ctx, kind, pressed, getPaint(colors, art));
  }
  return canvas;
}

const PREVIEW_WIDTH: Record<CraftPreviewKind, number> = {
  tecla: 98,
  mod: 134,
  coma: 100,
  espacio: 400,
  enter: 146,
};

/** La misma tecla sobre su fondo y sin el margen, para las vistas previas. */
export function renderCraftPreview(
  colors: ThemeColors,
  art: ThemePatternConfig,
  kind: CraftPreviewKind,
  row: number,
  pressed: boolean,
  backdrop: () => HTMLCanvasElement
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = PREVIEW_WIDTH[kind];
  canvas.height = 110;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  // Solo los alebrijes dejan ver el fondo a través de la tecla.
  if (art.id === 'alebrijes') ctx.drawImage(backdrop(), -430, -460 - row * 120);
  const key = renderCraftKey(colors, art, kind === 'coma' ? 'mod' : kind, pressed);
  ctx.drawImage(key, (canvas.width - key.width) / 2, (canvas.height - key.height) / 2);
  return canvas;
}
