# Headless Animation Engine

Mathematical CPU animation engine for agents: 2D, 2.5D and 3D lighting/shading from scene mathematics. Easy animation without GPU or AI video generation.

A headless 2.5D animation engine that runs inside a Cloudflare Worker. You give it a
prompt; a planner turns that into a scene graph; a software rasterizer renders it to
PNG or animated APNG. No browser, no canvas, no native dependencies.

```
prompt ──► planner (Workers AI LLM, with deterministic fallback)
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

1. **The planner** (`src/brain/planner.ts`) — an LLM (Workers AI `llama-3.1-8b-instruct`)
   that turns a prompt into a `SceneSpec`. This is what actually drives the engine today.
   If Workers AI is unavailable it falls back to a deterministic procedural planner, so the
   endpoint never hard-fails.
2. **The style network** (`src/brain/nn.ts`) — a real, trainable MLP (16→32→16→4) that maps
   a prompt embedding to continuous style parameters (camera drift, palette shift, motion
   energy, depth spread). **The shipped weights are seeded pseudo-random and untrained.**
   Run `npm run train` after replacing `DATASET` in `src/brain/train.ts` with real labelled
   examples to get weights worth using.

I did not train a model for you — that needs a dataset and compute that don't exist in this
session. The architecture and the training loop are here so you can.

## API

### `POST /generate`

```json
{
  "prompt": "a calm sunset over the ocean with drifting particles",
  "width": 320,
  "height": 180,
  "fps": 12,
  "duration": 1,
  "format": "apng"
}
```

Returns `image/apng` (or `image/png` when `format: "png"` or only one frame).
Response headers: `x-plan-source` (`ai` or `fallback`), `x-frame-count`.

### `POST /plan`

Same body, returns the `SceneSpec` JSON instead of an image. Useful for debugging prompts.

### `GET /`

A minimal UI: type a prompt, get the animation back.

## Running it

```bash
npm install
npm run dev      # wrangler dev
npm run deploy   # wrangler deploy
```

## Limits you will hit

- **CPU time.** The Free plan gives 10 ms CPU per invocation. A 320×180 frame is already
  around that. Use small resolutions and few frames on Free, or move to Workers Paid
  (30 s CPU) for anything real.
- **Frame budget.** The worker caps output at 48 frames and 480×270 pixels per request.
- **No video container.** APNG is what you get. For MP4/WebM you need an encoder —
  ffmpeg in a Container, or Cloudflare Stream for delivery.
- **No text rendering.** There is no font rasterizer in the engine yet.
- **No anti-aliasing.** Edges are hard; supersample by rendering at 2× and downscaling if
  you need it.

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
