import { describe, expect, it } from 'vitest';
import { match, QUESTIONS } from '../../src/lib/match';
import { briefText, estimate, validate, whatsappLink, type Brief } from '../../src/lib/brief';
import { streak } from '../../src/lib/log';
import { toSTL } from '../../src/lib/stl';
import { buildSeats, buildVoiceCells, cellHeight, TOP } from '../../src/world/layout';
import { VoiceBus } from '../../src/world/VoiceBus';
import { INITIATIVES } from '../../src/data/initiatives';

describe('matching', () => {
  it('puts founders with ideas in the start-up group', () => expect(match({ who: 'founder', goal: 'build', rhythm: 'weekly' })[0].initiative.id).toBe('startup'));
  it('puts nervous students in fluency', () => expect(match({ who: 'student', goal: 'speak', rhythm: 'weekly' })[0].initiative.id).toBe('fluency'));
  it('gives three distinct, relevant results for all 75 answers', () => {
    for (const [who] of QUESTIONS[0].options) for (const [goal] of QUESTIONS[1].options) for (const [rhythm] of QUESTIONS[2].options) {
      const m = match({ who, goal, rhythm }); expect(new Set(m.map((x) => x.initiative.id)).size).toBe(3);
      expect(m[0].initiative.goals).toContain(goal);
    }
  });
  it('can reach every one of the thirteen groups', () => {
    const seen = new Set<string>(); for (const [who] of QUESTIONS[0].options) for (const [goal] of QUESTIONS[1].options) for (const [rhythm] of QUESTIONS[2].options) match({ who, goal, rhythm }).forEach((m) => seen.add(m.initiative.id));
    expect(INITIATIVES.map((i) => i.id).filter((i) => !seen.has(i))).toEqual([]);
  });
});
describe('brief', () => {
  const b: Brief = { side: 'college', org: 'Test College', name: 'Asha', city: 'Pune', people: 60, days: 3, picks: ['New Delhi immersion'], note: 'Q&A + 50% off?' };
  it('prices an immersion from the published rate', () => { expect(estimate(b)).toBe(540000); expect(briefText(b)).toContain('₹5,40,000'); expect(estimate({ ...b, picks: ['Internships'] })).toBeNull(); });
  it('lists every missing field', () => expect(Object.keys(validate({ ...b, org: ' ', name: '', city: '', picks: [] })).sort()).toEqual(['city', 'name', 'org', 'picks']));
  it('round-trips awkward characters through the link', () => expect(new URL(whatsappLink(b)).searchParams.get('text')).toBe(briefText(b)));
});
describe('streak', () => {
  const now = new Date(2026, 11, 24, 21), on = (d: number, h = 10) => ({ at: new Date(2026, 11, d, h).toISOString(), topic: '', overall: 50 });
  it('counts days, not speeches', () => expect(streak([on(22), on(23), on(23, 12), on(24)], now)).toBe(3));
  it('is not broken until a whole day is missed', () => { expect(streak([on(22), on(23)], now)).toBe(2); expect(streak([on(22)], now)).toBe(0); });
});
describe('world data', () => {
  it('fills the well from the bottom, within budget', () => {
    const s = buildSeats(400); expect(s).toHaveLength(400); expect(s[0].ring).toBeLessThan(2); expect(s.at(-1)!.y).toBe(TOP);
    expect(buildSeats(400)).toEqual(s);
  });
  it('voice cells never overlap', () => { const c = buildVoiceCells(); expect(new Set(c.map((x) => `${x.x.toFixed(3)},${x.z.toFixed(3)}`)).size).toBe(c.length); });
  it('the voice reaches higher rings later', () => {
    const v = new VoiceBus(); v.level = 1; for (let i = 0; i < 12; i++) v.tick(1 / 60);
    expect(v.rings[0]).toBeGreaterThan(0.5); expect(v.rings[8]).toBe(0); for (let i = 0; i < 90; i++) v.tick(1 / 60); expect(v.rings[8]).toBeGreaterThan(0.4);
  });
  it('silence leaves open water', () => expect(cellHeight(0)).toBe(0));
  it('writes a well-formed STL', () => {
    const b = toSTL([{ x: 0, z: 0, h: 1 }, { x: 1, z: 0, h: 0 }]); const n = new DataView(b).getUint32(80, true);
    expect(n).toBe(24); expect(b.byteLength).toBe(84 + n * 50);
  });
});
