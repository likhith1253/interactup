import { describe, expect, it } from 'vitest';
import { analyse, countFillers, detectPitch, loudness, sampleFrame, SAMPLE_TEXT, type Frame } from '../../src/lib/speech';

const talk = (secs: number, rms: (t: number) => number, pitch: (t: number) => number | null = () => 180): Frame[] =>
  Array.from({ length: secs * 25 }, (_, i) => ({ t: i / 25, rms: rms(i / 25), pitch: pitch(i / 25) }));
const words = (n: number) => Array.from({ length: n }, (_, i) => `word${i}`).join(' ');

describe('fillers', () => {
  it('counts whole words and phrases only', () => {
    expect(countFillers('Um, like, you know, I likely said um. Umbrella!')).toEqual([{ word: 'um', count: 2 }, { word: 'like', count: 1 }, { word: 'you know', count: 1 }]);
  });
  it('counts back-to-back repeats', () => expect(countFillers('um um um')[0].count).toBe(3));
  it('counts Hindi fillers', () => expect(countFillers('मतलब मैं मतलब यही कह रहा था', 'hi')[0]).toEqual({ word: 'मतलब', count: 2 }));
});

describe('pitch', () => {
  for (const hz of [95, 140, 220, 330]) it(`finds ${hz} Hz in a harmonic tone`, () => {
    const b = Float32Array.from({ length: 2048 }, (_, i) => { const p = (2 * Math.PI * hz * i) / 48000; return 0.3 * (Math.sin(p) + 0.5 * Math.sin(2 * p) + 0.3 * Math.sin(3 * p)); });
    expect(Math.abs(detectPitch(b, 48000)! - hz) / hz).toBeLessThan(0.03);
  });
  it('returns null for silence and for noise', () => {
    expect(detectPitch(new Float32Array(2048), 48000)).toBeNull();
    let s = 1; const n = Float32Array.from({ length: 2048 }, () => ((s = (s * 16807) % 2147483647) / 2147483647 - 0.5) * 0.4);
    expect(detectPitch(n, 48000)).toBeNull();
  });
});

describe('report', () => {
  it('measures pace from the transcript', () => expect(analyse(talk(30, () => 0.1), words(70), 30).wpm).toBe(140));
  it('finds a pause and its length', () => {
    const r = analyse(talk(20, (t) => (t > 8 && t < 11 ? 0 : 0.1)), null, 20);
    expect(r.pauses).toHaveLength(1); expect(r.longestPause).toBeCloseTo(3, 0); expect(r.advice[0]).toContain('silence');
  });
  it('omits pace and fillers without a transcript rather than guessing', () => {
    const r = analyse(talk(20, () => 0.1), null, 20);
    expect([r.wpm, r.fillerCount, r.scores.pace, r.scores.clean]).toEqual([null, null, null, null]); expect(r.overall).toBeGreaterThan(0);
  });
  it('scores silence as zero and says why', () => { const r = analyse(talk(10, () => 0.001), null, 10); expect(r.overall).toBe(0); expect(r.advice[0]).toContain('microphone'); });
  it('survives an empty take', () => expect(analyse([], null, 0).overall).toBe(0));
  it('rewards varied pitch over a monotone', () => {
    const flat = analyse(talk(20, () => 0.1), null, 20), lively = analyse(talk(20, () => 0.1, (t) => 180 + 70 * Math.sin(t)), null, 20);
    expect(lively.scores.colour).toBeGreaterThan(flat.scores.colour);
  });
  it('penalises rushing and fillers', () => {
    expect(analyse(talk(30, () => 0.1), words(120), 30).scores.pace!).toBeLessThan(40);
    expect(analyse(talk(30, () => 0.1), 'um so um like '.repeat(15), 30).scores.clean).toBe(0);
  });
  it('keeps every score between 0 and 100 on the sample', () => {
    const r = analyse(Array.from({ length: 750 }, (_, i) => sampleFrame(i / 25)), SAMPLE_TEXT, 30);
    for (const v of [r.overall, ...Object.values(r.scores)]) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(100); }
  });
});
it('loudness ignores room noise and never exceeds 1', () => { expect(loudness(0.004)).toBe(0); expect(loudness(0.9)).toBe(1); expect(loudness(0.03)).toBeGreaterThan(0.25); });
