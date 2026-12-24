/** Binary STL of the voiceprint on a base plate, 1 unit = 10 mm, ready for a slicer. */
export interface Block { x: number; z: number; h: number }
const Q = [[0,2,1,0,3,2],[4,5,6,4,6,7],[0,1,5,0,5,4],[1,2,6,1,6,5],[2,3,7,2,7,6],[3,0,4,3,4,7]].flat();
export function toSTL(blocks: Block[], size = 0.46): ArrayBuffer {
  const max = blocks.reduce((m, b) => Math.max(m, Math.abs(b.x), Math.abs(b.z)), 0) + size;
  const boxes = [{ x: 0, z: 0, s: max, a: -0.3, b: 0 }, ...blocks.filter((b) => b.h > 0.02).map((b) => ({ x: b.x, z: b.z, s: size / 2, a: -0.01, b: b.h }))];
  const buf = new ArrayBuffer(84 + boxes.length * 12 * 50), v = new DataView(buf); v.setUint32(80, boxes.length * 12, true); let o = 84;
  for (const b of boxes) {
    const c = [b.a, b.b].flatMap((y) => [[-1,-1],[1,-1],[1,1],[-1,1]].map(([i, j]) => [b.x + i * b.s, -(b.z) + j * b.s, y]));
    for (let t = 0; t < 36; t += 3) { o += 12; for (let k = 0; k < 3; k++) for (const n of c[Q[t + k]]) { v.setFloat32(o, n * 10, true); o += 4; } o += 2; }
  }
  return buf;
}
