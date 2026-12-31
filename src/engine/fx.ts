import { createSurface, boxBlur, composite } from './raster';
import type { Surface } from './raster';
// Post FX added locally: glow, vignette, grain, warm grade, supersample downscale
export function applyGlow(s: Surface, strength = 0.35, blur = 8) {
  const tmp: Surface = { width: s.width, height: s.height, data: new Uint8ClampedArray(s.data) };
  boxBlur(tmp, blur); composite(s, tmp, strength, 'screen');
}
export function applyVignette(s: Surface, strength = 0.45) {
  const { width: W, height: H, data } = s;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = (x / W - 0.5) * 2, dy = (y / H - 0.5) * 2;
    const d = Math.min(1, dx * dx + dy * dy);
    const f = 1 - strength * d * d, i = (y * W + x) * 4;
    data[i] *= f; data[i + 1] *= f; data[i + 2] *= f;
  }
}
export function applyGrain(s: Surface, amount = 6, seed = 1) {
  let h = seed * 2654435761 >>> 0; const d = s.data;
  for (let i = 0; i < d.length; i += 4) {
    h ^= h << 13; h ^= h >> 17; h ^= h << 5; h >>>= 0;
    const n = ((h % 1000) / 1000 - 0.5) * amount * 2;
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
  }
}
export function applyGrade(s: Surface, warm = 0.06, contrast = 1.05) {
  const d = s.data;
  for (let i = 0; i < d.length; i += 4) {
    d[i] = ((d[i] / 255 - 0.5) * contrast + 0.5 + warm) * 255;
    d[i + 1] = ((d[i + 1] / 255 - 0.5) * contrast + 0.5) * 255;
    d[i + 2] = ((d[i + 2] / 255 - 0.5) * contrast + 0.5 - warm) * 255;
  }
}
export function downscale2x(s: Surface): Surface {
  const W = Math.floor(s.width / 2), H = Math.floor(s.height / 2);
  const out = createSurface(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const o = (y * W + x) * 4;
    for (let c = 0; c < 4; c++) {
      let sum = 0;
      for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++)
        sum += s.data[((y * 2 + dy) * s.width + x * 2 + dx) * 4 + c];
      out.data[o + c] = sum / 4;
    }
  }
  return out;
}
export interface PostSpec { glow?: number; vignette?: number; grain?: number; warm?: number }
export function applyPost(s: Surface, post: PostSpec, frame = 0) {
  if (post.glow) applyGlow(s, post.glow);
  applyGrade(s, post.warm ?? 0.04);
  if (post.vignette) applyVignette(s, post.vignette);
  if (post.grain) applyGrain(s, post.grain, frame + 1);
}
