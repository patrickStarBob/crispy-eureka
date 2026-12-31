# crispy-eureka

Headless mathematical animation engine for agents. 2D, 2.5D and 3D
lighting/shading rendered on CPU from scene mathematics.

No GPU. No browser. No canvas. No AI video generation.
An agent authors a scene, the engine renders it deterministically, locally.
Hosting or serving it is up to the user.

```text
agent-authored SceneSpec JSON ──► timeline ──► projection ──► software rasterizer ──► PNG / APNG
prompt ──► deterministic planner ─┘                                             └─► MP4 via ffmpeg
```

| 3D lighting | Flower blooming |
| --- | --- |
| ![Lighting](examples/Lighting%20GIF.gif) | ![Flower](examples/Flower%20GIF.gif) |
| **Double-slit interference** | **Spacetime curvature** |
| ![Double slit](examples/Double%20slit%20GIF.gif) | ![Spacetime](examples/Spacetime%20GIF.gif) |

## Why

AI video generators are expensive and free tiers are heavily limited.
This engine is the opposite trade: simple mathematical shapes, real
lighting, perspective, timing and colour, rendered on any CPU, as many
times as you want, with the same output for the same scene every time.

It is built for agents first. An agent can write `SceneSpec` JSON
directly, render frames, inspect the result, and iterate — no UI needed.

## What's in the engine

| Area | What it does |
| --- | --- |
| **Scene graph** | Nodes with `x, y, z, rotation, scale, opacity, blur`, nesting via `children` |
| **2.5D camera** | Perspective projection (`focal`), depth-based scaling and parallax from `z` |
| **Shapes** | `circle`, `rect` (corner radius), `polygon`, `line` (thick polyline), `ring`, `star`, `heart`, `particles` |
| **Paints** | Solid, linear gradient, radial gradient, procedural fBm texture, brush paint with bristle streaks and dry-brush breakup |
| **3D shading** | Sphere normals for circles, bevel normals for rects/polygons, Lambert diffuse + Blinn-Phong specular |
| **Effects** | Drop shadow, box blur, per-node opacity, blend modes (`normal`, `add`, `multiply`, `screen`, `overlay`), post glow/vignette/grain/warm grade |
| **Timeline** | Keyframe tracks per node property; easings `linear`, `easeIn`, `easeOut`, `easeInOut`, `bounce`, `elastic`, `back`, `step` |
| **Output** | PNG (single frame) and APNG (animation), encoded in pure JS. MP4 via ffmpeg |

## Quick start

```bash
npm install
npm run example:lighting   # mathematical 3D lighting on simple shapes
npm run example:sunset     # deterministic planner scene
npm run example:flower     # flower blooming, layered petals
npm run example:illusion   # optical illusion, rotating rings + cafe-wall bars
npm run example:science    # double-slit, Bohr atom, spacetime curvature
```

Examples write PNG/APNG beside their scripts. Convert to MP4 if needed:

```bash
ffmpeg -i examples/flower.apng -c:v libx264 -pix_fmt yuv420p flower.mp4
```

## Authoring a scene

```ts
import * as engine from './src/engine';

const scene = {
  width: 640, height: 400, fps: 24, duration: 3,
  background: '#10182e',
  camera: { x: 0, y: 0, z: 0, focal: 600 },
  nodes: [{
    id: 'sphere',
    shape: {
      type: 'circle', r: 92,
      paint: { type: 'radial', cx: -30, cy: -30, r: 130,
               stops: [{ t: 0, color: '#ffe8c8' }, { t: 1, color: '#c65a3a' }] },
      shade: { light: [0.5, -0.6, 0.7], ambient: 0.32, diffuse: 0.85,
               specular: 0.75, shininess: 36 },
      shadow: { dx: 18, dy: 26, blur: 18, color: '#000000', alpha: 0.4 },
    },
    x: -130, y: 10, z: 0,
  }],
  tracks: [{
    target: 'sphere', property: 'y',
    keys: [{ t: 0, v: 26 }, { t: 1.5, v: -24, ease: 'easeInOut' },
           { t: 3, v: 26, ease: 'easeInOut' }],
  }],
};

const frames = engine.renderFrames(scene as any);
await engine.encodeAPNG(frames, 24); // animation bytes
engine.renderScene(scene as any, 1.5); // single frame at t=1.5s
```

Animatable properties: `x`, `y`, `z`, `rotation`, `scale`, `opacity`, `blur`.
Camera tracks use the target id `__camera__`.

## The planner and style network

Two optional brains, neither required:

1. **Planner** (`src/brain/planner.ts`) — deterministic procedural planner
   that turns a prompt into a `SceneSpec` locally. Agents authoring
   `SceneSpec` directly is the intended primary use.
2. **Style network** (`src/brain/nn.ts`) — a small trainable MLP mapping a
   prompt embedding to style parameters (camera drift, palette shift,
   motion energy, depth spread). Architecture and training loop included
   for experimentation: `npm run train`.

## Examples

- `examples/lighting.mts` — mathematical 3D lighting, sphere + bevelled block
- `examples/sunset.mts` — planner sunset over ocean
- `examples/flower.mts` — flower blooming, three petal layers unfurling
- `examples/illusion.mts` — rotating broken rings, cafe-wall bars
- `examples/science.mts` — double-slit interference, Bohr atom, spacetime curvature

## Limits

- **CPU time.** Software rendering cost scales with resolution, frame
  count, node count, blur and grain. Local machine decides; no hosted cap.
- **No video container.** APNG is native output; MP4/WebM via ffmpeg.
- **No text rendering.** No font rasterizer yet.
- **No anti-aliasing.** Edges are hard; supersample at 2x and downscale.

## Licence

MIT. Use it, edit it, ship it — keep the copyright notice.
