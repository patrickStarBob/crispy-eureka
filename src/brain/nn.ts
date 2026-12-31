/**
 * A tiny fully-connected network that maps a prompt embedding to continuous
 * style parameters (camera drift, palette shift, motion energy).
 *
 * It is real, trainable code — but the weights shipped here are seeded
 * pseudo-random until you run `train.ts` on your own data. The LLM planner is
 * what actually drives the scene today; this network is the hook for a
 * learned controller once you have a dataset.
 */

export interface Layer {
  w: number[][]; // w[out][in]
  b: number[];
}

export interface MLP {
  layers: Layer[];
}

function lcg(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function initMLP(sizes: number[], seed = 1): MLP {
  const rand = lcg(seed);
  const layers: Layer[] = [];
  for (let i = 0; i + 1 < sizes.length; i++) {
    const fanIn = sizes[i];
    const fanOut = sizes[i + 1];
    const scale = Math.sqrt(2 / fanIn);
    const w: number[][] = [];
    for (let o = 0; o < fanOut; o++) {
      const row: number[] = [];
      for (let k = 0; k < fanIn; k++) row.push((rand() * 2 - 1) * scale);
      w.push(row);
    }
    layers.push({ w, b: new Array(fanOut).fill(0) });
  }
  return { layers };
}

const relu = (x: number) => (x > 0 ? x : 0);
const tanh = (x: number) => Math.tanh(x);

export function forward(m: MLP, input: number[]): number[] {
  let a = input;
  for (let li = 0; li < m.layers.length; li++) {
    const layer = m.layers[li];
    const last = li === m.layers.length - 1;
    const out = new Array(layer.b.length);
    for (let o = 0; o < layer.b.length; o++) {
      let sum = layer.b[o];
      const row = layer.w[o];
      for (let k = 0; k < row.length; k++) sum += row[k] * a[k];
      out[o] = last ? tanh(sum) : relu(sum);
    }
    a = out;
  }
  return a;
}

/** Deterministic prompt → embedding. Same prompt always yields the same vector. */
export function embed(text: string, dims = 16): number[] {
  const v = new Array(dims).fill(0);
  const s = text.toLowerCase();
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    v[c % dims] += 1;
    v[(c * 7 + i) % dims] += 0.5;
  }
  const norm = Math.sqrt(v.reduce((a, b) => a + b * b, 0)) || 1;
  return v.map((x) => x / norm);
}

export interface StyleParams {
  cameraDrift: number; // -1..1
  paletteShift: number; // -1..1
  motionEnergy: number; // -1..1
  depthSpread: number; // -1..1
}

export function styleFromPrompt(m: MLP, prompt: string): StyleParams {
  const out = forward(m, embed(prompt));
  return {
    cameraDrift: out[0] ?? 0,
    paletteShift: out[1] ?? 0,
    motionEnergy: out[2] ?? 0,
    depthSpread: out[3] ?? 0,
  };
}
