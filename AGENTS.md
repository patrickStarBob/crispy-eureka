# Agent guide
Headless mathematical animation engine. Agents author SceneSpec JSON or call the planner, render frames on CPU, encode PNG/APNG, convert to MP4 with ffmpeg if needed.
- Entry: `src/engine` (`renderScene`, `renderFrames`, `encodePNG`, `encodeAPNG`)
- Planner: `src/brain/planner.ts` (`fallbackScene`, `planScene`)
- Examples: `examples/lighting.mts`, `examples/sunset.mts`
- Deterministic, no GPU, no browser, no canvas.
