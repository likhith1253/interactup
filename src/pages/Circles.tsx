import { useEffect, useRef, useState } from 'react';
import { useWorld } from '../world/useWorld';
import { actionFor, INITIATIVES, STRANDS, type Strand } from '../data/initiatives';
import { match, QUESTIONS, type Answers, type Match } from '../lib/match';

export function Circles() {
  const { world, status } = useWorld();
  const [ans, setAns] = useState<Partial<Answers>>({});
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [strand, setStrand] = useState<Strand | null>(null);
  const [browse, setBrowse] = useState(false);
  const result = useRef<HTMLHeadingElement>(null);
  const step = Object.keys(ans).length;

  useEffect(() => { if (!world) return; world.onKite = (id) => { setOpen(id); setBrowse(true); }; return () => { world.onKite = undefined; world.setHover(null); }; }, [world]);
  useEffect(() => {
    if (!world) return;
    world.setPicks(browse ? (strand ? INITIATIVES.filter((i) => i.strand === strand).map((i) => i.id).slice(0, 3) : null) : matches ? matches.map((m) => m.initiative.id) : null);
  }, [world, matches, strand, browse]);
  useEffect(() => { if (matches && !browse) result.current?.focus(); }, [matches, browse]);
  useEffect(() => { if (open) document.getElementById(`i-${open}`)?.scrollIntoView({ block: 'nearest' }); world?.setHover(open); }, [open, world]);

  const answer = (key: string, value: string) => {
    const next = { ...ans, [key]: value }; setAns(next);
    if (Object.keys(next).length === QUESTIONS.length) setMatches(match(next as Answers));
  };
  const restart = () => { setAns({}); setMatches(null); setBrowse(false); };
  const q = QUESTIONS[Math.min(step, 2)];

  return (
    <div className="dock">
      <div className="panel" data-ui key={browse ? 'all' : matches ? 'matches' : 'ask'}>{/* a new step starts at its top */}
        {browse ? (
          <>
            <h1>All thirteen groups</h1>
            <div className="chips" role="group" aria-label="Filter groups">
              <button aria-pressed={!strand} onClick={() => setStrand(null)}>Everything</button>
              {(Object.keys(STRANDS) as Strand[]).map((s) => <button key={s} aria-pressed={strand === s} onClick={() => setStrand(s)}><i style={{ background: STRANDS[s].hex }} />{STRANDS[s].label}</button>)}
            </div>
            <ul className="list">
              {INITIATIVES.filter((i) => !strand || i.strand === strand).map((i) => {
                const a = actionFor(i), on = open === i.id;
                return (
                  <li key={i.id} id={`i-${i.id}`} onMouseEnter={() => world?.setHover(i.id)} onMouseLeave={() => world?.setHover(open)}>
                    <button aria-expanded={on} onClick={() => setOpen(on ? null : i.id)}><i style={{ background: STRANDS[i.strand].hex }} />{i.name}</button>
                    {on && <div><p>{i.line}</p><a href={a.href} target="_blank" rel="noreferrer">{a.label}<span className="sr"> for {i.name}</span></a></div>}
                  </li>
                );
              })}
            </ul>
            <button className="btn quiet" onClick={restart}>Help me choose</button>
          </>
        ) : matches ? (
          <>
            <h1 ref={result} tabIndex={-1}>These three came closer.</h1>
            <ol className="matches">
              {matches.map(({ initiative: i, because }) => { const a = actionFor(i); return (
                <li key={i.id} style={{ borderColor: STRANDS[i.strand].hex }} onMouseEnter={() => world?.setHover(i.id)} onMouseLeave={() => world?.setHover(null)}>
                  <h2>{i.name}</h2><p>{i.line}</p><p className="why">{because}</p>
                  <a href={a.href} target="_blank" rel="noreferrer">{a.label}<span className="sr"> for {i.name}</span></a>
                </li>); })}
            </ol>
            <div className="row"><button className="btn quiet" onClick={() => setBrowse(true)}>See all thirteen</button><button className="btn quiet" onClick={restart}>Start again</button></div>
          </>
        ) : (
          <>
            <h1>Which kite is yours?</h1>
            <p className="step">Question {step + 1} of 3</p>
            <fieldset key={q.key}><legend>{q.ask}</legend>
              <div className="opts">{q.options.map(([v, l]) => <button key={v} onClick={() => answer(q.key, v)}>{l}</button>)}</div>
            </fieldset>
            <div className="row">{step > 0 && <button className="btn quiet" onClick={() => { const n = { ...ans }; delete n[QUESTIONS[step - 1].key]; setAns(n); }}>Back</button>}
              <button className="btn quiet" onClick={() => setBrowse(true)}>Just show me all thirteen</button></div>
            {status === 'ready' && <p className="hint">Or pick a kite out of the sky.</p>}
          </>
        )}
      </div>
    </div>
  );
}
