import { useCallback, useEffect, useRef, useState } from 'react';
import { useWorld } from '../world/useWorld';
import { canTranscribe, listen, playEcho, playSample, type Lang, type Session } from '../lib/capture';
import { analyse, loudness, pitchTone, type Frame, type Report } from '../lib/speech';
import { addEntry, readLog, streak, type Entry } from '../lib/log';
import { SAMPLE_SECONDS } from '../data/sample';
import { nextTopic } from '../data/topics';
import { shareCard } from '../lib/card';
import { toSTL } from '../lib/stl';
import { buildVoiceCells, cellHeight } from '../world/layout';

const LENGTH = 30;
type Phase = 'idle' | 'asking' | 'count' | 'live' | 'working' | 'done';
const CELLS = buildVoiceCells();
const save = (blob: Blob, name: string) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };

/** Captions fill one line and then start a fresh one, so words never slide sideways while being read. */
const captionLine = (text: string) => {
  let line = ''; for (const w of text.split(' ')) line = line && line.length + w.length > 40 ? w : `${line} ${w}`.trim(); return line;
};

export function Speak() {
  const { world } = useWorld();
  const [phase, setPhase] = useState<Phase>('idle');
  const [topic, setTopic] = useState(() => nextTopic());
  const [lang, setLang] = useState<Lang>('en');
  const [count, setCount] = useState(3);
  const [left, setLeft] = useState(LENGTH);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [report, setReport] = useState<Report | null>(null);
  const [sample, setSample] = useState(false);
  const [audio, setAudio] = useState<Blob | null>(null);
  const [echoing, setEchoing] = useState(false);
  const [log, setLog] = useState<Entry[]>(readLog);
  const [card, setCard] = useState<string | null>(null);
  const session = useRef<Session | null>(null), frames = useRef<Frame[]>([]), levels = useRef<number[]>([]), title = useRef<HTMLHeadingElement>(null);
  const live = useRef(world); useEffect(() => { live.current = world; if (world && levels.current.length) { world.clearPrint(); levels.current.forEach((l, i) => world.setCell(i, l, 0.35)); } }, [world]);
  const run = useRef(0), stopEcho = useRef<(() => void) | null>(null), finishing = useRef(false), head = useRef<HTMLHeadingElement>(null);

  const quiet = useCallback(() => { if (live.current) live.current.bus.level = 0; title.current?.style.removeProperty('--v'); }, []);
  // The take ends only when the page is left. The 3D world may arrive mid-take, and must not cancel it.
  useEffect(() => () => { run.current++; session.current?.cancel(); stopEcho.current?.(); }, []);
  useEffect(() => () => { if (world) { world.bus.level = 0; world.hidePrint(); world.setAside(false); } }, [world]);
  useEffect(() => { world?.setAside(phase === 'done'); if (phase === 'done') head.current?.focus(); }, [phase, world]);

  const onFrame = useCallback((f: Frame) => {
    if (f.t > LENGTH) return;
    frames.current.push(f); const l = loudness(f.rms);
    const w = live.current; if (w) w.bus.level = l;
    title.current?.style.setProperty('--v', l.toFixed(3));
    const i = Math.floor((f.t / LENGTH) * CELLS.length), from = levels.current.length;
    for (let k = from; k <= i && k < CELLS.length; k++) { levels.current[k] = l; w?.setCell(k, l, pitchTone(f.pitch)); }
  }, []);

  const finish = useCallback(async (asSample: boolean, about: string) => {
    if (finishing.current || !session.current) return; finishing.current = true;
    const id = run.current; setPhase('working');
    const r = await session.current.stop(); session.current = null; quiet();
    if (id !== run.current) return;
    const rep = analyse(frames.current, r.transcript, Math.min(LENGTH, r.duration), lang);
    setReport(rep); setAudio(r.audio); setText(r.transcript ?? ''); setPhase('done');
    if (!asSample && rep.overall > 0) setLog(addEntry({ at: new Date().toISOString(), topic: about, overall: rep.overall }));
  }, [lang, quiet]);

  const begin = async (asSample: boolean) => {
    const id = ++run.current; stopEcho.current?.(); finishing.current = false; setError(''); setSample(asSample); setReport(null); setText(''); setCard(null); setAudio(null); frames.current = []; levels.current = []; world?.clearPrint();
    let on = false; const h = { onFrame: (f: Frame) => { if (on) onFrame(f); }, onText: (t: string) => { if (on) setText(t); } };
    const about = asSample ? 'The best teacher you had outside a classroom' : topic; setTopic(about);
    try {
      if (!asSample) { setPhase('asking'); // ask first, so the countdown never runs behind a permission prompt
        const probe = await navigator.mediaDevices?.getUserMedia({ audio: true }); probe?.getTracks().forEach((t) => t.stop()); }
      if (id !== run.current) return;
      setPhase('count');
      for (const n of [3, 2, 1]) { setCount(n); await new Promise((ok) => setTimeout(ok, 750)); if (id !== run.current) return; }
      const s = await (asSample ? playSample(h) : listen(lang, h));
      if (id !== run.current) { s.cancel(); return; }
      session.current = s; on = true; setLeft(LENGTH); setPhase('live');
      const t0 = performance.now();
      const tick = setInterval(() => {
        if (id !== run.current || finishing.current) { clearInterval(tick); return; }
        const rest = LENGTH - (performance.now() - t0) / 1000; setLeft(Math.max(0, Math.ceil(rest)));
        if (rest <= 0 || (asSample && LENGTH - rest >= SAMPLE_SECONDS)) { clearInterval(tick); void finish(asSample, about); }
      }, 200);
    } catch (e) {
      if (id !== run.current) return;
      const n = e instanceof DOMException ? e.name : '';
      setPhase('idle'); world?.hidePrint();
      setError(n === 'NotAllowedError' ? 'The microphone is blocked. Allow it from the icon beside the address bar, then try again.' : n === 'NotFoundError' ? 'No microphone found. Plug one in, or watch the sample speech.' : e instanceof Error ? e.message : 'The microphone did not start. Try again.');
    }
  };
  const again = () => { run.current++; stopEcho.current?.(); setEchoing(false); world?.hidePrint(); setReport(null); setCard(null); setTopic(nextTopic(topic)); setPhase('idle'); };
  const echo = async () => {
    if (echoing) { stopEcho.current?.(); setEchoing(false); quiet(); return; }
    if (!audio) return; setEchoing(true);
    try { stopEcho.current = await playEcho(audio, (r) => { if (world) world.bus.level = loudness(r); }); setTimeout(() => setEchoing(false), (report!.duration + 2.8) * 1000); } catch { setEchoing(false); setError('This take could not be played back.'); }
  };
  const makeCard = async () => {
    const c = await shareCard(world, levels.current, topic, report!, sample); const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/png')); if (!blob) return;
    setCard(c.toDataURL('image/jpeg', 0.85)); save(blob, 'interactup-voiceprint.png');
  };
  const model = () => save(new Blob([toSTL(CELLS.map((c, i) => ({ x: c.x, z: c.z, h: cellHeight(levels.current[i] ?? 0) })))], { type: 'model/stl' }), 'interactup-voiceprint.stl');
  const days = streak(log);

  if (phase === 'done' && report) {
    const s = report.scores;
    return (
      <div className="dock">
        <div className="panel" data-ui>
          <h1 ref={head} tabIndex={-1}>{report.overall ? 'The well heard you.' : 'The well stayed quiet.'}</h1>
          {sample && <p className="tag">Sample speech, not a real person’s score</p>}
          <p className="score"><strong>{report.overall}</strong> out of 100</p>
          <dl className="bars">
            <Bar name="Flow" v={s.flow} note={`${report.pauses.length} ${report.pauses.length === 1 ? 'pause' : 'pauses'}`} />
            <Bar name="Pace" v={s.pace} note={report.wpm != null ? `${report.wpm} words a minute` : 'needs a transcript'} />
            <Bar name="Colour" v={s.colour} note={report.pitchRange != null ? `${report.pitchRange.toFixed(0)} semitones of pitch` : 'pitch unclear'} />
            <Bar name="Clean" v={s.clean} note={report.fillerCount != null ? `${report.fillerCount} filler ${report.fillerCount === 1 ? 'word' : 'words'}` : 'needs a transcript'} />
          </dl>
          <ul className="advice">{report.advice.map((a) => <li key={a}>{a}</li>)}</ul>
          <div className="row"><button className="btn" onClick={again}>New topic</button>{audio && <button className="btn quiet" onClick={echo}>{echoing ? 'Stop the echo' : 'Hear it echo'}</button>}</div>
          <h2>Keep your voiceprint</h2>
          <p>Time runs outward from the speaker. Height is loudness, gold is higher pitch, open water is silence.</p>
          <div className="row"><button className="btn quiet" onClick={makeCard}>Save as picture</button><button className="btn quiet" onClick={model}>Save for 3D printing</button></div>
          {card && <img className="card" src={card} alt={`Voiceprint card for “${topic}”`} />}
          {text && <details><summary>Read the transcript</summary><p>{text}</p></details>}
          {!sample && log.length > 0 && <p className="hint">{log.length} {log.length === 1 ? 'speech' : 'speeches'} so far{days > 1 ? `, ${days} days in a row` : ''}. Saved on this device only.</p>}
          {error && <p className="error" role="alert">{error}</p>}
          <p><a href="#/circles">Practise this with other people</a></p>
        </div>
      </div>
    );
  }
  return (
    <div className={`booth ${phase}`}>
      <div className="topic">
        {phase === 'count' ? <p className="count" aria-live="assertive">{count}</p> : <h1 ref={title}>{topic}</h1>}
        {phase === 'live' && <p className="said" aria-hidden="true">{captionLine(text)}</p>}
      </div>
      <div className="controls panel" data-ui>
        {phase === 'idle' && (<>
          <p>Thirty seconds, no preparation. Speak, and watch your voice climb the well.</p>
          <div className="row"><button className="btn" onClick={() => begin(false)}>Start speaking</button><button className="btn quiet" onClick={() => setTopic(nextTopic(topic))}>Change topic</button><button className="btn quiet" onClick={() => begin(true)}>Watch a sample</button></div>
          <div className="small"><label>I’ll speak in <select value={lang} onChange={(e) => setLang(e.target.value as Lang)}><option value="en">English</option><option value="hi">Hindi</option></select></label>
            <span>{canTranscribe() ? 'Audio stays in this tab. Your browser may use its own online service for the transcript.' : 'Audio stays in this tab. This browser can’t transcribe, so pace and filler words are skipped.'}</span></div>
          {days > 0 && <p className="hint">{days === 1 ? 'You spoke recently. Come back tomorrow for two in a row.' : `${days} days in a row. Keep going.`}</p>}
          {error && <p className="error" role="alert">{error}</p>}
        </>)}
        {phase === 'asking' && <p role="status">Allow the microphone to begin.</p>}
        {phase === 'count' && <p>Take a breath.</p>}
        {phase === 'live' && <div className="row live"><strong className="clock" role="timer">{left}</strong><span>{sample ? 'Sample speech playing' : 'Listening'}</span><button className="btn" onClick={() => finish(sample, topic)}>Finish now</button></div>}
        {phase === 'working' && <p role="status">Listening back…</p>}
      </div>
    </div>
  );
}

function Bar({ name, v, note }: { name: string; v: number | null; note: string }) {
  return <div><dt>{name}</dt><dd><i style={{ width: `${v ?? 0}%` }} /><b>{v ?? '–'}</b><span>{note}</span></dd></div>;
}
