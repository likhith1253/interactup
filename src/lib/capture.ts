import { SAMPLE_SECONDS, SAMPLE_WORDS } from '../data/sample';
import { detectPitch, sampleFrame, type Frame } from './speech';

export type Lang = 'en' | 'hi';
interface Result { transcript: string | null; audio: Blob | null; duration: number }
export interface Session { stop(): Promise<Result>; cancel(): void }
interface Handlers { onFrame(f: Frame): void; onText(t: string): void }

type Recog = { lang: string; continuous: boolean; interimResults: boolean; start(): void; stop(): void; abort(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onerror: (() => void) | null; onend: (() => void) | null };
const RecogCtor = () => (window as unknown as Record<string, (new () => Recog) | undefined>)['SpeechRecognition'] ?? (window as unknown as Record<string, (new () => Recog) | undefined>)['webkitSpeechRecognition'];
export const canTranscribe = () => !!RecogCtor();

export async function listen(lang: Lang, h: Handlers): Promise<Session> {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser cannot open a microphone here. A secure (https) address is needed.');
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: false } });
  const ctx = new AudioContext(); await ctx.resume();
  const an = ctx.createAnalyser(); an.fftSize = 2048; an.smoothingTimeConstant = 0; ctx.createMediaStreamSource(stream).connect(an);
  const buf = new Float32Array(an.fftSize), t0 = performance.now();
  const timer = setInterval(() => {
    an.getFloatTimeDomainData(buf); let s = 0; for (const x of buf) s += x * x;
    h.onFrame({ t: (performance.now() - t0) / 1000, rms: Math.sqrt(s / buf.length), pitch: detectPitch(buf, ctx.sampleRate) });
  }, 40);

  let text = '', on = true, rec: Recog | null = null; const Ctor = RecogCtor();
  if (Ctor) {
    let done = '', tries = 0, began = 0; rec = new Ctor(); rec.lang = lang === 'hi' ? 'hi-IN' : 'en-IN'; rec.continuous = rec.interimResults = true;
    rec.onresult = (e) => { text = `${done} ${Array.from(e.results).map((r) => r[0].transcript).join(' ')}`.trim(); h.onText(text); };
    rec.onerror = () => {};
    // Chrome ends a session after a long pause, so restart it, but give up if it keeps failing (some phones share one mic).
    rec.onend = () => { if (!on) return; done = text; tries = performance.now() - began < 1500 ? tries + 1 : 0; if (tries > 2) return; began = performance.now(); try { rec!.start(); } catch { /* already restarting */ } };
    began = performance.now(); try { rec.start(); } catch { rec = null; }
  }
  const chunks: Blob[] = []; let mr: MediaRecorder | null = null;
  try { mr = new MediaRecorder(stream); mr.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); }; mr.start(); } catch { mr = null; }
  const close = () => { on = false; clearInterval(timer); stream.getTracks().forEach((t) => t.stop()); void ctx.close(); };
  return {
    cancel() { rec?.abort(); if (mr?.state === 'recording') mr.stop(); close(); },
    async stop() {
      const duration = (performance.now() - t0) / 1000; on = false; clearInterval(timer); rec?.stop();
      const audio = await new Promise<Blob | null>((ok) => { if (!mr || mr.state !== 'recording') return ok(null); mr.onstop = () => ok(new Blob(chunks, { type: mr!.mimeType })); mr.stop(); });
      if (rec) await new Promise((ok) => setTimeout(ok, 700)); // the last words arrive late
      close(); return { transcript: text || null, audio, duration };
    },
  };
}

/** The sample is heard as well as seen. If sound cannot start, it still plays silently. */
export async function playSample(h: Handlers): Promise<Session> {
  const voice = new Audio('./sample.mp3');
  await Promise.race([voice.play().catch(() => {}), new Promise((ok) => setTimeout(ok, 1500))]);
  const t0 = performance.now(), now = () => (performance.now() - t0) / 1000;
  const said = (t: number) => SAMPLE_WORDS.filter((w) => w[1] <= t).map((w) => w[0]).join(' ');
  const timer = setInterval(() => { const t = now(); h.onFrame(sampleFrame(t)); h.onText(said(t)); }, 40);
  const end = () => { clearInterval(timer); voice.pause(); };
  return { cancel: end, async stop() { end(); return { transcript: said(now()), audio: null, duration: Math.min(now(), SAMPLE_SECONDS) }; } };
}

/** Plays a take back through a synthesised stone-well reverb; reports level so the crowd reacts again. */
export async function playEcho(blob: Blob, onLevel: (rms: number) => void): Promise<() => void> {
  const ctx = new AudioContext(), src = ctx.createBufferSource(); src.buffer = await ctx.decodeAudioData(await blob.arrayBuffer());
  const len = ctx.sampleRate * 2.8, ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c); let lp = 0;
    for (let i = 0; i < len; i++) { const t = i / ctx.sampleRate; lp += ((Math.random() * 2 - 1) - lp) * Math.max(0.08, 0.6 - t * 0.3); d[i] = lp * Math.exp(-2.4 * t); }
    [0.047, 0.083, 0.131, 0.19].forEach((t, k) => { d[Math.floor((t + c * 0.007) * ctx.sampleRate)] += 0.7 / (k + 1); });
  }
  const conv = ctx.createConvolver(); conv.buffer = ir; const wet = ctx.createGain(); wet.gain.value = 0.9; const an = ctx.createAnalyser(); an.fftSize = 1024;
  src.connect(ctx.destination); src.connect(conv).connect(wet).connect(ctx.destination); src.connect(an);
  const buf = new Float32Array(1024), timer = setInterval(() => { an.getFloatTimeDomainData(buf); let s = 0; for (const x of buf) s += x * x; onLevel(Math.sqrt(s / 1024)); }, 40);
  let ended = false; const stop = () => { if (ended) return; ended = true; clearInterval(timer); onLevel(0); try { src.stop(); } catch { /* not started */ } setTimeout(() => void ctx.close(), 50); };
  src.onended = () => { clearInterval(timer); onLevel(0); setTimeout(stop, 2800); }; src.start(); return stop;
}
