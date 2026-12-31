/**
 * Offline trainer for the style network. Run with:  npx tsx src/brain/train.ts
 *
 * It learns prompt-embedding → style-parameter mapping from a small labelled
 * set. Replace DATASET with real examples (prompt, cameraDrift, paletteShift,
 * motionEnergy, depthSpread) and re-run to get weights worth shipping.
 */
import { MLP, embed, forward, initMLP } from './nn';

const DATASET: { prompt: string; target: number[] }[] = [
  { prompt: 'a calm sunset over the ocean', target: [-0.2, 0.6, -0.5, 0.2] },
  { prompt: 'a chaotic neon city at night', target: [0.7, -0.8, 0.9, 0.8] },
  { prompt: 'a slow drifting cloud', target: [0.1, 0.1, -0.8, 0.3] },
  { prompt: 'a fast bouncing ball', target: [0.0, 0.0, 0.9, 0.1] },
  { prompt: 'a deep space nebula', target: [0.3, -0.4, 0.2, 0.9] },
];

function mse(m: MLP, lr: number): number {
  let loss = 0;
  for (const ex of DATASET) {
    const x = embed(ex.prompt);
    const y = forward(m, x);
    for (let i = 0; i < y.length; i++) {
      const err = y[i] - ex.target[i];
      loss += err * err;
      // crude gradient step on the last layer only — enough to demonstrate
      const last = m.layers[m.layers.length - 1];
      last.b[i] -= lr * err;
      for (let k = 0; k < last.w[i].length; k++) last.w[i][k] -= lr * err * x[k];
    }
  }
  return loss / DATASET.length;
}

const net = initMLP([16, 32, 16, 4], 42);
for (let epoch = 0; epoch < 2000; epoch++) {
  const l = mse(net, 0.01);
  if (epoch % 200 === 0) console.log(`epoch ${epoch} loss ${l.toFixed(4)}`);
}
console.log(JSON.stringify(net));
