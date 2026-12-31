import { BufferAttribute, BufferGeometry, InstancedBufferAttribute, InstancedBufferGeometry, Sphere, Vector3 } from "three";

/** Baked files: `npm run bake` writes them, see scripts/bake. */
const FILES = import.meta.glob<string>("./models/*.bin", { query: "?url", import: "default", eager: true });
export interface Part { name: string; geometry: BufferGeometry }
export interface Model { parts: Part[]; windows: InstancedBufferGeometry; at: Float32Array; scale: number; meta: { spots?: Spot[]; span?: number } | null }
export interface Spot { m: number; x: number; w: number; h: number; d: number }
/** Numbers per window in the file: x y z yaw width height row kind seed part floor. */
export const PER = 11;

export async function load(name: string): Promise<Model> {
  const url = FILES[`./models/${name}.bin`]; if (!url) throw new Error("No model " + name);
  let buf = await fetch(url).then((r) => { if (!r.ok && r.status) throw new Error(`Model ${name}: ${r.status}`); return r.arrayBuffer(); });
  // The files are packed, so they stay small on any server. One that a server has already unpacked is read as it is.
  const mark = new Uint8Array(buf, 0, 2); if (mark[0] === 0x1f && mark[1] === 0x8b) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  const size = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, size))) as { v: number; scale: number; chunks: { name: string; from: number; count: number }[]; windows: number[]; meta: Model["meta"] };
  const v = head.v; let o = 4 + size; const P = new Int16Array(buf, o, v * 3); o += v * 6; const W = new Int16Array(buf, o, v); o += v * 2; const N = new Int8Array(buf, o, v * 3); o += v * 3; const D = new Uint8Array(buf, o, v * 5);
  const pos = new Int16Array(v * 4), nor = new Int8Array(v * 4), a = new Uint8Array(v * 4), b = new Int16Array(v * 2), index = new Uint32Array((v / 4) * 6);
  for (let i = 0; i < v; i++) {
    for (let k = 0; k < 3; k++) { pos[i * 4 + k] = P[k * v + i]!; nor[i * 4 + k] = N[k * v + i]!; }
    for (let k = 0; k < 4; k++) a[i * 4 + k] = D[k * v + i]!; b[i * 2] = W[i]!; b[i * 2 + 1] = D[4 * v + i]!;
  }
  for (let q = 0; q < v / 4; q++) { const l = q * 4, t = q * 6; index[t] = l; index[t + 1] = l + 1; index[t + 2] = l + 2; index[t + 3] = l; index[t + 4] = l + 2; index[t + 5] = l + 3; }
  const shared = { position: new BufferAttribute(pos, 4), normal: new BufferAttribute(nor, 4, true), aD: new BufferAttribute(a, 4), aE: new BufferAttribute(b, 2) }, idx = new BufferAttribute(index, 1);
  const parts = head.chunks.map((c) => {
    const g = new BufferGeometry(); for (const [k, at] of Object.entries(shared)) g.setAttribute(k, at); g.setIndex(idx); g.setDrawRange(c.from * 6, c.count * 6);
    const lo = new Vector3(1e9, 1e9, 1e9), hi = lo.clone().negate(), p = new Vector3(); for (let i = c.from * 4; i < (c.from + c.count) * 4; i++) { p.set(pos[i * 4]!, pos[i * 4 + 1]!, pos[i * 4 + 2]!); lo.min(p); hi.max(p); }
    g.boundingSphere = new Sphere(lo.clone().add(hi).multiplyScalar(0.5), lo.distanceTo(hi) / 2); return { name: c.name, geometry: g };
  });
  const n = head.windows.length / PER, at = new Float32Array(head.windows), w = new InstancedBufferGeometry(), iA = new Float32Array(n * 4), iB = new Float32Array(n * 4), iC = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const f = i * PER; iA.set(at.subarray(f, f + 4), i * 4); iB.set([at[f + 4]!, at[f + 5]!, at[f + 7]!, at[f + 8]!], i * 4); iC.set([at[f + 6]!, at[f + 9]!, at[f + 10]!], i * 3); }
  w.setAttribute("position", new BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3)); w.setIndex([0, 1, 2, 0, 2, 3]);
  w.setAttribute("iA", new InstancedBufferAttribute(iA, 4)); w.setAttribute("iB", new InstancedBufferAttribute(iB, 4)); w.setAttribute("iC", new InstancedBufferAttribute(iC, 3)); w.instanceCount = n;
  return { parts, windows: w, at, scale: head.scale, meta: head.meta };
}
