import type { NodeSpec, SceneSpec, Track } from '../engine/scene';

export interface PlanOpts {
  width?: number;
  height?: number;
  fps?: number;
  duration?: number;
}

const SCHEMA_DOC = `
You output a single JSON object describing a 2.5D animated scene. No prose, no markdown.

{
  "width": 480, "height": 270, "fps": 24, "duration": 3,
  "background": { "type": "linear", "x0": 0, "y0": 0, "x1": 0, "y1": 270,
                  "stops": [ { "t": 0, "color": "#0b1026" }, { "t": 1, "color": "#1b2a4a" } ] },
  "camera": { "x": 0, "y": 0, "z": 0, "focal": 600 },
  "nodes": [
    {
      "id": "sun",
      "shape": {
        "type": "circle", "r": 40,
        "paint": { "type": "radial", "cx": 0, "cy": 0, "r": 40,
                   "stops": [ { "t": 0, "color": "#fff3b0" }, { "t": 1, "color": "#ff8c42" } ] },
        "shade": { "light": [0.4, -0.6, 0.7], "ambient": 0.35, "diffuse": 0.8,
                   "specular": 0.6, "shininess": 32 },
        "shadow": { "dx": 0, "dy": 8, "blur": 12, "color": "#000000", "alpha": 0.35 }
      },
      "x": 0, "y": -40, "z": 0, "rotation": 0, "scale": 1, "opacity": 1
    }
  ],
  "tracks": [
    { "target": "sun", "property": "y",
      "keys": [ { "t": 0, "v": -40, "ease": "easeOut" }, { "t": 3, "v": -80, "ease": "easeInOut" } ] }
  ]
}

Rules:
- shape.type is one of: circle, rect, polygon, line.
- circle uses "r"; rect uses "w","h","radius"; polygon/line use "points": [[x,y],...] in local space (0,0 = shape center); line uses "width".
- paint.type is one of: solid, linear, radial, texture. Gradient coordinates are relative to the shape center.
- shade is optional. light is a 3-vector pointing toward the light. bevel sets edge bevel width for rect/polygon.
- shadow is optional.
- Animatable node properties: x, y, z, rotation, scale, opacity, blur. Animate them with "tracks".
- z is depth: larger z is farther from the camera and smaller on screen (parallax).
- ease is one of: linear, easeIn, easeOut, easeInOut, bounce, elastic, back, step.
- Keep it to 3-12 nodes. Every node that is animated needs an "id".
- Return ONLY the JSON object.
`;

function extractJson(text: string): unknown | null {
  if (!text) return null;
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
}

const clampNum = (v: unknown, min: number, max: number, dflt: number): number => {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : dflt;
  return n < min ? min : n > max ? max : n;
};

export function normalizeScene(raw: any, opts: PlanOpts = {}): SceneSpec | null {
  if (!raw || typeof raw !== 'object') return null;
  if (!Array.isArray(raw.nodes) || raw.nodes.length === 0) return null;

  const width = clampNum(opts.width ?? raw.width, 64, 960, 480);
  const height = clampNum(opts.height ?? raw.height, 64, 960, 270);
  const fps = clampNum(opts.fps ?? raw.fps, 1, 30, 24);
  const duration = clampNum(opts.duration ?? raw.duration, 0.25, 10, 3);

  const nodes: NodeSpec[] = raw.nodes.slice(0, 40).map((n: any, i: number) => ({
    ...n,
    id: typeof n?.id === 'string' ? n.id : `node${i}`,
  }));

  const tracks: Track[] = Array.isArray(raw.tracks) ? raw.tracks.slice(0, 200) : [];

  return {
    width,
    height,
    fps,
    duration,
    background: raw.background ?? '#101018',
    camera: raw.camera ?? { x: 0, y: 0, z: 0, focal: 600 },
    nodes,
    tracks,
  };
}

/* ------------------------------------------------------------------ fallback */

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const PALETTES: Record<string, [string, string, string]> = {
  sunset: ['#1a1035', '#ff6b6b', '#ffd93d'],
  night: ['#05060f', '#1b2a4a', '#7dd3fc'],
  ocean: ['#031926', '#0a4d68', '#7ee8fa'],
  forest: ['#0b1f14', '#1f6f43', '#a7f3d0'],
  fire: ['#1a0500', '#ff4d00', '#ffd166'],
  neon: ['#0a0014', '#ff00e5', '#00f0ff'],
  snow: ['#0b1220', '#cfe8ff', '#ffffff'],
  space: ['#02010a', '#3b1e6e', '#c4b5fd'],
  desert: ['#2a1a0a', '#c98b3a', '#ffe8b0'],
  storm: ['#0a0d12', '#2b3a4a', '#9fb3c8'],
};

function pickPalette(prompt: string): [string, string, string] {
  const p = prompt.toLowerCase();
  for (const key of Object.keys(PALETTES)) {
    if (p.includes(key)) return PALETTES[key];
  }
  const keys = Object.keys(PALETTES);
  return PALETTES[keys[hashString(p) % keys.length]];
}

export function fallbackScene(prompt: string, opts: PlanOpts = {}): SceneSpec {
  const width = clampNum(opts.width, 64, 960, 480);
  const height = clampNum(opts.height, 64, 960, 270);
  const fps = clampNum(opts.fps, 1, 30, 24);
  const duration = clampNum(opts.duration, 0.25, 10, 3);
  const [dark, mid, light] = pickPalette(prompt);
  const seed = hashString(prompt);
  const rand = (i: number) => ((Math.imul(seed ^ (i * 2654435761), 2246822519) >>> 0) % 1000) / 1000;

  const nodes: NodeSpec[] = [];
  const tracks: Track[] = [];

  // horizon
  nodes.push({
    id: 'horizon',
    shape: {
      type: 'rect',
      w: width * 1.4,
      h: height * 0.5,
      paint: {
        type: 'linear',
        x0: 0,
        y0: -height * 0.25,
        x1: 0,
        y1: height * 0.25,
        stops: [
          { t: 0, color: mid },
          { t: 1, color: dark },
        ],
      },
    },
    x: 0,
    y: height * 0.32,
    z: 60,
  });

  // sun / moon
  const sunR = height * 0.16;
  nodes.push({
    id: 'sun',
    shape: {
      type: 'circle',
      r: sunR,
      paint: {
        type: 'radial',
        cx: 0,
        cy: 0,
        r: sunR,
        stops: [
          { t: 0, color: '#ffffff' },
          { t: 0.4, color: light },
          { t: 1, color: mid },
        ],
      },
      shade: { light: [0.4, -0.6, 0.7], ambient: 0.4, diffuse: 0.7, specular: 0.5, shininess: 24 },
      shadow: { dx: 0, dy: 6, blur: 14, color: '#000000', alpha: 0.3 },
    },
    x: (rand(1) - 0.5) * width * 0.5,
    y: -height * 0.18,
    z: 0,
  });
  tracks.push({
    target: 'sun',
    property: 'y',
    keys: [
      { t: 0, v: -height * 0.18, ease: 'easeOut' },
      { t: duration, v: -height * 0.3, ease: 'easeInOut' },
    ],
  });

  // floating particles at varying depth
  for (let i = 0; i < 6; i++) {
    const id = `p${i}`;
    const r = 6 + rand(i + 10) * 14;
    const z = 40 + rand(i + 20) * 220;
    const x = (rand(i + 30) - 0.5) * width * 0.9;
    const y = (rand(i + 40) - 0.5) * height * 0.7;
    nodes.push({
      id,
      shape: {
        type: 'circle',
        r,
        paint: {
          type: 'radial',
          cx: -r * 0.3,
          cy: -r * 0.3,
          r: r * 1.4,
          stops: [
            { t: 0, color: light },
            { t: 1, color: mid },
          ],
        },
        shade: { light: [0.3, -0.5, 0.8], ambient: 0.45, diffuse: 0.6, specular: 0.4, shininess: 16 },
      },
      x,
      y,
      z,
      opacity: 0.85,
    });
    tracks.push({
      target: id,
      property: 'y',
      keys: [
        { t: 0, v: y, ease: 'easeInOut' },
        { t: duration, v: y - 20 - rand(i + 50) * 40, ease: 'easeInOut' },
      ],
    });
    tracks.push({
      target: id,
      property: 'x',
      keys: [
        { t: 0, v: x, ease: 'easeInOut' },
        { t: duration, v: x + (rand(i + 60) - 0.5) * 60, ease: 'easeInOut' },
      ],
    });
  }

  // camera drift
  tracks.push({
    target: '__camera__',
    property: 'x',
    keys: [
      { t: 0, v: 0, ease: 'easeInOut' },
      { t: duration, v: (rand(99) - 0.5) * 40, ease: 'easeInOut' },
    ],
  });

  return {
    width,
    height,
    fps,
    duration,
    background: {
      type: 'linear',
      x0: 0,
      y0: 0,
      x1: 0,
      y1: height,
      stops: [
        { t: 0, color: dark },
        { t: 0.7, color: mid },
        { t: 1, color: dark },
      ],
    },
    camera: { x: 0, y: 0, z: 0, focal: 600 },
    nodes,
    tracks,
  };
}

/* ------------------------------------------------------------------- planner */

export interface PlanResult {
  scene: SceneSpec;
  source: 'ai' | 'fallback';
}

export async function planScene(
  prompt: string,
  env: any,
  opts: PlanOpts = {},
): Promise<PlanResult> {
  try {
    if (env?.AI) {
      const res = await env.AI.run('@cf/meta/llama-3.1-8b-instruct', {
        messages: [
          { role: 'system', content: SCHEMA_DOC },
          { role: 'user', content: prompt },
        ],
        max_tokens: 2048,
        temperature: 0.6,
      });
      const text = typeof res === 'string' ? res : (res as any)?.response ?? '';
      const parsed = extractJson(text);
      const scene = parsed ? normalizeScene(parsed, opts) : null;
      if (scene) return { scene, source: 'ai' };
    }
  } catch {
    // fall through to the deterministic planner
  }
  return { scene: fallbackScene(prompt, opts), source: 'fallback' };
}
