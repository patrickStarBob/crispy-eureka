import { hex, mix, clamp255 } from './color';
import type { RGBA } from './color';
import { fbm } from './noise';

export interface Paint {
  at(x: number, y: number): RGBA;
}

export class Solid implements Paint {
  constructor(public c: RGBA) {}
  at(): RGBA {
    return this.c;
  }
}

export interface Stop {
  t: number;
  c: RGBA;
}

function sampleStops(stops: Stop[], t: number): RGBA {
  if (stops.length === 0) return [0, 0, 0, 255];
  if (t <= stops[0].t) return stops[0].c;
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    if (t <= b.t) {
      const span = b.t - a.t || 1;
      return mix(a.c, b.c, (t - a.t) / span);
    }
  }
  return stops[stops.length - 1].c;
}

export class LinearGradient implements Paint {
  constructor(
    public x0: number,
    public y0: number,
    public x1: number,
    public y1: number,
    public stops: Stop[],
  ) {}
  at(x: number, y: number): RGBA {
    const dx = this.x1 - this.x0;
    const dy = this.y1 - this.y0;
    const len2 = dx * dx + dy * dy || 1;
    let t = ((x - this.x0) * dx + (y - this.y0) * dy) / len2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    return sampleStops(this.stops, t);
  }
}

export class RadialGradient implements Paint {
  constructor(
    public cx: number,
    public cy: number,
    public r: number,
    public stops: Stop[],
  ) {}
  at(x: number, y: number): RGBA {
    let t = Math.hypot(x - this.cx, y - this.cy) / (this.r || 1);
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    return sampleStops(this.stops, t);
  }
}

export class Texture implements Paint {
  constructor(
    public base: RGBA,
    public seed: number,
    public scale: number,
    public contrast: number,
    public octaves: number,
  ) {}
  at(x: number, y: number): RGBA {
    const n = fbm(x / this.scale, y / this.scale, this.seed, this.octaves);
    const k = 1 + (n - 0.5) * this.contrast;
    return [
      clamp255(this.base[0] * k),
      clamp255(this.base[1] * k),
      clamp255(this.base[2] * k),
      this.base[3],
    ];
  }
}

/** Offset wrapper so gradient coordinates can be authored relative to a shape's origin. */
export class OffsetPaint implements Paint {
  constructor(
    public inner: Paint,
    public ox: number,
    public oy: number,
  ) {}
  at(x: number, y: number): RGBA {
    return this.inner.at(x - this.ox, y - this.oy);
  }
}


/** p5.brush-inspired painterly paint: directional bristle streaks, dry-brush gaps, colour jitter. */
export class Brush implements Paint {
  constructor(public base: RGBA, public seed=1, public angle=0, public width=14, public jitter=0.35, public dry=0.35) {}
  at(x:number,y:number):RGBA{
    const c=Math.cos(this.angle), sn=Math.sin(this.angle);
    const u=x*c+y*sn, v=-x*sn+y*c;               // along / across stroke
    const lane=Math.floor(v/this.width);
    const laneHash=fbm(lane*0.37, this.seed*1.7, this.seed, 2);
    const streak=fbm(u/(this.width*6), v/(this.width*0.55), this.seed+lane, 3);
    const bristle=fbm(u/3.1, v/1.15, this.seed+9, 2);
    let k=1+(streak-0.5)*this.jitter*1.6+(bristle-0.5)*this.jitter+(laneHash-0.5)*this.jitter*0.7;
    const gap=fbm(u/(this.width*2.2), v/(this.width*0.8), this.seed+31, 3);
    const a=this.base[3]*(gap<this.dry*0.42?0.55+gap:1); // dry-brush broken coverage
    return [clamp255(this.base[0]*k),clamp255(this.base[1]*k),clamp255(this.base[2]*(2-k)*0.5+this.base[2]*k*0.5),clamp255(a)];
  }
}
export interface PaintSpec {
  type: 'solid' | 'linear' | 'radial' | 'texture' | 'brush';
  color?: string;
  alpha?: number;
  x0?: number;
  y0?: number;
  x1?: number;
  y1?: number;
  cx?: number;
  cy?: number;
  r?: number;
  stops?: { t: number; color: string }[];
  seed?: number;
  scale?: number;
  contrast?: number;
  octaves?: number;
  angle?: number; width?: number; jitter?: number; dry?: number;
}

export function paintFromSpec(spec: PaintSpec | string | undefined): Paint {
  if (!spec) return new Solid([0, 0, 0, 255]);
  if (typeof spec === 'string') return new Solid(hex(spec));

  const alpha = spec.alpha ?? 1;
  switch (spec.type) {
    case 'linear':
      return new LinearGradient(
        spec.x0 ?? 0,
        spec.y0 ?? 0,
        spec.x1 ?? 0,
        spec.y1 ?? 100,
        (spec.stops ?? []).map((s) => ({ t: s.t, c: hex(s.color, alpha) })),
      );
    case 'radial':
      return new RadialGradient(
        spec.cx ?? 0,
        spec.cy ?? 0,
        spec.r ?? 50,
        (spec.stops ?? []).map((s) => ({ t: s.t, c: hex(s.color, alpha) })),
      );
    case 'texture':
      return new Texture(
        hex(spec.color ?? '#888888', alpha),
        spec.seed ?? 1,
        spec.scale ?? 16,
        spec.contrast ?? 0.6,
        spec.octaves ?? 4,
      );
    case 'brush':
      return new Brush(hex(spec.color ?? '#888888', alpha), spec.seed ?? 1, spec.angle ?? 0, spec.width ?? 14, spec.jitter ?? 0.35, spec.dry ?? 0.35);
    default:
      return new Solid(hex(spec.color ?? '#000000', alpha));
  }
}
