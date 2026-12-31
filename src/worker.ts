import { renderScene, renderFrames, encodePNG, encodeAPNG } from './engine';
import type { SceneSpec } from './engine';
import { planScene } from './brain/planner';

export interface Env {
  AI?: any;
}

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'content-type',
  'access-control-allow-methods': 'GET,POST,OPTIONS',
};

const MAX_PIXELS = 480 * 270;
const MAX_FRAMES = 48;

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { 'content-type': 'application/json', ...CORS },
  });
}

function clampInt(v: unknown, min: number, max: number, dflt: number): number {
  const n = typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : dflt;
  return n < min ? min : n > max ? max : n;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: CORS });
    }

    if (url.pathname === '/health') {
      return json({ ok: true, engine: 'anim-engine', version: '0.1.0' });
    }

    if (url.pathname === '/' && request.method === 'GET') {
      return new Response(UI_HTML, {
        headers: { 'content-type': 'text/html; charset=utf-8' },
      });
    }

    if (url.pathname === '/generate' && request.method === 'POST') {
      let body: any;
      try {
        body = await request.json();
      } catch {
        return json({ error: 'invalid JSON body' }, 400);
      }

      const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';
      if (!prompt) return json({ error: 'prompt is required' }, 400);

      // keep the render inside a sane budget
      let width = clampInt(body.width, 64, 960, 320);
      let height = clampInt(body.height, 64, 960, 180);
      if (width * height > MAX_PIXELS) {
        const k = Math.sqrt(MAX_PIXELS / (width * height));
        width = Math.max(64, Math.floor(width * k));
        height = Math.max(64, Math.floor(height * k));
      }

      const fps = clampInt(body.fps, 1, 30, 12);
      const duration = clampInt(body.duration, 1, 10, 1);
      const format = body.format === 'png' ? 'png' : 'apng';

      const { scene, source } = await planScene(prompt, env, { width, height, fps, duration });

      const totalFrames = Math.max(1, Math.round(scene.duration * scene.fps));
      const frameCount = Math.min(totalFrames, MAX_FRAMES);

      if (format === 'png' || frameCount === 1) {
        const surface = renderScene(scene, scene.duration / 2);
        const png = await encodePNG(surface);
        return new Response(png, {
          headers: {
            'content-type': 'image/png',
            'cache-control': 'no-store',
            'x-plan-source': source,
            ...CORS,
          },
        });
      }

      const frames = renderFrames({ ...scene, duration: frameCount / scene.fps });
      const apng = await encodeAPNG(frames, scene.fps);
      return new Response(apng, {
        headers: {
          'content-type': 'image/apng',
          'cache-control': 'no-store',
          'x-plan-source': source,
          'x-frame-count': String(frames.length),
          ...CORS,
        },
      });
    }

    if (url.pathname === '/plan' && request.method === 'POST') {
      let body: any;
      try {
        body = await request.json();
      } catch {
        return json({ error: 'invalid JSON body' }, 400);
      }
      const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';
      if (!prompt) return json({ error: 'prompt is required' }, 400);
      const { scene, source } = await planScene(prompt, env, {});
      return json({ source, scene });
    }

    return json({ error: 'not found' }, 404);
  },
} satisfies { fetch: (req: Request, env: Env) => Promise<Response> };

const UI_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>2.5D Animation Engine</title>
<style>
  :root { color-scheme: dark; }
  body { margin: 0; font: 15px/1.5 system-ui, sans-serif; background: #0b0d12; color: #e6e8ee; }
  main { max-width: 760px; margin: 0 auto; padding: 32px 20px; }
  h1 { font-size: 20px; margin: 0 0 4px; }
  p.sub { color: #8b93a7; margin: 0 0 20px; }
  textarea { width: 100%; box-sizing: border-box; min-height: 84px; padding: 12px;
    border-radius: 10px; border: 1px solid #2a2f3d; background: #12151d; color: #e6e8ee;
    font: inherit; resize: vertical; }
  .row { display: flex; gap: 10px; margin-top: 12px; flex-wrap: wrap; }
  input[type=number] { width: 84px; padding: 8px; border-radius: 8px; border: 1px solid #2a2f3d;
    background: #12151d; color: #e6e8ee; font: inherit; }
  button { padding: 10px 18px; border-radius: 10px; border: 0; background: #f6821f;
    color: #1a1206; font-weight: 600; cursor: pointer; }
  button:disabled { opacity: .5; cursor: default; }
  #out { margin-top: 24px; }
  #out img { max-width: 100%; border-radius: 10px; border: 1px solid #2a2f3d; display: block; }
  #meta { color: #8b93a7; font-size: 13px; margin-top: 8px; }
</style>
</head>
<body>
<main>
  <h1>2.5D Animation Engine</h1>
  <p class="sub">Describe a scene. The planner builds a scene graph, the engine renders it headlessly.</p>
  <textarea id="prompt" placeholder="a calm sunset over the ocean with drifting particles"></textarea>
  <div class="row">
    <input id="width" type="number" value="320" min="64" max="960" title="width" />
    <input id="height" type="number" value="180" min="64" max="960" title="height" />
    <input id="fps" type="number" value="12" min="1" max="30" title="fps" />
    <input id="duration" type="number" value="1" min="1" max="10" title="duration (s)" />
    <button id="go">Generate</button>
  </div>
  <div id="out"></div>
</main>
<script>
const go = document.getElementById('go');
const out = document.getElementById('out');
go.addEventListener('click', async () => {
  go.disabled = true;
  out.innerHTML = '<div id="meta">Rendering…</div>';
  try {
    const res = await fetch('/generate', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        prompt: document.getElementById('prompt').value,
        width: +document.getElementById('width').value,
        height: +document.getElementById('height').value,
        fps: +document.getElementById('fps').value,
        duration: +document.getElementById('duration').value,
      }),
    });
    if (!res.ok) throw new Error(await res.text());
    const blob = await res.blob();
    const img = document.createElement('img');
    img.src = URL.createObjectURL(blob);
    out.innerHTML = '';
    out.appendChild(img);
    const meta = document.createElement('div');
    meta.id = 'meta';
    meta.textContent = 'planner: ' + (res.headers.get('x-plan-source') || '?') +
      ' · frames: ' + (res.headers.get('x-frame-count') || '1');
    out.appendChild(meta);
  } catch (e) {
    out.innerHTML = '<div id="meta">Error: ' + e.message + '</div>';
  } finally {
    go.disabled = false;
  }
});
</script>
</body>
</html>`;
