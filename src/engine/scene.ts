import { hex } from './color';
import type { RGBA } from './color';
import { ease } from './math';
import type { Easing, Vec2 } from './math';
import { paintFromSpec, OffsetPaint, Solid } from './paint';
import type { Paint, PaintSpec } from './paint';
import { applyPost } from './fx';
import type { PostSpec } from './fx';
import {
  bevelNormal,
  boxBlur,
  circlePoints,
  composite,
  createSurface,
  fillCircle,
  fillPolygon,
  fillRect,
  rectPoints,
  sphereNormal,
  strokePolyline,
} from './raster';
import type { BlendMode, FillOpts, NormalFn, ShadeSpec, Surface } from './raster';

/* ------------------------------------------------------------------- schema */

export interface ShadowSpec {
  dx?: number;
  dy?: number;
  blur?: number;
  color?: string;
  alpha?: number;
}

export interface ShapeSpec {
  type: 'rect' | 'circle' | 'polygon' | 'line' | 'star' | 'ring' | 'heart' | 'particles';
  w?: number;
  h?: number;
  radius?: number;
  r?: number;
  points?: Vec2[];
  width?: number;
  count?: number; spread?: number; seed?: number;
  paint?: PaintSpec | string;
  shade?: ShadeSpec;
  shadow?: ShadowSpec;
}

export interface NodeSpec {
  id?: string;
  shape: ShapeSpec;
  x?: number;
  y?: number;
  z?: number;
  rotation?: number;
  scale?: number;
  opacity?: number;
  blur?: number;
  blend?: BlendMode;
  visible?: boolean;
  children?: NodeSpec[];
}

export interface Key {
  t: number;
  v: number;
  ease?: Easing;
}

export interface Track {
  target: string;
  property: string;
  keys: Key[];
}

export interface SceneSpec {
  width: number;
  height: number;
  fps: number;
  duration: number;
  background?: PaintSpec | string;
  camera?: { x?: number; y?: number; z?: number; focal?: number };
  nodes: NodeSpec[];
  tracks?: Track[];
  post?: PostSpec;
}

/* ----------------------------------------------------------------- timeline */

export function evalTrack(track: Track, time: number): number {
  const keys = track.keys;
  if (keys.length === 0) return 0;
  if (time <= keys[0].t) return keys[0].v;
  if (time >= keys[keys.length - 1].t) return keys[keys.length - 1].v;
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    if (time <= b.t) {
      const span = b.t - a.t || 1;
      const t = (time - a.t) / span;
      return a.v + (b.v - a.v) * ease(b.ease ?? 'linear', t);
    }
  }
  return keys[keys.length - 1].v;
}

export function evalTracks(
  tracks: Track[] | undefined,
  time: number,
): Map<string, Record<string, number>> {
  const out = new Map<string, Record<string, number>>();
  if (!tracks) return out;
  for (const tr of tracks) {
    let rec = out.get(tr.target);
    if (!rec) {
      rec = {};
      out.set(tr.target, rec);
    }
    rec[tr.property] = evalTrack(tr, time);
  }
  return out;
}

/* --------------------------------------------------------------- projection */

interface Camera {
  x: number;
  y: number;
  z: number;
  focal: number;
}

interface Transform {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotation: number;
}

function project(cam: Camera, W: number, H: number, x: number, y: number, z: number) {
  const dz = z - cam.z;
  const s = cam.focal / Math.max(1, cam.focal + dz);
  return { sx: W / 2 + (x - cam.x) * s, sy: H / 2 + (y - cam.y) * s, s };
}

/* ------------------------------------------------------------------ drawing */

interface DrawCtx {
  time?: number;
  cx: number;
  cy: number;
  scale: number;
  rotation: number;
  alpha: number;
  paintOverride?: Paint;
}

function toScreen(pts: Vec2[], cx: number, cy: number, scale: number, rotation: number): Vec2[] {
  const c = Math.cos(rotation);
  const s = Math.sin(rotation);
  return pts.map(([x, y]) => {
    const rx = x * c - y * s;
    const ry = x * s + y * c;
    return [cx + rx * scale, cy + ry * scale] as Vec2;
  });
}

function drawShape(s: Surface, shape: ShapeSpec, d: DrawCtx): void {
  const basePaint = d.paintOverride ?? paintFromSpec(shape.paint);
  const paint = new OffsetPaint(basePaint, d.cx, d.cy);
  const opts: FillOpts = { alpha: d.alpha, shade: shape.shade };

  switch (shape.type) {
    case 'circle': {
      const r = (shape.r ?? 20) * d.scale;
      if (shape.shade) opts.normal = sphereNormal(d.cx, d.cy, r);
      fillCircle(s, d.cx, d.cy, r, paint, opts);
      break;
    }
    case 'rect': {
      const w = (shape.w ?? 40) * d.scale;
      const h = (shape.h ?? 40) * d.scale;
      const pts = rectPoints(-w / 2, -h / 2, w, h, (shape.radius ?? 0) * d.scale);
      const screen = toScreen(pts, d.cx, d.cy, 1, d.rotation);
      if (shape.shade) opts.normal = bevelNormal(screen, (shape.shade.bevel ?? 8) * d.scale);
      fillPolygon(s, screen, paint, opts);
      break;
    }
    case 'polygon': {
      const pts = shape.points ?? [];
      const screen = toScreen(pts, d.cx, d.cy, d.scale, d.rotation);
      if (shape.shade) opts.normal = bevelNormal(screen, (shape.shade.bevel ?? 8) * d.scale);
      fillPolygon(s, screen, paint, opts);
      break;
    }
    case 'star': case 'heart': case 'ring': {
      const R = (shape.r ?? 30);
      const pts: Vec2[] = [];
      if (shape.type === 'star') for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 - Math.PI / 2; const rr = i % 2 ? R * 0.45 : R; pts.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
      else if (shape.type === 'heart') for (let i = 0; i < 40; i++) { const t = i / 40 * Math.PI * 2; pts.push([R * 0.06 * 16 * Math.pow(Math.sin(t), 3), -R * 0.06 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]); }
      else for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2; pts.push([Math.cos(a) * R, Math.sin(a) * R]); }
      const screen = toScreen(pts, d.cx, d.cy, d.scale, d.rotation);
      if (shape.type === 'ring') strokePolyline(s, [...screen, screen[0]], (shape.width ?? 4) * d.scale, paint, opts);
      else fillPolygon(s, screen, paint, opts);
      break;
    }
    case 'particles': {
      const count = shape.count ?? 60, spread = shape.spread ?? 200;
      let h = (shape.seed ?? 7) * 2654435761 >>> 0;
      const rnd = () => { h ^= h << 13; h ^= h >> 17; h ^= h << 5; h >>>= 0; return (h % 10000) / 10000; };
      for (let i = 0; i < count; i++) {
        const px = (rnd() - 0.5) * spread, py = (rnd() - 0.5) * spread * 0.6;
        const drift = Math.sin((d.time ?? 0) * (0.5 + rnd()) + i) * 8;
        const r = (1 + rnd() * 3) * d.scale;
        const screen = toScreen([[px + drift, py - ((d.time ?? 0) * 6 + i * 13) % 40]], d.cx, d.cy, d.scale, d.rotation);
        fillCircle(s, screen[0][0], screen[0][1], r, paint, opts);
      }
      break;
    }
    case 'line': {
      const pts = shape.points ?? [];
      const screen = toScreen(pts, d.cx, d.cy, d.scale, d.rotation);
      strokePolyline(s, screen, (shape.width ?? 2) * d.scale, paint, opts);
      break;
    }
  }
}

function renderNode(dst: Surface, node: NodeSpec, ctx: RenderCtx, parent: Transform): void {
  if (node.visible === false) return;

  const o = (node.id && ctx.overrides.get(node.id)) || {};
  const local: Transform = {
    x: o.x ?? node.x ?? 0,
    y: o.y ?? node.y ?? 0,
    z: o.z ?? node.z ?? 0,
    scale: o.scale ?? node.scale ?? 1,
    rotation: o.rotation ?? node.rotation ?? 0,
  };
  const world: Transform = {
    x: parent.x + local.x,
    y: parent.y + local.y,
    z: parent.z + local.z,
    scale: parent.scale * local.scale,
    rotation: parent.rotation + local.rotation,
  };

  const opacity = o.opacity ?? node.opacity ?? 1;
  const blur = o.blur ?? node.blur ?? 0;
  const blend = node.blend ?? 'normal';

  const p = project(ctx.cam, ctx.W, ctx.H, world.x, world.y, world.z);
  const totalScale = world.scale * p.s;

  const needsLayer = opacity < 1 || blur > 0 || blend !== 'normal' || !!node.shape.shadow;
  const target = needsLayer ? createSurface(ctx.W, ctx.H) : dst;

  // drop shadow
  if (node.shape.shadow) {
    const sh = node.shape.shadow;
    const tmp = createSurface(ctx.W, ctx.H);
    const shadowPaint = new Solid(hex(sh.color ?? '#000000', 1));
    drawShape(tmp, node.shape, {
      cx: p.sx + (sh.dx ?? 4),
      cy: p.sy + (sh.dy ?? 6),
      scale: totalScale,
      rotation: world.rotation,
      alpha: 1,
      paintOverride: shadowPaint,
    });
    if (sh.blur) boxBlur(tmp, sh.blur);
    composite(target, tmp, sh.alpha ?? 0.35, 'normal');
  }

  drawShape(target, node.shape, {
    time: ctx.time,
    cx: p.sx,
    cy: p.sy,
    scale: totalScale,
    rotation: world.rotation,
    alpha: 1,
  });

  if (needsLayer) {
    if (blur > 0) boxBlur(target, blur);
    composite(dst, target, opacity, blend);
  }

  if (node.children) {
    for (const child of node.children) renderNode(dst, child, ctx, world);
  }
}

interface RenderCtx {
  time: number;
  cam: Camera;
  W: number;
  H: number;
  overrides: Map<string, Record<string, number>>;
}

/* ------------------------------------------------------------------- render */

export function renderScene(spec: SceneSpec, time: number): Surface {
  const W = spec.width;
  const H = spec.height;
  const s = createSurface(W, H);

  // background
  const bg = paintFromSpec(spec.background ?? '#101018');
  fillRect(s, 0, 0, W, H, bg);

  const overrides = evalTracks(spec.tracks, time);
  const camTrack = overrides.get('__camera__') ?? {};

  const cam: Camera = {
    x: camTrack.x ?? spec.camera?.x ?? 0,
    y: camTrack.y ?? spec.camera?.y ?? 0,
    z: camTrack.z ?? spec.camera?.z ?? 0,
    focal: camTrack.focal ?? spec.camera?.focal ?? 600,
  };

  const ctx: RenderCtx = {
    time,
    cam,
    W,
    H,
    overrides,
  };

  const root: Transform = { x: 0, y: 0, z: 0, scale: 1, rotation: 0 };
  for (const node of spec.nodes) renderNode(s, node, ctx, root);
  if (spec.post) applyPost(s, spec.post, Math.round(time * (spec.fps || 24)));
  return s;
}

export function renderFrames(spec: SceneSpec): Surface[] {
  const fps = spec.fps || 24;
  const count = Math.max(1, Math.round(spec.duration * fps));
  const frames: Surface[] = [];
  for (let i = 0; i < count; i++) {
    frames.push(renderScene(spec, i / fps));
  }
  return frames;
}
