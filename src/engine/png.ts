import type { Surface } from './raster';

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function concat(parts: Uint8Array[]): Uint8Array {
  let len = 0;
  for (const p of parts) len += p.length;
  const out = new Uint8Array(len);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

function u32(n: number): Uint8Array {
  const b = new Uint8Array(4);
  new DataView(b.buffer).setUint32(0, n >>> 0);
  return b;
}

function u16(n: number): Uint8Array {
  const b = new Uint8Array(2);
  new DataView(b.buffer).setUint16(0, n & 0xffff);
  return b;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const typeBytes = new Uint8Array(4);
  for (let i = 0; i < 4; i++) typeBytes[i] = type.charCodeAt(i);
  const body = concat([typeBytes, data]);
  return concat([u32(data.length), body, u32(crc32(body))]);
}

async function deflate(data: Uint8Array): Promise<Uint8Array> {
  const cs = new CompressionStream('deflate');
  const writer = cs.writable.getWriter();
  writer.write(data);
  writer.close();
  const buf = await new Response(cs.readable).arrayBuffer();
  return new Uint8Array(buf);
}

const SIGNATURE = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

function ihdr(width: number, height: number): Uint8Array {
  return chunk(
    'IHDR',
    concat([u32(width), u32(height), new Uint8Array([8, 6, 0, 0, 0])]),
  );
}

function scanlines(s: Surface): Uint8Array {
  const stride = s.width * 4;
  const raw = new Uint8Array((stride + 1) * s.height);
  let p = 0;
  for (let y = 0; y < s.height; y++) {
    raw[p++] = 0; // filter: None
    raw.set(s.data.subarray(y * stride, (y + 1) * stride), p);
    p += stride;
  }
  return raw;
}

export async function encodePNG(s: Surface): Promise<Uint8Array> {
  const idat = await deflate(scanlines(s));
  return concat([SIGNATURE, ihdr(s.width, s.height), chunk('IDAT', idat), chunk('IEND', new Uint8Array(0))]);
}

export async function encodeAPNG(frames: Surface[], fps: number): Promise<Uint8Array> {
  if (frames.length === 0) throw new Error('no frames');
  const w = frames[0].width;
  const h = frames[0].height;
  const parts: Uint8Array[] = [SIGNATURE, ihdr(w, h)];
  parts.push(chunk('acTL', concat([u32(frames.length), u32(0)])));

  let seq = 0;
  for (let i = 0; i < frames.length; i++) {
    const fctl = concat([
      u32(seq++),
      u32(w),
      u32(h),
      u32(0),
      u32(0),
      u16(1),
      u16(fps),
      new Uint8Array([0, 0]), // dispose: NONE, blend: SOURCE
    ]);
    parts.push(chunk('fcTL', fctl));
    const idat = await deflate(scanlines(frames[i]));
    if (i === 0) {
      parts.push(chunk('IDAT', idat));
    } else {
      parts.push(chunk('fdAT', concat([u32(seq++), idat])));
    }
  }
  parts.push(chunk('IEND', new Uint8Array(0)));
  return concat(parts);
}
