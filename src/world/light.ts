import * as THREE from 'three';

/** One moment of the day. Everything in the scene is lit from the interpolated value of these. */
export interface Moment {
  top: THREE.Color; mid: THREE.Color; horizon: THREE.Color; sun: THREE.Color; sunI: number; az: number; el: number;
  sky: THREE.Color; bounce: number; lamp: number; fog: number;
}
const c = (h: string) => new THREE.Color(h);
const m = (top: string, mid: string, horizon: string, sun: string, sunI: number, az: number, el: number, sky: string, bounce: number, lamp: number, fog: number): Moment =>
  ({ top: c(top), mid: c(mid), horizon: c(horizon), sun: c(sun), sunI, az, el, sky: c(sky), bounce, lamp, fog });

/** 0 = lamp-lit before dawn, 1 = full morning. */
const DAY: Moment[] = [
  m('#02425f', '#d9546a', '#ff9a45', '#ff9a5c', 0.6, 2.55, 0.42, '#4fa3b5', 0.5, 1.6, 0.005),
  m('#0b7fa6', '#ff9f8f', '#ffc26b', '#ffb070', 2.6, 2.3, 0.62, '#8cc4c6', 1.1, 0.8, 0.005),
  m('#0a8fc4', '#7fd0dd', '#ffdcae', '#ffd9a8', 3.6, 1.9, 0.85, '#9ccbd8', 1.5, 0.15, 0.0045),
];
const out = m('#000', '#000', '#000', '#000', 0, 0, 0, '#000', 0, 0, 0);

export function momentAt(t: number): Moment {
  const x = Math.min(0.9999, Math.max(0, t)) * (DAY.length - 1), i = Math.floor(x), f = x - i, a = DAY[i], b = DAY[i + 1];
  for (const k of ['top', 'mid', 'horizon', 'sun', 'sky'] as const) out[k].copy(a[k]).lerp(b[k], f);
  for (const k of ['sunI', 'az', 'el', 'bounce', 'lamp', 'fog'] as const) out[k] = a[k] + (b[k] - a[k]) * f;
  return out;
}
export const sunDirection = (mo: Moment, v: THREE.Vector3) =>
  v.set(Math.sin(mo.az) * Math.cos(mo.el), Math.sin(mo.el), Math.cos(mo.az) * Math.cos(mo.el));
