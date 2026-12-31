/** Builds every model, traces soft sky light into it and writes compact files. Run: npm run bake */
import { mkdirSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { gzipSync } from "node:zlib";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { BufferAttribute, BufferGeometry, DoubleSide, Ray, Vector3 } from "three";
import { MeshBVH } from "three-mesh-bvh";
import { backdrop, city, type Style } from "./city.ts";
import { bills, earnings, goal, houses, KINDS, plaza } from "./forms.ts";
import { Kit, M } from "./kit.ts";

const OUT = new URL("../../src/client/world/models/", import.meta.url), RAYS = +(process.env.RAYS ?? 56);
interface Job { name: string; make: (k: Kit) => unknown; flat?: boolean }
const JOBS: Job[] = [
  ...(["newyork", "harbor"] as Style[]).flatMap((s): Job[] => [{ name: `city-${s}`, make: (k) => city(k, s) }, { name: `far-${s}`, make: (k) => k.chunk("far", () => backdrop(k, s)) }]),
  ...KINDS.map((kind): Job => ({ name: `goal-${kind}`, make: (k) => { k.chunk("body", () => goal(k, kind, false)); k.chunk("bones", () => goal(k, kind, true)); } })),
  { name: "plaza", make: (k) => k.chunk("body", () => plaza(k, 17, 11, true)) },
  { name: "earnings", make: (k) => { k.chunk("body", () => earnings(k)); } }, { name: "bills", make: (k) => { k.chunk("body", () => bills(k)); } }, { name: "houses", make: (k) => { k.chunk("body", () => houses(k)); } },
];

function run(job: Job) {
  const k = new Kit(), meta = job.make(k), n = k.mat.length, far = job.name.startsWith("far");
  const pos = new Float32Array(k.pos), index = new Uint32Array((n / 4) * 6); for (let q = 0; q < n / 4; q++) index.set([0, 1, 2, 0, 2, 3].map((i) => q * 4 + i), q * 6);
  // Frames and movable roofs must not darken the finished floors.
  const bones = k.chunks.find((c) => c.name === "bones"), solid: number[] = []; for (let q = 0; q < n / 4; q++) if (!(bones && q >= bones.from) && k.floor[q * 4] !== 100) solid.push(q);
  const geo = new BufferGeometry(); geo.setAttribute("position", new BufferAttribute(pos, 3)); const tri = new Uint32Array(solid.length * 6); solid.forEach((q, i) => tri.set(index.subarray(q * 6, q * 6 + 6), i * 6)); geo.setIndex(new BufferAttribute(tri, 1));
  const bvh = new MeshBVH(geo, { maxLeafSize: 6 } as never), ray = new Ray(), ao = new Float32Array(n), t = new Vector3(), b = new Vector3(), N = new Vector3(), under = job.name.startsWith("city") || far ? -1.2 : -1.2;
  const dirs = Array.from({ length: RAYS }, (_, i) => { const u = (i + 0.5) / RAYS, a = i * 2.399963, r = Math.sqrt(u); return [Math.cos(a) * r, Math.sqrt(1 - u), Math.sin(a) * r] as const; });
  const trace = (x: number, y: number, z: number, nx: number, ny: number, nz: number, few: boolean) => {
    N.set(nx, ny, nz).normalize(); t.set(Math.abs(N.y) > 0.9 ? 1 : 0, Math.abs(N.y) > 0.9 ? 0 : 1, 0).cross(N).normalize(); b.crossVectors(N, t); let sum = 0, all = 0;
    for (let i = 0; i < RAYS; i += few ? 3 : 1) {
      const [p, q, r] = dirs[i]!; ray.direction.set(t.x * p + N.x * q + b.x * r, t.y * p + N.y * q + b.y * r, t.z * p + N.z * q + b.z * r); ray.origin.set(x, y, z).addScaledVector(N, 0.012); all++;
      const hit = bvh.raycastFirst(ray, DoubleSide, 0, 40), dn = ray.direction.y; const open = dn < 0 ? 0.42 + 0.3 * Math.max(0, 1 + dn * 2) : 0.72 + 0.28 * Math.min(1, dn * 2);
      sum += hit ? 0.5 * Math.min(1, hit.distance / 7) * open : open;
    }
    return sum / all;
  };
  const keep: number[] = [];
  for (let q = 0; q < n / 4; q++) {
    const c = [0, 1, 2].map((a) => (pos[q * 12 + a]! + pos[q * 12 + 3 + a]! + pos[q * 12 + 6 + a]! + pos[q * 12 + 9 + a]!) / 4) as [number, number, number], soft = k.soft[q * 4] === 1, free = (bones && q >= bones.from) || k.floor[q * 4] === 100;
    if (free) { ao.fill(0.86, q * 4, q * 4 + 4); keep.push(q); continue; }
    if (soft) { const v = trace(c[0], c[1], c[2], k.nor[q * 12]!, k.nor[q * 12 + 1]!, k.nor[q * 12 + 2]!, true); ao.fill(v, q * 4, q * 4 + 4); keep.push(q); continue; }
    let top = 0; for (let i = 0; i < 4; i++) { const v = q * 4 + i, s = 0.06, p = (a: number) => pos[v * 3 + a]! * (1 - s) + c[a]! * s; ao[v] = trace(p(0), p(1), p(2), k.nor[v * 3]!, k.nor[v * 3 + 1]!, k.nor[v * 3 + 2]!, false); top = Math.max(top, ao[v]!); }
    const mid = trace(c[0], c[1], c[2], k.nor[q * 12]!, k.nor[q * 12 + 1]!, k.nor[q * 12 + 2]!, true);
    // Faces that never see the light are inside something: leave them out, but keep the cores, which cast shadows.
    if (Math.max(top, mid) > 0.035 || (k.mat[q * 4] === M.roof && !k.F)) keep.push(q);
  }
  const map = new Map(k.chunks.map((c) => [c, keep.filter((q) => q >= c.from && q < c.to).length])), v = keep.length * 4, S = 230;
  const P = new Int16Array(v * 3), NN = new Int8Array(v * 3), D = new Uint8Array(v * 5), W = new Int16Array(v); let o = 0;
  const scale = far ? 180 : S;
  for (const q of keep) { const l = q * 4, turn = ao[l]! + ao[l + 2]! < ao[l + 1]! + ao[l + 3]! ? 1 : 0; for (let j = 0; j < 4; j++) { const i = l + ((j + turn) % 4); for (let a = 0; a < 3; a++) { P[a * v + o] = Math.round(pos[i * 3 + a]! * scale); NN[a * v + o] = Math.round(k.nor[i * 3 + a]! * 127); } D[o] = Math.round(Math.min(1, ao[i]!) * 255); D[v + o] = k.mat[i]!; D[2 * v + o] = Math.round(k.glow[i]! * 255); D[3 * v + o] = k.part[i]!; D[4 * v + o] = k.floor[i]!; W[o] = k.win[i]!; o++; } }
  if (Math.max(...[...keep].map((q) => Math.abs(pos[q * 12]!))) * scale > 32767) throw new Error(job.name + " is too wide for its scale");
  let at = 0; const chunks = k.chunks.map((c) => { const len = map.get(c)!, r = { name: c.name, from: at, count: len }; at += len; return r; }), r3 = (x: number) => Math.round(x * 1000) / 1000;
  const head = Buffer.from(JSON.stringify({ v, scale, chunks, windows: k.windows.flat().map(r3), meta })), pad = Buffer.alloc((4 - ((head.length + 4) % 4)) % 4, 32), size = Buffer.alloc(4); size.writeUInt32LE(head.length + pad.length);
  writeFileSync(new URL(job.name + ".bin", OUT), gzipSync(Buffer.concat([size, head, pad, Buffer.from(P.buffer), Buffer.from(W.buffer), Buffer.from(NN.buffer), Buffer.from(D.buffer)]), { level: 9 }));
  return `${job.name}: ${n / 4} faces, kept ${keep.length}, windows ${k.windows.length}`;
}
if (isMainThread) {
  mkdirSync(OUT, { recursive: true }); const only = process.argv.slice(2), names = JOBS.map((j) => j.name).filter((n) => !only.length || only.some((o) => n.includes(o))), t0 = Date.now(); let next = 0;
  await Promise.all(Array.from({ length: Math.min(cpus().length, names.length) }, () => new Promise<void>((done, fail) => { const w = new Worker(new URL(import.meta.url), { workerData: 1 }), give = () => (next < names.length ? w.postMessage(names[next++]) : (w.terminate(), done())); w.on("message", (m) => { if (m) console.log(m, `${((Date.now() - t0) / 1000).toFixed(0)}s`); give(); }); w.on("error", fail); })));
} else { void workerData; parentPort!.on("message", (name: string) => parentPort!.postMessage(run(JOBS.find((j) => j.name === name)!))); parentPort!.postMessage(""); }
