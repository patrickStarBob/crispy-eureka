# Headless Animation Engine

Mathematical CPU animation engine for agents: 2D, 2.5D and 3D lighting/shading from scene mathematics. Easy animation without GPU or AI video generation.

A headless mathematical animation engine for agents, running locally on CPU. An agent
authors a scene graph (or uses the deterministic planner); a software rasterizer renders
it to PNG or animated APNG. No browser, no canvas, no GPU, no native dependencies.
Hosting or serving it is up to the user.

```
prompt ──► deterministic planner (or agent-authored SceneSpec)
              │
              ▼
        SceneSpec (JSON)
              │
              ▼
   timeline ─► projection ─► software rasterizer ─► PNG / APNG
```

## What's in the engine

| Area | What it does |
| --- | --- |
| **Scene graph** | Nodes with `x, y, z, rotation, scale, opacity, blur`, nesting via `children` |
| **2.5D camera** | Perspective projection (`focal`), depth-based scaling and parallax from `z` |
| **Shapes** | `circle`, `rect` (with corner radius), `polygon`, `line` (thick polyline) |
| **Paints** | Solid, linear gradient, radial gradient, procedural fBm texture |
| **Shading** | Sphere normals for circles, bevel normals for rects/polygons, Lambert diffuse + Blinn-Phong specular |
| **Effects** | Drop shadow, box blur, per-node opacity, blend modes (`normal`, `add`, `multiply`, `screen`, `overlay`) |
| **Timeline** | Keyframe tracks per node property, easings: `linear`, `easeIn`, `easeOut`, `easeInOut`, `bounce`, `elastic`, `back`, `step` |
| **Output** | PNG (single frame) and APNG (animation), encoded in pure JS with `CompressionStream` |

## The "neural network" part — read this

There are two brains, and they are not the same thing:

1. **The planner** (`src/brain/planner.ts`) — a deterministic procedural planner that
   turns a prompt into a `SceneSpec` locally. Agents can also author `SceneSpec` JSON
   directly, which is the intended primary use.
2. **The style network** (`src/brain/nn.ts`) — a real, trainable MLP (16→32→16→4) that maps
   a prompt embedding to continuous style parameters (camera drift, palette shift, motion
   energy, depth spread). **The shipped weights are seeded pseudo-random and untrained.**
   Run `npm run train` after replacing `DATASET` in `src/brain/train.ts` with real labelled
   examples to get weights worth using.

The architecture and training loop are included for experimentation.

## Running locally

```bash
npm install
npm run example:lighting
npm run example:sunset
npm run example:flower
npm run example:science
```

Examples write PNG/APNG beside their scripts. Convert APNG to MP4 with ffmpeg if needed:

```bash
ffmpeg -i examples/flower.apng -c:v libx264 -pix_fmt yuv420p flower.mp4
```

## Limits

- **CPU time.** Software rendering cost scales with resolution, frame count, node count,
  blur and grain. No hosted frame cap: local machine decides.
- **No video container.** APNG is native output. MP4/WebM via ffmpeg.
- **No text rendering.** No font rasterizer yet.
- **No anti-aliasing.** Edges are hard; supersample by rendering at 2x and downscaling.

## SceneSpec reference

```jsonc
{
  "width": 480, "height": 270, "fps": 24, "duration": 3,
  "background": { "type": "linear", "x0": 0, "y0": 0, "x1": 0, "y1": 270,
                  "stops": [{ "t": 0, "color": "#0b1026" }, { "t": 1, "color": "#1b2a4a" }] },
  "camera": { "x": 0, "y": 0, "z": 0, "focal": 600 },
  "nodes": [{
    "id": "sun",
    "shape": {
      "type": "circle", "r": 40,
      "paint": { "type": "radial", "cx": 0, "cy": 0, "r": 40,
                 "stops": [{ "t": 0, "color": "#fff3b0" }, { "t": 1, "color": "#ff8c42" }] },
      "shade": { "light": [0.4, -0.6, 0.7], "ambient": 0.35, "diffuse": 0.8,
                 "specular": 0.6, "shininess": 32 },
      "shadow": { "dx": 0, "dy": 8, "blur": 12, "color": "#000000", "alpha": 0.35 }
    },
    "x": 0, "y": -40, "z": 0, "rotation": 0, "scale": 1, "opacity": 1
  }],
  "tracks": [{
    "target": "sun", "property": "y",
    "keys": [{ "t": 0, "v": -40, "ease": "easeOut" }, { "t": 3, "v": -80, "ease": "easeInOut" }]
  }]
}
```

Animatable properties: `x`, `y`, `z`, `rotation`, `scale`, `opacity`, `blur`.
Camera tracks use the target id `__camera__`.

## Examples

- `examples/lighting.mts` — mathematical 3D lighting on simple shapes
- `examples/sunset.mts` — planner sunset scene
- `examples/flower.mts` — flower blooming, layered petals
- `examples/illusion.mts` — optical illusion, rotating rings and cafe-wall bars
- `examples/science.mts` — double-slit interference, Bohr atom, spacetime curvature
