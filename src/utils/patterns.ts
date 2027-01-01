import { ThemePatternConfig, ThemePatternId } from '../types/theme';
import { hexToRgb, normalizeHex6 } from './color';

/**
 * Dibujos mates de los temas Exclusivos. Se pintan sobre un lienzo lógico de
 * 1080 de ancho y siempre dan el mismo resultado, para que la vista previa y el
 * bg_texture.png exportado coincidan.
 */
type Ctx = CanvasRenderingContext2D;
type Point = [number, number];
type Draw = (ctx: Ctx, W: number, H: number, c: string[]) => void;

const TAU = Math.PI * 2;

function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Ruido de valor suavizado, entre 0 y 1. */
function createNoise(seed: number): (x: number, y: number) => number {
  const rand = createRng(seed);
  const lattice = Float32Array.from({ length: 4096 }, rand);
  const at = (x: number, y: number) => lattice[((x & 63) << 6) | (y & 63)];
  return (x, y) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    let u = x - xi;
    let v = y - yi;
    u = u * u * (3 - 2 * u);
    v = v * v * (3 - 2 * v);
    const a = at(xi, yi);
    const b = at(xi + 1, yi);
    const c = at(xi, yi + 1);
    const d = at(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}

type Rgb = [number, number, number];

function toRgb(hex: string): Rgb {
  const { r, g, b } = hexToRgb(hex);
  return [r, g, b];
}

function mixInto(out: Rgb, a: Rgb, b: Rgb, t: number): void {
  out[0] = a[0] + (b[0] - a[0]) * t;
  out[1] = a[1] + (b[1] - a[1]) * t;
  out[2] = a[2] + (b[2] - a[2]) * t;
}

/**
 * Colorea píxel a píxel un campo suave. El campo se evalúa cada 8 px y se
 * interpola; `slope` es su variación por píxel y sirve para suavizar bordes.
 */
function paintField(
  ctx: Ctx,
  W: number,
  field: (x: number, y: number) => number,
  color: (value: number, slope: number, out: Rgb) => void
): void {
  const { width, height } = ctx.canvas;
  const step = 8;
  const cols = Math.ceil(width / step) + 2;
  const rows = Math.ceil(height / step) + 2;
  const scale = W / width;
  const grid = new Float32Array(cols * rows);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      grid[j * cols + i] = field(i * step * scale, j * step * scale);
    }
  }
  const image = ctx.createImageData(width, height);
  const { data } = image;
  const out: Rgb = [0, 0, 0];
  for (let y = 0; y < height; y++) {
    const gy = Math.floor(y / step);
    const v = y / step - gy;
    for (let x = 0; x < width; x++) {
      const gx = Math.floor(x / step);
      const u = x / step - gx;
      const o = gy * cols + gx;
      const value =
        (grid[o] * (1 - u) + grid[o + 1] * u) * (1 - v) +
        (grid[o + cols] * (1 - u) + grid[o + cols + 1] * u) * v;
      const slope =
        (Math.abs(grid[o + 1] - grid[o]) + Math.abs(grid[o + cols] - grid[o])) /
        step;
      color(value, slope, out);
      const q = (y * width + x) * 4;
      data[q] = out[0];
      data[q + 1] = out[1];
      data[q + 2] = out[2];
      data[q + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
}

function disc(ctx: Ctx, x: number, y: number, r: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

function placed(ctx: Ctx, x: number, y: number, angle: number, fn: () => void) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  fn();
  ctx.restore();
}

/** Vetas de tinta diluida (c: tonos que se alternan). */
const tinta: Draw = (ctx, W, _H, c) => {
  const n = createNoise(11);
  const inks = c.map(toRgb);
  const pick = (k: number) => inks[((k % inks.length) + inks.length) % inks.length];
  paintField(
    ctx,
    W,
    (x, y) => {
      const a = n(x / 300 + 3, y / 230);
      const b = n(x / 260 + 20, y / 300 + 9);
      return (n(x / 330 + a * 2.6, y / 210 + b * 2.6) * 5 + a * 1.6) * 2.2;
    },
    (value, slope, out) => {
      const k = Math.floor(value);
      const edge = Math.min(0.5, Math.max(slope * 1.2, 1e-4));
      mixInto(out, pick(k - 1), pick(k), Math.min(1, (value - k) / edge));
    }
  );
};

/** Curvas de nivel (c: fondo, cota maestra, cota fina). */
const cotas: Draw = (ctx, W, _H, c) => {
  const n = createNoise(63);
  const [bg, major, minor] = c.map(toRgb);
  const unit = ctx.canvas.width / W;
  paintField(
    ctx,
    W,
    (x, y) =>
      (n(x / 330, y / 290) * 0.72 + n(x / 140 + 9, y / 130 + 4) * 0.28) * 17,
    (value, slope, out) => {
      const k = Math.round(value);
      const isMajor = k % 5 === 0;
      const distance = Math.abs(value - k) / Math.max(slope, 1e-4);
      const cover = (isMajor ? 3.1 : 1.7) * unit - distance + 0.5;
      mixInto(out, bg, isMajor ? major : minor, Math.max(0, Math.min(1, cover)));
    }
  );
};

/** Piedra partida (c: tres tonos de cara, veta viva, veta apagada). */
const esquirlas: Draw = (ctx, W, H, c) => {
  const r = createRng(29);
  let shards: Point[][] = [
    [
      [0, 0],
      [W, 0],
      [W, H],
      [0, H],
    ],
  ];
  const area = (p: Point[]) =>
    Math.abs(
      p.reduce((sum, a, i) => {
        const b = p[(i + 1) % p.length];
        return sum + a[0] * b[1] - b[0] * a[1];
      }, 0)
    );
  // Corta el polígono desde su lado más largo hasta otro lado al azar.
  const split = (p: Point[]): Point[][] => {
    const n = p.length;
    const side = (i: number) => {
      const b = p[(i + 1) % n];
      return Math.hypot(p[i][0] - b[0], p[i][1] - b[1]);
    };
    let from = 0;
    for (let i = 1; i < n; i++) if (side(i) > side(from)) from = i;
    const to = (from + 1 + Math.floor(r() * (n - 1))) % n;
    const at = (i: number, t: number): Point => {
      const b = p[(i + 1) % n];
      return [p[i][0] + (b[0] - p[i][0]) * t, p[i][1] + (b[1] - p[i][1]) * t];
    };
    const start = at(from, 0.32 + r() * 0.36);
    const end = at(to, 0.3 + r() * 0.4);
    const first: Point[] = [start];
    for (let i = from; i !== to; i = (i + 1) % n) first.push(p[(i + 1) % n]);
    first.push(end);
    const second: Point[] = [end];
    for (let i = to; i !== from; i = (i + 1) % n) second.push(p[(i + 1) % n]);
    second.push(start);
    return [first, second];
  };
  for (let k = 0; k < 74; k++) {
    shards = shards.sort((a, b) => area(b) - area(a));
    shards = [...split(shards[0]), ...shards.slice(1)];
  }
  ctx.lineJoin = 'round';
  for (const shard of shards) {
    ctx.beginPath();
    shard.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.closePath();
    ctx.fillStyle = c[Math.floor(r() * 3)];
    ctx.fill();
    const bright = r() < 0.42;
    ctx.strokeStyle = bright ? c[3] : c[4];
    ctx.lineWidth = bright ? 4 : 2;
    ctx.stroke();
  }
};

/** Oleaje de puntos (c: apagado, medio, encendido). */
const plancton: Draw = (ctx, W, H, c) => {
  const n = createNoise(5);
  const r = createRng(8);
  const rows = Math.round(H / 17.4);
  for (let row = 0; row <= rows; row++) {
    for (let i = 0; i < 74; i++) {
      const x = (i * W) / 72 + (row % 2) * 7;
      const y0 = (row * H) / rows;
      const y =
        y0 + Math.sin(x / 170 + row * 0.16) * 34 + Math.sin(x / 77 + row * 0.31) * 9;
      const glow = Math.max(
        0,
        Math.sin(x / 170 + row * 0.16 - 1.1) * 0.5 + n(x / 190, y0 / 130) * 1.1 - 0.36
      );
      disc(
        ctx,
        x + (r() - 0.5) * 4,
        y,
        1.4 + glow * 5.6,
        glow > 0.6 ? c[2] : glow > 0.28 ? c[1] : c[0]
      );
    }
  }
};

/** Eclipse (c: cuatro halos de fuera hacia dentro, corona, polvo). */
const eclipse: Draw = (ctx, W, H, c) => {
  const cx = W / 2;
  const cy = H - 400;
  [900, 740, 590, 450].forEach((radius, i) => disc(ctx, cx, cy, radius, c[i]));
  disc(ctx, cx, cy, 292, c[4]);
  disc(ctx, cx + 11, cy + 9, 275, '#000000');
  const r = createRng(3);
  for (let i = 0; i < 150; i++) {
    const a = r() * TAU;
    const d = 420 + r() * 600;
    disc(ctx, cx + Math.cos(a) * d, cy + Math.sin(a) * d, 1.5 + r() * 2.6, c[5]);
  }
};

/** Orquídeas (c: sépalo, pétalo, nervadura, labio, centro). */
const orquidea: Draw = (ctx, _W, _H, c) => {
  const petal = (len: number, w: number, fill: string, vein: string) => {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(w * 0.9, -len * 0.18, w * 1.05, -len * 0.78, 0, -len);
    ctx.bezierCurveTo(-w * 1.05, -len * 0.78, -w * 0.9, -len * 0.18, 0, 0);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = vein;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.lineWidth = 1.8;
    for (let k = -3; k <= 3; k++) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(k * w * 0.27, -len * 0.45, k * w * 0.1, -len * 0.86);
      ctx.stroke();
    }
  };
  const flowers: Array<[number, number, number, number]> = [
    [150, 170, 330, 0.2],
    [640, 60, 300, 1.1],
    [985, 330, 330, 0.5],
    [430, 520, 340, -0.35],
    [90, 760, 300, 0.9],
    [830, 790, 350, 0.1],
    [430, 1010, 300, 0.6],
  ];
  for (const [x, y, s, angle] of flowers) {
    placed(ctx, x, y, angle, () => {
      for (const t of [0, 2.35, -2.35]) {
        placed(ctx, 0, 0, t, () => petal(s, s * 0.36, c[0], c[2]));
      }
      for (const t of [1.25, -1.25]) {
        placed(ctx, 0, 0, t, () => petal(s * 0.95, s * 0.56, c[1], c[2]));
      }
      placed(ctx, 0, 0, Math.PI, () => petal(s * 0.42, s * 0.24, c[3], c[4]));
      disc(ctx, 0, 0, s * 0.055, c[4]);
    });
  }
};

/** Bandas grabadas de barro bruñido (c: surco, incrustación). */
const barro: Draw = (ctx, W, H, c) => {
  const diamonds = (h: number) => {
    for (let x = 45; x < W; x += 90) {
      for (let k = 0; k < 3; k++) {
        const q = 1 - k * 0.33;
        ctx.beginPath();
        ctx.moveTo(x, h / 2 - h * 0.44 * q);
        ctx.lineTo(x + 42 * q, h / 2);
        ctx.lineTo(x, h / 2 + h * 0.44 * q);
        ctx.lineTo(x - 42 * q, h / 2);
        ctx.closePath();
        if (k === 2) {
          ctx.fillStyle = c[1];
          ctx.fill();
        } else {
          ctx.strokeStyle = c[0];
          ctx.stroke();
        }
      }
    }
  };
  const fret = (h: number) => {
    const u = h / 6;
    ctx.strokeStyle = c[0];
    ctx.lineWidth = u * 0.8;
    for (let x = 0; x < W; x += u * 9) {
      ctx.beginPath();
      ctx.moveTo(x, h - u);
      ctx.lineTo(x + u * 7, h - u);
      ctx.lineTo(x + u * 7, u);
      ctx.lineTo(x + u * 2, u);
      ctx.lineTo(x + u * 2, u * 3.4);
      ctx.lineTo(x + u * 4.8, u * 3.4);
      ctx.stroke();
    }
  };
  const arches = (h: number) => {
    for (let x = 0; x < W + 60; x += 60) {
      for (let k = 0; k < 3; k++) {
        ctx.strokeStyle = c[k === 1 ? 1 : 0];
        ctx.beginPath();
        ctx.arc(x, h, h * (0.8 - k * 0.24), Math.PI, TAU);
        ctx.stroke();
      }
    }
  };
  const bands: Array<[(h: number) => void, number]> = [
    [diamonds, 104],
    [fret, 96],
    [arches, 62],
  ];
  for (let y = 10, i = 0; y < H; i++) {
    const [band, h] = bands[i % bands.length];
    ctx.lineWidth = 5;
    placed(ctx, 0, y, 0, () => band(h));
    ctx.fillStyle = c[0];
    ctx.fillRect(0, y + h + 7, W, 5);
    y += h + 22;
  }
};

/** Azulejo (c: esmalte, cobalto, amarillo, junta). */
const talavera: Draw = (ctx, W, H, c) => {
  const T = 180;
  ctx.fillStyle = c[0];
  ctx.fillRect(0, 0, W, H);
  const corner = (radius: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-T / 2, -T / 2);
    ctx.arc(-T / 2, -T / 2, radius, 0, Math.PI / 2);
    ctx.fill();
  };
  for (let ty = 0; ty < H / T; ty++) {
    for (let tx = 0; tx < W / T; tx++) {
      const alt = (tx + ty) % 2 === 1;
      placed(ctx, tx * T + T / 2, ty * T + T / 2, 0, () => {
        for (let k = 0; k < 4; k++) {
          placed(ctx, 0, 0, (k * Math.PI) / 2, () => {
            corner(T * 0.3, c[1]);
            corner(T * 0.2, c[0]);
            corner(T * 0.12, c[2]);
          });
        }
        for (let k = 0; k < 8; k++) {
          const L = k % 2 ? T * 0.3 : T * 0.42;
          const w = (alt ? T * 0.1 : T * 0.075) * 1.5;
          placed(ctx, 0, 0, (k * Math.PI) / 4, () => {
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.quadraticCurveTo(w, -L * 0.55, 0, -L);
            ctx.quadraticCurveTo(-w, -L * 0.55, 0, 0);
            ctx.fillStyle = k % 2 && alt ? c[2] : c[1];
            ctx.fill();
          });
        }
        disc(ctx, 0, 0, T * 0.07, c[2]);
      });
    }
  }
  ctx.fillStyle = c[3];
  for (let x = 0; x <= W; x += T) ctx.fillRect(x - 1, 0, 2.5, H);
  for (let y = 0; y <= H; y += T) ctx.fillRect(0, y - 1, W, 2.5);
};

/** Flores de pétalo rizado (c: cuatro tonos de fuera hacia dentro, sombra). */
const cempasuchil: Draw = (ctx, _W, _H, c) => {
  const flowers: Array<[number, number, number]> = [
    // Detrás: cierran los huecos bajo las sugerencias.
    [210, 300, 190],
    [500, 260, 185],
    [770, 330, 190],
    [1040, 370, 175],
    [40, 380, 170],
    [500, 480, 165],
    [860, 520, 160],
    // Delante.
    [110, 90, 185],
    [520, 40, 150],
    [905, 150, 200],
    [330, 330, 165],
    [660, 400, 170],
    [60, 520, 160],
    [1010, 560, 165],
    [370, 700, 190],
    [760, 760, 185],
    [90, 890, 180],
    [540, 990, 160],
    [980, 960, 185],
  ];
  flowers.forEach(([x, y, R], f) => {
    disc(ctx, x, y, R * 0.8, c[4]);
    for (let layer = 0; layer < 5; layer++) {
      const radius = R * (1 - layer * 0.19);
      const petals = 15 - layer * 2;
      const w = radius * Math.sin(Math.PI / petals) * 1.02;
      for (let i = 0; i < petals; i++) {
        placed(ctx, x, y, f + layer * 0.21 + (i / petals) * TAU, () => {
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(w * 0.86, -radius * 0.76);
          ctx.quadraticCurveTo(w, -radius * 1.02, w * 0.34, -radius * 0.98);
          ctx.quadraticCurveTo(0, -radius * 0.89, -w * 0.34, -radius * 0.98);
          ctx.quadraticCurveTo(-w, -radius * 1.02, -w * 0.86, -radius * 0.76);
          ctx.closePath();
          ctx.fillStyle = c[Math.min(layer, 3)];
          ctx.fill();
          ctx.strokeStyle = c[4];
          ctx.lineWidth = 3;
          ctx.stroke();
        });
      }
    }
  });
};

/** Granos de mazorca (c: tres azules, cacao, crema). */
const maiz: Draw = (ctx, W, H, c) => {
  const r = createRng(21);
  const w = 60;
  const h = 54;
  for (let col = -1; col <= W / w; col++) {
    for (let row = -1; row <= H / h; row++) {
      const x = col * w + 4;
      const y = row * h + (col % 2 ? h / 2 : 0) + 4 + Math.sin(col * 0.9) * 6;
      const q = r();
      ctx.fillStyle = c[q < 0.1 ? 4 : q < 0.2 ? 3 : Math.floor(r() * 3)];
      ctx.beginPath();
      ctx.roundRect(x, y, w - 7, h - 7, [20, 20, 15, 15]);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.beginPath();
      ctx.roundRect(x + 9, y + 7, w - 28, 9, 5);
      ctx.fill();
    }
  }
};

/** Pencas y tunas (c: tres verdes, contorno, espina, fruta, corte). */
const nopal: Draw = (ctx, W, H, c) => {
  const r = createRng(41);
  const pad = (s: number, fill: string) => {
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.55, s * 0.4, s * 0.58, 0, 0, TAU);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = c[3];
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = c[4];
    ctx.lineWidth = 2.4;
    for (let i = -3; i <= 3; i++) {
      for (let j = 0; j < 7; j++) {
        const x = i * s * 0.115 + (j % 2) * s * 0.057;
        const y = -s * 0.1 - j * s * 0.152;
        if ((x / (s * 0.35)) ** 2 + ((y + s * 0.55) / (s * 0.52)) ** 2 >= 1) continue;
        for (const t of [-0.5, 0, 0.5]) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + Math.sin(t) * 9, y - Math.cos(t) * 9);
          ctx.stroke();
        }
      }
    }
  };
  const fruit = (x: number, y: number, angle: number, s: number) =>
    placed(ctx, x, y, angle, () => {
      ctx.fillStyle = c[5];
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.5, s * 0.32, s * 0.5, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = c[6];
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.93, s * 0.19, s * 0.07, 0, 0, TAU);
      ctx.fill();
    });
  for (let row = 0; row * 250 < H + 60; row++) {
    for (let i = -1; i * 255 < W; i++) {
      const x = i * 255 + (row % 2) * 128 + 60;
      const y = row * 250 + 190;
      const angle = (r() - 0.5) * 0.7;
      const s = 215 + r() * 50;
      const fill = c[Math.floor(r() * 3)];
      placed(ctx, x, y, angle, () => pad(s, fill));
      const tx = x + Math.sin(angle) * s * 1.08;
      const ty = y - Math.cos(angle) * s * 1.08;
      fruit(tx, ty, angle - 0.35, 58);
      fruit(tx + 34, ty + 10, angle + 0.4, 50);
    }
  }
};

/** Arena rastrillada (c: arena, surco, piedra, luz de piedra). */
const zen: Draw = (ctx, W, H, c) => {
  ctx.fillStyle = c[0];
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = c[1];
  ctx.lineWidth = 7;
  for (let y = -20; y < H + 20; y += 25) {
    ctx.beginPath();
    for (let x = 0; x <= W; x += 12) ctx.lineTo(x, y + Math.sin(x / 210) * 16);
    ctx.stroke();
  }
  const ring = (x: number, y: number, radius: number) => {
    ctx.beginPath();
    ctx.ellipse(x, y, radius, radius * 0.9, 0, 0, TAU);
  };
  const stones: Array<[number, number, number]> = [
    [250, 180, 64],
    [830, 640, 92],
    [640, 110, 40],
    [160, 930, 50],
  ];
  for (const [x, y, q] of stones) {
    ctx.fillStyle = c[0];
    ring(x, y, q + 158);
    ctx.fill();
    for (let k = 1; k <= 6; k++) {
      ring(x, y, q + k * 25);
      ctx.stroke();
    }
    ctx.fillStyle = c[2];
    ctx.beginPath();
    ctx.ellipse(x, y, q, q * 0.8, 0.2, 0, TAU);
    ctx.fill();
    ctx.fillStyle = c[3];
    ctx.beginPath();
    ctx.ellipse(x - q * 0.2, y - q * 0.2, q * 0.5, q * 0.32, 0.2, 0, TAU);
    ctx.fill();
  }
};

/** Sol en semitono (c: tinta, trazo). */
const semitono: Draw = (ctx, W, H, c) => {
  const cx = W * 0.6;
  const cy = H * 0.52;
  const R = 400;
  const cell = 25;
  const cos = Math.cos(0.38);
  const sin = Math.sin(0.38);
  for (let i = -45; i < 45; i++) {
    for (let j = -45; j < 45; j++) {
      const x = W / 2 + (i * cos - j * sin) * cell;
      const y = H / 2 + (i * sin + j * cos) * cell;
      const d = Math.hypot(x - cx, y - cy);
      const tone =
        d < R
          ? 0.46 + 0.5 * (1 - (y - cy + R) / (2 * R))
          : Math.max(0, 0.2 - (d - R) / 2600);
      if (tone > 0.02) disc(ctx, x, y, cell * tone * 0.72, c[0]);
    }
  }
  ctx.strokeStyle = c[1];
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx - 16, cy + 12, R + 8, 0, TAU);
  ctx.stroke();
};

/** Piedra picada (c: colores de los fragmentos). */
const terrazo: Draw = (ctx, W, H, c) => {
  const r = createRng(77);
  const chips: Array<[number, number, number]> = [];
  for (let tries = 0; chips.length < 330 && tries < 9000; tries++) {
    const s =
      chips.length < 60 ? 30 + r() * 26 : chips.length < 170 ? 14 + r() * 13 : 5 + r() * 6;
    const x = r() * W;
    const y = r() * H;
    if (chips.every((p) => Math.hypot(p[0] - x, p[1] - y) > p[2] + s + 4)) {
      chips.push([x, y, s]);
    }
  }
  ctx.lineJoin = 'round';
  ctx.lineWidth = 5;
  for (const [x, y, s] of chips) {
    const n = 5 + Math.floor(r() * 3);
    const turn = r() * TAU;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const a = turn + ((i + r() * 0.5) / n) * TAU;
      const q = s * (0.68 + r() * 0.42);
      ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
    }
    ctx.closePath();
    ctx.fillStyle = ctx.strokeStyle = c[Math.floor(r() * c.length)];
    ctx.fill();
    ctx.stroke();
  }
};

/** Helechos (c: hoja clara, hoja oscura). */
const helechos: Draw = (ctx, _W, _H, c) => {
  const leaf = (x: number, y: number, angle: number, l: number, w: number) =>
    placed(ctx, x, y, angle, () => {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(l * 0.45, -w, l, 0);
      ctx.quadraticCurveTo(l * 0.45, w, 0, 0);
      ctx.fill();
    });
  const fern = (
    x: number,
    y: number,
    angle: number,
    length: number,
    bend: number,
    color: string
  ) => {
    ctx.fillStyle = ctx.strokeStyle = color;
    const n = 30;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const nx = x + (Math.cos(angle) * length) / n;
      const ny = y + (Math.sin(angle) * length) / n;
      ctx.lineWidth = 5 * (1 - t) + 1.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(nx, ny);
      ctx.stroke();
      const frond =
        length * 0.27 * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.86)) * (1 - t * 0.35);
      if (i > 1) {
        for (const side of [-1, 1]) {
          const a = angle + side * (1.12 - t * 0.35);
          for (let k = 1; k <= 7; k++) {
            const q = k / 7;
            const bx = nx + Math.cos(a) * frond * q * 0.9;
            const by = ny + Math.sin(a) * frond * q * 0.9;
            const l = frond * 0.26 * (1 - q * 0.75);
            leaf(bx, by, a - 0.85, l, l * 0.27);
            leaf(bx, by, a + 0.85, l, l * 0.27);
          }
          leaf(nx, ny, a, frond, frond * 0.035);
        }
      }
      x = nx;
      y = ny;
      angle += bend / n;
    }
  };
  fern(420, 1090, -1.75, 780, 0.7, c[1]);
  fern(760, 560, -1.2, 640, -0.6, c[1]);
  fern(-30, 960, -0.95, 900, 0.5, c[0]);
  fern(1120, 1060, -2.2, 940, -0.45, c[0]);
  fern(180, 380, -0.7, 560, -0.5, c[0]);
};

/** Bolas de chicle (c: tonos de bola, brillo). */
const chicle: Draw = (ctx, W, H, c) => {
  const r = createRng(12);
  const balls: Array<[number, number, number]> = [];
  for (let tries = 0; tries < 6000; tries++) {
    const s = tries < 500 ? 70 + r() * 42 : tries < 2200 ? 34 + r() * 24 : 11 + r() * 13;
    const x = r() * W;
    const y = r() * H;
    if (balls.every((b) => Math.hypot(b[0] - x, b[1] - y) > b[2] + s + 9)) {
      balls.push([x, y, s]);
    }
  }
  const shine = c[c.length - 1];
  balls.forEach(([x, y, s], i) => {
    disc(ctx, x, y, s, c[i % (c.length - 1)]);
    if (s < 30) return;
    ctx.strokeStyle = shine;
    ctx.lineCap = 'round';
    ctx.lineWidth = s * 0.13;
    ctx.beginPath();
    ctx.arc(x, y, s * 0.68, Math.PI * 1.08, Math.PI * 1.42);
    ctx.stroke();
  });
};

/** Rodajas de cítrico (c: cáscara, borde, gajo, gajo alterno). */
const limonada: Draw = (ctx, _W, _H, c) => {
  const slices: Array<[number, number, number, number]> = [
    [170, 150, 190, 0.1],
    [610, 70, 150, 0.4],
    [960, 260, 200, 0.2],
    [480, 400, 170, 0.7],
    [90, 600, 160, 0.3],
    [770, 640, 190, 0.05],
    [340, 820, 185, 0.5],
    [1060, 880, 160, 0.25],
    [660, 1010, 150, 0.6],
    [40, 1010, 130, 0.2],
  ];
  slices.forEach(([x, y, R, angle], s) => {
    disc(ctx, x, y, R, c[0]);
    disc(ctx, x, y, R * 0.88, c[1]);
    ctx.fillStyle = ctx.strokeStyle = s % 3 === 1 ? c[3] : c[2];
    ctx.lineJoin = 'round';
    ctx.lineWidth = R * 0.1;
    for (let k = 0; k < 9; k++) {
      placed(ctx, x, y, angle + (k / 9) * TAU, () => {
        ctx.beginPath();
        ctx.moveTo(0, -R * 0.2);
        ctx.arc(0, 0, R * 0.71, -Math.PI / 2 - 0.2, -Math.PI / 2 + 0.2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      });
    }
  });
};

/** Ondas gruesas y paralelas (c: colores de las bandas). */
const ondas: Draw = (ctx, W, H, c) => {
  const band = 46;
  const wave = (x: number) => Math.sin(x / 118) * 62 + Math.sin(x / 260 + 1) * 34;
  for (let i = -4; i * band < H + 120; i++) {
    ctx.fillStyle = c[((i % c.length) + c.length) % c.length];
    ctx.beginPath();
    for (let x = 0; x <= W; x += 10) ctx.lineTo(x, i * band + wave(x));
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();
  }
};

/** Formas Expressive: galletas, flores y píldoras (c: colores de las formas). */
const formas: Draw = (ctx, W, H, c) => {
  const cookie = (radius: number, lobes: number, depth: number) => {
    ctx.beginPath();
    for (let a = 0; a < TAU; a += 0.03) {
      const q = radius * (1 + Math.cos(a * lobes) * depth);
      ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q);
    }
    ctx.closePath();
    ctx.fill();
  };
  const shapes = [
    (s: number) => cookie(s, 12, 0.06),
    (s: number) => cookie(s * 0.9, 4, 0.2),
    (s: number) => {
      ctx.beginPath();
      ctx.roundRect(-s, -s * 0.5, s * 2, s, s * 0.5);
      ctx.fill();
    },
    (s: number) => cookie(s * 0.88, 8, 0.13),
    (s: number) => {
      ctx.beginPath();
      ctx.arc(0, s * 0.35, s, Math.PI, TAU);
      ctx.closePath();
      ctx.fill();
    },
  ];
  const step = 180;
  for (let row = 0; row <= H / step; row++) {
    for (let col = 0; col <= W / step; col++) {
      const k = col + row * 2;
      ctx.fillStyle = c[(col + row * 3) % c.length];
      placed(
        ctx,
        col * step + (row % 2) * (step / 2),
        row * step + 90,
        ((k * 37) % 12) * 0.52,
        () => shapes[k % shapes.length](76)
      );
    }
  }
};

/** Abanicos encimados (c: tonos de fuera hacia dentro). */
const abanicos: Draw = (ctx, W, H, c) => {
  const R = 108;
  for (let row = 0; row * (R / 2) < H + R * 2; row++) {
    for (let col = -1; col * R * 2 < W + R * 2; col++) {
      const x = col * R * 2 + (row % 2) * R;
      const y = row * (R / 2);
      c.forEach((color, i) => disc(ctx, x, y, R * (1 - i / c.length), color));
    }
  }
};

/** Medios círculos por todo el borde, con uno en cada esquina. */
export function scallopedSheet(cx: number, cy: number, w: number, h: number): Path2D {
  const nx = Math.max(3, Math.round(w / 11.5));
  const ny = Math.max(3, Math.round(h / 12));
  const sx = w / nx;
  const sy = h / ny;
  const left = cx - w / 2;
  const top = cy - h / 2;
  const path = new Path2D();
  path.rect(left + sx / 2, top + sy / 2, w - sx, h - sy);
  const bump = (x: number, y: number) => {
    path.moveTo(x + sx / 2, y);
    path.ellipse(x, y, sx / 2, sy / 2, 0, 0, Math.PI * 2);
  };
  for (let i = 0; i < nx; i++) {
    const x = left + sx * (i + 0.5);
    bump(x, top + sy / 2);
    bump(x, top + h - sy / 2);
  }
  for (let i = 1; i < ny - 1; i++) {
    const y = top + sy * (i + 0.5);
    bump(left + sx / 2, y);
    bump(left + w - sx / 2, y);
  }
  return path;
}

/** Alfa del negro que oscurece el papel donde va texto en blanco hueso. */
export const PAPER_SHADE = 0.58;

/** El mismo papel, oscurecido como el centro de las teclas. */
export function shadedPaper(hex: string, shade = PAPER_SHADE): string {
  const { r, g, b } = hexToRgb(hex);
  return (
    '#' +
    [r, g, b]
      .map((v) => Math.round(v * (1 - shade)).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

/** Papel de la guirnalda: más vivo que el centro de las teclas, sin perder lectura. */
export function garlandPaper(colors: string[]): string {
  return shadedPaper(colors[2], 0.24);
}

function diamond(path: Path2D, x: number, y: number, rx: number, ry: number): void {
  path.moveTo(x, y - ry);
  path.lineTo(x + rx, y);
  path.lineTo(x, y + ry);
  path.lineTo(x - rx, y);
  path.closePath();
}

function hole(path: Path2D, x: number, y: number, r: number): void {
  path.moveTo(x + r, y);
  path.arc(x, y, r, 0, TAU);
}

function cutFlower(path: Path2D, x: number, y: number, r: number): void {
  hole(path, x, y, r * 0.2);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const px = x + Math.cos(a) * r * 0.66;
    const py = y + Math.sin(a) * r * 0.66;
    path.moveTo(px + Math.cos(a) * r * 0.34, py + Math.sin(a) * r * 0.34);
    path.ellipse(px, py, r * 0.34, r * 0.17, a, 0, TAU);
  }
}

/** Huecos con los que se cala el papel. */
export const cut = { diamond, hole, flower: cutFlower };

/** Centro limpio detrás del carácter: una elipse cuadrada. */
export function centerPanel(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  power: number
): Path2D {
  const path = new Path2D();
  const soft = (v: number) => Math.sign(v) * Math.abs(v) ** (2 / power);
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * TAU;
    path.lineTo(cx + rx * soft(Math.cos(a)), cy + ry * soft(Math.sin(a)));
  }
  path.closePath();
  return path;
}

const PANEL_LAYERS = 4;

/**
 * Centro de las teclas de función: paneles encajados que juntos dan `PAPER_SHADE`.
 * El borde se difumina en 4 px porque en ?123, la coma y el punto lo completa el
 * fondo: con un borde nítido, un solo píxel de desfase se ve como doble contorno.
 */
export function softPanels(cx: number, cy: number, scale = 1): Path2D[] {
  return Array.from({ length: PANEL_LAYERS }, (_, i) =>
    centerPanel(cx, cy, (35 + i) * scale, (37.5 + i) * scale, 2.8)
  );
}

/** Alfa de cada panel de `softPanels` para que la suma dé `shade`. */
export function softPanelAlpha(shade: number): number {
  return 1 - (1 - shade) ** (1 / PANEL_LAYERS);
}

/** Zona de las sugerencias en el lienzo de papelpicado, en px de un Moto G85. */
export const GARLAND = { top: 308, bottom: 433 };

/**
 * Fondo de Papel picado (c: colores que se alternan desde la fila de números; el
 * tercero es también el de la guirnalda). Lleva una franja por fila y el dentado
 * lo pone la plantilla de cada tecla, en keyArt.ts. Medido en un Moto G85 con
 * Gboard a 1080 px. Las franjas se meten unos px bajo el margen de las teclas:
 * Gboard corre el fondo medio píxel y, al ras, asomarían como líneas.
 */
const papelpicado: Draw = (ctx, W, H, c) => {
  const L = 33;
  const R = 1047;
  // En ?123 las filas caen a otra altura: el 557 y el 800 van al límite de su
  // margen para que 1-0 y * " ' casi no tomen color de la fila vecina.
  const rows = [437, 557, 684, 800, 939, 1067];
  const black = '#000000';
  const box = (color: string, x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  const bumps = (x0: number, x1: number, y: number, n: number, amp: number) => {
    const step = (x1 - x0) / n;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const x = x0 + step * (i + 0.5);
      ctx.moveTo(x + step / 2, y);
      ctx.ellipse(x, y, step / 2, amp, 0, 0, TAU);
    }
    ctx.fill();
  };
  box(black, 0, 0, W, H);

  // Guirnalda: hoja calada detrás de iconos y sugerencias. Los iconos caen en los
  // múltiplos impares de 108 y las flores, en los pares.
  box(garlandPaper(c), 0, 0, W, 406);
  box(c[2], 0, 405, W, 12);
  bumps(0, W, 416, 20, 14);
  const holes = new Path2D();
  const mid = 356;
  for (let i = 0; i <= 10; i += 2) cut.flower(holes, i * 108, mid, 36);
  for (let i = 0; i < 10; i++) {
    const x = 54 + i * 108;
    cut.diamond(holes, x, mid, 5, 15);
    for (const y of [mid - 34, mid + 34]) {
      cut.diamond(holes, x, y, 9, 11);
      for (const dx of [-20, 20]) cut.hole(holes, x + dx, y, 4);
    }
  }
  for (let i = 1; i < 10; i += 2) {
    for (const y of [mid - 38, mid + 38]) cut.diamond(holes, i * 108, y, 11, 5);
  }
  for (let i = 0; i < 20; i++) {
    const x = 54 * (i + 0.5);
    cut.diamond(holes, x, 416, 8, 8);
    for (const dx of [-17, 17]) cut.hole(holes, x + dx, 412, 3);
  }
  ctx.fillStyle = black;
  ctx.fill(holes);

  // De abajo hacia arriba: cada hoja cae sobre la siguiente. El cambio va ondulado
  // donde en ?123 parte teclas; el de 800 va recto, al ras de * " '.
  for (let i = rows.length - 2; i >= 0; i--) {
    box(c[i % c.length], L, rows[i], R - L, rows[i + 1] - rows[i]);
    if (i < 2) bumps(L, R, rows[i + 1], 88, 4);
  }
  const columns = [132, 233, 335, 437, 539, 641, 743, 845, 947];
  for (const x of columns) box(black, x - 4, 433, 8, 336);
  for (const x of [182, 284, 386, 488, 590, 692, 794, 896]) box(black, x - 4, 813, 8, 122);

  // Fila inferior: está en el mismo sitio en letras y en ?123, así que aquí se
  // termina lo que no cabe en la plantilla que comparten las teclas de función.
  const bottom = c[4 % c.length];
  const middle = 1009;
  box(black, 178, 945, 110, 135);
  box(black, 790, 945, 110, 135);
  ctx.fillStyle = bottom;
  // Gboard pinta el fondo cerca de un píxel a la izquierda de la tecla y medio arriba.
  ctx.save();
  ctx.translate(0.9, 0.5);
  for (const cx of [233, 845]) ctx.fill(scallopedSheet(cx, middle, 97, 122));
  // El fondo oscurece solo lo que le falta al centro de la plantilla: a los lados
  // en «?123» y «ABC», que son anchos, y abajo en la coma y el punto. Gboard amplía
  // la plantilla de 140 px de alto a los 142 de esta fila.
  const scale = 142 / 140;
  const finish = (cx: number, full: (layer: number) => Path2D) => {
    softPanels(cx, middle, scale).forEach((panel, i) => {
      const outside = new Path2D();
      outside.rect(0, 0, W, H);
      outside.addPath(panel);
      ctx.save();
      ctx.clip(outside, 'evenodd');
      ctx.fill(full(i));
      ctx.restore();
    });
  };
  ctx.fillStyle = `rgba(0, 0, 0, ${softPanelAlpha(PAPER_SHADE)})`;
  const wide = centerPanel(106.5, middle, 53, 41, 6);
  finish(106.5, () => wide);
  for (const cx of [233, 845]) {
    const lower = softPanels(cx, middle + 6, scale);
    finish(cx, (i) => lower[i]);
  }
  ctx.restore();

  // Gboard toma de este punto el color de las esquinas detrás de la app y de los
  // botones redondos. En letras queda tapado por el margen entre dos filas.
  box(garlandPaper(c), 558, 558, 9, 6);
};

const PATTERNS: Record<ThemePatternId, { draw: Draw; inks: number }> = {
  tinta: { draw: tinta, inks: 4 },
  esquirlas: { draw: esquirlas, inks: 5 },
  plancton: { draw: plancton, inks: 3 },
  eclipse: { draw: eclipse, inks: 6 },
  orquidea: { draw: orquidea, inks: 5 },
  barro: { draw: barro, inks: 2 },
  talavera: { draw: talavera, inks: 4 },
  cempasuchil: { draw: cempasuchil, inks: 5 },
  maiz: { draw: maiz, inks: 5 },
  nopal: { draw: nopal, inks: 7 },
  zen: { draw: zen, inks: 4 },
  semitono: { draw: semitono, inks: 2 },
  terrazo: { draw: terrazo, inks: 5 },
  helechos: { draw: helechos, inks: 2 },
  cotas: { draw: cotas, inks: 3 },
  chicle: { draw: chicle, inks: 5 },
  limonada: { draw: limonada, inks: 4 },
  ondas: { draw: ondas, inks: 4 },
  formas: { draw: formas, inks: 4 },
  abanicos: { draw: abanicos, inks: 4 },
  papelpicado: { draw: papelpicado, inks: 3 },
};

export const PATTERN_SIZE = 1080;

/** Un enlace compartido puede traer cualquier cosa: solo se acepta lo conocido. */
export function isKnownPattern(
  pattern: ThemePatternConfig | undefined
): pattern is ThemePatternConfig {
  return (
    pattern !== undefined &&
    pattern !== null &&
    Object.hasOwn(PATTERNS, pattern.id) &&
    Array.isArray(pattern.colors) &&
    pattern.colors.length === PATTERNS[pattern.id].inks &&
    pattern.colors.every((color) => typeof color === 'string')
  );
}

export function drawPattern(ctx: Ctx, pattern: ThemePatternConfig): void {
  const scale = ctx.canvas.width / PATTERN_SIZE;
  ctx.save();
  ctx.scale(scale, scale);
  PATTERNS[pattern.id].draw(
    ctx,
    PATTERN_SIZE,
    PATTERN_SIZE,
    pattern.colors.map((color) => normalizeHex6(color))
  );
  ctx.restore();
}
