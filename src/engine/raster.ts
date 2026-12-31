import { clamp255 } from './color';
import type { RGBA } from './color';
import { clamp, dot3, norm3 } from './math';
import type { Paint } from './paint';
import type { Vec2, Vec3 } from './math';

export interface Surface {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

export function createSurface(width: number, height: number): Surface {
  return { data: new Uint8ClampedArray(width * height * 4), width, height };
}

export function cloneSurface(s: Surface): Surface {
  return { data: new Uint8ClampedArray(s.data), width: s.width, height: s.height };
}

export type BlendMode = 'normal' | 'add' | 'multiply' | 'screen' | 'overlay';

export function blendPixel(s: Surface, x: number, y: number, c: RGBA, alphaMul = 1): void {
  if (x < 0 || y < 0 || x >= s.width || y >= s.height) return;
  const sa = (c[3] / 255) * alphaMul;
  if (sa <= 0) return;
  const i = (y * s.width + x) * 4;
  const d = s.data;
  const da = d[i + 3] / 255;
  const oa = sa + da * (1 - sa);
  if (oa <= 0) return;
  d[i] = (c[0] * sa + d[i] * da * (1 - sa)) / oa;
  d[i + 1] = (c[1] * sa + d[i + 1] * da * (1 - sa)) / oa;
  d[i + 2] = (c[2] * sa + d[i + 2] * da * (1 - sa)) / oa;
  d[i + 3] = oa * 255;
}

/* ------------------------------------------------------------------ shading */

export interface ShadeSpec {
  light?: Vec3; // direction toward the light, screen space
  ambient?: number;
  diffuse?: number;
  specular?: number;
  shininess?: number;
  bevel?: number; // bevel width in px for polygon/rect shapes
}

export type NormalFn = (x: number, y: number) => Vec3;

export function sphereNormal(cx: number, cy: number, r: number): NormalFn {
  return (x, y) => {
    const nx = (x - cx) / r;
    const ny = (y - cy) / r;
    const d2 = nx * nx + ny * ny;
    const nz = Math.sqrt(Math.max(0, 1 - d2));
    return norm3([nx, ny, nz]);
  };
}

function nearestEdge(pts: Vec2[], x: number, y: number): { dist: number; nx: number; ny: number } {
  let best = Infinity;
  let bx = x;
  let by = y;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l2 = dx * dx + dy * dy || 1;
    let t = ((x - a[0]) * dx + (y - a[1]) * dy) / l2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const px = a[0] + t * dx;
    const py = a[1] + t * dy;
    const d = Math.hypot(x - px, y - py);
    if (d < best) {
      best = d;
      bx = px;
      by = py;
    }
  }
  const vx = bx - x;
  const vy = by - y;
  const l = Math.hypot(vx, vy) || 1;
  return { dist: best, nx: vx / l, ny: vy / l };
}

export function bevelNormal(pts: Vec2[], width: number): NormalFn {
  const w = Math.max(1, width);
  return (x, y) => {
    const e = nearestEdge(pts, x, y);
    if (e.dist >= w) return [0, 0, 1];
    const k = 1 - e.dist / w; // 0 at inner edge, 1 at the rim
    const angle = k * (Math.PI / 2);
    const s = Math.sin(angle);
    return norm3([e.nx * s, e.ny * s, Math.cos(angle)]);
  };
}

export function applyShade(c: RGBA, n: Vec3, shade: ShadeSpec): RGBA {
  const light = norm3(shade.light ?? [0.4, -0.6, 0.7]);
  const ambient = shade.ambient ?? 0.35;
  const diffuse = shade.diffuse ?? 0.8;
  const specular = shade.specular ?? 0.4;
  const shininess = shade.shininess ?? 24;

  const ndl = Math.max(0, dot3(n, light));
  const k = ambient + diffuse * ndl;

  // Blinn-Phong half vector against a view direction of (0,0,1)
  const h = norm3([light[0], light[1], light[2] + 1]);
  const spec = Math.pow(Math.max(0, dot3(n, h)), shininess) * specular;

  return [
    clamp255(c[0] * k + 255 * spec),
    clamp255(c[1] * k + 255 * spec),
    clamp255(c[2] * k + 255 * spec),
    c[3],
  ];
}

/* -------------------------------------------------------------------- fills */

export interface FillOpts {
  alpha?: number;
  shade?: ShadeSpec;
  normal?: NormalFn;
}

export function fillPolygon(s: Surface, pts: Vec2[], paint: Paint, opts: FillOpts = {}): void {
  const n = pts.length;
  if (n < 3) return;
  const alpha = opts.alpha ?? 1;
  const shade = opts.shade;
  const normal = opts.normal;

  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    if (p[1] < minY) minY = p[1];
    if (p[1] > maxY) maxY = p[1];
  }
  const y0 = Math.max(0, Math.floor(minY));
  const y1 = Math.min(s.height - 1, Math.ceil(maxY));
  const xs: number[] = [];

  for (let y = y0; y <= y1; y++) {
    const yc = y + 0.5;
    xs.length = 0;
    for (let i = 0; i < n; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % n];
      const ay = a[1];
      const by = b[1];
      if ((ay <= yc && by > yc) || (by <= yc && ay > yc)) {
        const t = (yc - ay) / (by - ay);
        xs.push(a[0] + t * (b[0] - a[0]));
      }
    }
    xs.sort((p, q) => p - q);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const xa = Math.max(0, Math.ceil(xs[i] - 0.5));
      const xb = Math.min(s.width - 1, Math.floor(xs[i + 1] - 0.5));
      for (let x = xa; x <= xb; x++) {
        const px = x + 0.5;
        let c = paint.at(px, yc);
        if (shade && normal) c = applyShade(c, normal(px, yc), shade);
        blendPixel(s, x, y, c, alpha);
      }
    }
  }
}

export function circlePoints(cx: number, cy: number, r: number, segments = 64): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
}

export function fillCircle(
  s: Surface,
  cx: number,
  cy: number,
  r: number,
  paint: Paint,
  opts: FillOpts = {},
): void {
  fillPolygon(s, circlePoints(cx, cy, r), paint, {
    ...opts,
    normal: opts.shade ? (opts.normal ?? sphereNormal(cx, cy, r)) : opts.normal,
  });
}

export function rectPoints(x: number, y: number, w: number, h: number, radius = 0): Vec2[] {
  if (radius <= 0) {
    return [
      [x, y],
      [x + w, y],
      [x + w, y + h],
      [x, y + h],
    ];
  }
  const r = Math.min(radius, w / 2, h / 2);
  const pts: Vec2[] = [];
  const corners: [number, number, number][] = [
    [x + w - r, y + r, -Math.PI / 2],
    [x + w - r, y + h - r, 0],
    [x + r, y + h - r, Math.PI / 2],
    [x + r, y + r, Math.PI],
  ];
  for (const [ccx, ccy, start] of corners) {
    for (let i = 0; i <= 8; i++) {
      const a = start + (i / 8) * (Math.PI / 2);
      pts.push([ccx + Math.cos(a) * r, ccy + Math.sin(a) * r]);
    }
  }
  return pts;
}

export function fillRect(
  s: Surface,
  x: number,
  y: number,
  w: number,
  h: number,
  paint: Paint,
  opts: FillOpts & { radius?: number } = {},
): void {
  const pts = rectPoints(x, y, w, h, opts.radius ?? 0);
  fillPolygon(s, pts, paint, {
    ...opts,
    normal: opts.shade ? (opts.normal ?? bevelNormal(pts, opts.shade.bevel ?? 8)) : opts.normal,
  });
}

export function strokePolyline(
  s: Surface,
  pts: Vec2[],
  width: number,
  paint: Paint,
  opts: FillOpts = {},
): void {
  const hw = width / 2;
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    const nx = (-dy / l) * hw;
    const ny = (dx / l) * hw;
    fillPolygon(
      s,
      [
        [a[0] + nx, a[1] + ny],
        [b[0] + nx, b[1] + ny],
        [b[0] - nx, b[1] - ny],
        [a[0] - nx, a[1] - ny],
      ],
      paint,
      opts,
    );
    fillCircle(s, a[0], a[1], hw, paint, opts);
    fillCircle(s, b[0], b[1], hw, paint, opts);
  }
}

/* -------------------------------------------------------------- post effects */

export function boxBlur(s: Surface, radius: number): void {
  const r = Math.max(1, Math.round(radius));
  const { width: w, height: h, data } = s;
  const tmp = new Uint8ClampedArray(data.length);
  const win = r * 2 + 1;

  // horizontal
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sr = 0;
      let sg = 0;
      let sb = 0;
      let sa = 0;
      for (let k = -r; k <= r; k++) {
        const xx = clamp(x + k, 0, w - 1);
        const i = (y * w + xx) * 4;
        sr += data[i];
        sg += data[i + 1];
        sb += data[i + 2];
        sa += data[i + 3];
      }
      const o = (y * w + x) * 4;
      tmp[o] = sr / win;
      tmp[o + 1] = sg / win;
      tmp[o + 2] = sb / win;
      tmp[o + 3] = sa / win;
    }
  }
  // vertical
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sr = 0;
      let sg = 0;
      let sb = 0;
      let sa = 0;
      for (let k = -r; k <= r; k++) {
        const yy = clamp(y + k, 0, h - 1);
        const i = (yy * w + x) * 4;
        sr += tmp[i];
        sg += tmp[i + 1];
        sb += tmp[i + 2];
        sa += tmp[i + 3];
      }
      const o = (y * w + x) * 4;
      data[o] = sr / win;
      data[o + 1] = sg / win;
      data[o + 2] = sb / win;
      data[o + 3] = sa / win;
    }
  }
}

export function composite(
  dst: Surface,
  src: Surface,
  opacity = 1,
  mode: BlendMode = 'normal',
): void {
  const n = Math.min(dst.data.length, src.data.length);
  const d = dst.data;
  const s = src.data;
  for (let i = 0; i < n; i += 4) {
    const sa = (s[i + 3] / 255) * opacity;
    if (sa <= 0) continue;
    const da = d[i + 3] / 255;
    const oa = sa + da * (1 - sa);
    if (oa <= 0) continue;

    for (let c = 0; c < 3; c++) {
      const sc = s[i + c] / 255;
      const dc = d[i + c] / 255;
      let b: number;
      switch (mode) {
        case 'add':
          b = dc + sc;
          break;
        case 'multiply':
          b = dc * sc;
          break;
        case 'screen':
          b = 1 - (1 - dc) * (1 - sc);
          break;
        case 'overlay':
          b = dc < 0.5 ? 2 * dc * sc : 1 - 2 * (1 - dc) * (1 - sc);
          break;
        default:
          b = sc;
      }
      const out = (b * sa + dc * da * (1 - sa)) / oa;
      d[i + c] = clamp255(out * 255);
    }
    d[i + 3] = oa * 255;
  }
}
