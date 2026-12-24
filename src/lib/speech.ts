/** Everything the speaking score is made of. Pure functions: no browser APIs, fully unit-tested. */
export interface Frame { t: number; rms: number; pitch: number | null }
export interface Pause { at: number; length: number }
export interface Report {
  duration: number; talkRatio: number; words: number | null; wpm: number | null;
  fillers: { word: string; count: number }[]; fillerCount: number | null;
  pauses: Pause[]; longestPause: number; pitchRange: number | null; swing: number;
  scores: { flow: number; pace: number | null; colour: number; clean: number | null };
  overall: number; advice: string[];
}

const FILLERS: Record<string, string[]> = {
  en: ['um', 'umm', 'uh', 'uhh', 'erm', 'hmm', 'like', 'basically', 'actually', 'literally', 'you know', 'i mean', 'sort of', 'kind of'],
  hi: ['मतलब', 'वो', 'अच्छा', 'हम्म', 'matlab', 'basically', 'actually', 'like'],
};
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function countFillers(text: string, lang: 'en' | 'hi' = 'en') {
  const t = ` ${text.toLowerCase().replace(/[.,!?;:"“”।]/g, ' ').replace(/\s+/g, ' ')} `;
  return FILLERS[lang]
    .map((word) => ({ word, count: (t.match(new RegExp(`(?<=\\s)${esc(word)}(?=\\s)`, 'gu')) ?? []).length }))
    .filter((f) => f.count > 0).sort((a, b) => b.count - a.count);
}
export const countWords = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

/** Loudness 0..1 with a noise floor and a gentle curve, so quiet speakers still move the well. */
export const loudness = (rms: number) => Math.min(1, Math.max(0, (rms - 0.006) / 0.16)) ** 0.55;

/** Normalised autocorrelation, limited to the range of a speaking voice. */
export function detectPitch(buf: Float32Array, rate: number): number | null {
  const min = Math.floor(rate / 420), max = Math.min(Math.floor(rate / 70), buf.length >> 1), n = buf.length - max;
  let energy = 0; for (let i = 0; i < n; i++) energy += buf[i] * buf[i];
  if (energy / n < 1e-4) return null;
  const score = new Float32Array(max + 1); let best = 0;
  for (let lag = min; lag <= max; lag++) {
    let sum = 0, e = 0;
    for (let i = 0; i < n; i += 2) { sum += buf[i] * buf[i + lag]; e += buf[i + lag] * buf[i + lag]; }
    score[lag] = (2 * sum) / (energy + 2 * e + 1e-9) * 1; if (score[lag] > best) best = score[lag];
  }
  if (best < 0.3) return null;
  for (let lag = min + 1; lag < max; lag++) if (score[lag] > best * 0.9 && score[lag] >= score[lag - 1] && score[lag] >= score[lag + 1]) return rate / lag;
  return null;
}

/** 0..1 position of a pitch inside a speaking voice's usual span, on a log scale. */
export const pitchTone = (hz: number | null) => (hz ? Math.min(1, Math.max(0, Math.log2(hz / 90) / Math.log2(340 / 90))) : 0.35);

const quantile = (s: number[], q: number) => s[Math.min(s.length - 1, Math.floor(q * s.length))];
const clamp = (x: number) => Math.round(Math.min(100, Math.max(0, x)));

export function analyse(frames: Frame[], transcript: string | null, duration: number, lang: 'en' | 'hi' = 'en'): Report {
  const levels = frames.map((f) => f.rms).sort((a, b) => a - b);
  const loud = levels.length ? quantile(levels, 0.9) : 0;
  const gate = Math.max(0.008, loud * 0.18);
  const voiced = frames.filter((f) => f.rms > gate);
  const talkRatio = frames.length ? voiced.length / frames.length : 0;

  const pauses: Pause[] = []; let start: number | null = null;
  const first = voiced[0]?.t ?? duration, last = voiced.at(-1)?.t ?? 0;
  for (const f of frames) {
    if (f.t < first || f.t > last) continue;
    if (f.rms <= gate) start ??= f.t;
    else if (start != null) { if (f.t - start >= 0.5) pauses.push({ at: start, length: f.t - start }); start = null; }
  }
  if (voiced.length && duration - last > 2.5) pauses.push({ at: last, length: duration - last });
  const longestPause = pauses.reduce((m, p) => Math.max(m, p.length), 0);

  const p = voiced.flatMap((f) => (f.pitch ? [f.pitch] : [])).sort((a, b) => a - b);
  const pitchRange = p.length > 12 ? 12 * Math.log2(quantile(p, 0.9) / quantile(p, 0.1)) : null;
  const v = voiced.map((f) => f.rms).sort((a, b) => a - b);
  const swing = v.length ? 20 * Math.log10(quantile(v, 0.9) / Math.max(1e-4, quantile(v, 0.2))) : 0;

  const words = transcript?.trim() ? countWords(transcript) : null;
  const wpm = words != null && duration > 3 ? Math.round((words / duration) * 60) : null;
  const fillers = words != null ? countFillers(transcript!, lang) : [];
  const fillerCount = words != null ? fillers.reduce((a, f) => a + f.count, 0) : null;

  const silent = voiced.length < 10;
  const flow = silent ? 0 : clamp(100 - Math.max(0, longestPause - 1) * 16 - Math.max(0, pauses.length - 4) * 6 - Math.max(0, 0.5 - talkRatio) * 90);
  const pace = wpm == null || silent ? null : clamp(wpm < 110 ? 100 - (110 - wpm) * 1.1 : wpm > 165 ? 100 - (wpm - 165) * 1.1 : 100);
  const colour = silent ? 0 : clamp((pitchRange ?? 3) * 8 + Math.min(24, swing) * 1.6);
  const clean = fillerCount == null ? null : clamp(100 - (fillerCount / Math.max(1, words!)) * 420);
  const parts = [flow, colour, pace, clean].filter((x): x is number => x != null);
  const overall = silent ? 0 : clamp(parts.reduce((a, b) => a + b, 0) / parts.length);

  const advice: string[] = [];
  if (silent) advice.push('We barely heard you. Move closer to the microphone, or check which input your browser is using.');
  else {
    if (longestPause > 2) advice.push(`Your longest silence was ${longestPause.toFixed(1)} seconds. When you get stuck, repeat your last sentence out loud: the next idea usually follows.`);
    if (wpm != null && wpm > 165) advice.push(`At ${wpm} words a minute, listeners are chasing you. Finish a sentence, breathe, then start the next.`);
    if (wpm != null && wpm < 110) advice.push(`At ${wpm} words a minute you have room to say more. Give one example from your own week.`);
    if (fillers[0]?.count >= 2) advice.push(`You said “${fillers[0].word}” ${fillers[0].count} times. Try leaving the gap silent instead.`);
    if (pitchRange != null && pitchRange < 5) advice.push('Your pitch stayed level. Pick one word per sentence and lift it.');
    if (swing < 7) advice.push('Your volume stayed even. Drop almost to a whisper before your main point.');
    if (!advice.length) advice.push('Steady pace, few fillers, real variety. Next time, open with a question and see if it still holds.');
  }
  return { duration, talkRatio, words, wpm, fillers, fillerCount, pauses, longestPause, pitchRange, swing, scores: { flow, pace, colour, clean }, overall, advice: advice.slice(0, 3) };
}

/** A repeatable, clearly labelled sample so the stage can be tried without a microphone. */
export const SAMPLE_TEXT = 'My grandmother never learned to read but she could hold a whole street with one story. She would start softly so that you had to lean in. Then she would stop. And you know in that silence everyone waited. I think that is what speaking is. It is not being loud. It is making people want the next sentence. So today I am going to borrow her trick and I am going to begin quietly.';
export function sampleFrame(t: number): Frame {
  const phrase = 0.5 + 0.5 * Math.sin(t * 1.25 - 1.2), gap = (t % 5.3) > 4.55 || t < 0.4 ? 0 : 1;
  const syll = Math.abs(Math.sin(t * 9.1)) * (0.6 + 0.4 * Math.sin(t * 2.7 + 1));
  const arc = 0.35 + 0.65 * Math.min(1, t / 22);
  const rms = gap * (0.012 + 0.15 * arc * syll * (0.35 + 0.65 * phrase));
  return { t, rms, pitch: rms > 0.02 ? 150 + 75 * phrase * arc + 22 * Math.sin(t * 5) : null };
}
