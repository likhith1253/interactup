/** Carries loudness outward: each ring of the well hears the centre a little later than the one below. */
export const RING_DELAY = 0.13;
const SIZE = 256, RATE = 60;

export class VoiceBus {
  readonly rings = new Float32Array(12);
  private buf = new Float32Array(SIZE);
  private head = 0;
  private acc = 0;
  private smooth = 0;
  level = 0;

  tick(dt: number) {
    this.smooth += (this.level - this.smooth) * Math.min(1, dt * (this.level > this.smooth ? 22 : 7));
    this.acc += Math.min(dt, 0.25);
    while (this.acc >= 1 / RATE) {
      this.acc -= 1 / RATE;
      this.head = (this.head + 1) % SIZE;
      this.buf[this.head] = this.smooth;
    }
    for (let i = 0; i < this.rings.length; i++) {
      const back = Math.round(i * RING_DELAY * RATE);
      this.rings[i] = this.buf[(this.head - back + SIZE) % SIZE] * (1 - i * 0.045);
    }
  }
}
