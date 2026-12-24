import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useWorld } from '../world/useWorld';
import { briefText, COLLEGE_PICKS, COMPANY_PICKS, estimate, IMMERSION, rupees, validate, whatsappLink, type Brief, type Side } from '../lib/brief';

const blank = (side: Side): Brief => ({ side, org: '', name: '', city: '', people: side === 'college' ? 60 : 25, days: 3, picks: [], note: '' });

export function Partner() {
  const { world } = useWorld();
  const [b, setB] = useState<Brief>(() => blank(location.hash.includes('for=company') ? 'company' : 'college'));
  const [tried, setTried] = useState(false);
  const [ready, setReady] = useState(false);
  const [note, setNote] = useState('');
  const form = useRef<HTMLFormElement>(null), head = useRef<HTMLHeadingElement>(null);
  const err = tried ? validate(b) : {}, cost = estimate(b), college = b.side === 'college';
  const set = <K extends keyof Brief>(k: K, v: Brief[K]) => setB((p) => ({ ...p, [k]: v }));
  useEffect(() => { world?.setHeadcount(b.people); return () => world?.setHeadcount(null); }, [world, b.people]);
  useEffect(() => { if (ready) head.current?.focus(); }, [ready]);

  const submit = (e: FormEvent) => {
    e.preventDefault(); setTried(true);
    if (Object.keys(validate(b)).length) { setTimeout(() => form.current?.querySelector<HTMLElement>('[aria-invalid=true], .bad button')?.focus()); return; }
    setReady(true); setNote('');
  };
  const copy = async () => { try { await navigator.clipboard.writeText(briefText(b)); setNote('Copied.'); } catch { setNote('Your browser blocked copying. Select the text above instead.'); } };
  const field = (k: 'org' | 'name' | 'city', label: string, auto: string) => (
    <div><label>{label}<input value={b[k]} autoComplete={auto} aria-invalid={!!err[k]} aria-describedby={err[k] ? `e-${k}` : undefined} onChange={(e) => set(k, e.target.value)} /></label>{err[k] && <em id={`e-${k}`}>{err[k]}</em>}</div>
  );

  return (
    <div className="dock">
      <div className="panel" data-ui key={ready ? 'brief' : 'form'}>{/* a new step starts at its top */}
        {ready ? (
          <>
            <h1 ref={head} tabIndex={-1}>Your brief is ready to send.</h1>
            <pre className="brief">{briefText(b)}</pre>
            <div className="row"><a className="btn" href={whatsappLink(b)} target="_blank" rel="noreferrer">Send on WhatsApp</a><button className="btn quiet" onClick={copy}>Copy text</button><button className="btn quiet" onClick={() => setReady(false)}>Edit</button></div>
            <p className="hint" role="status">{note || 'This opens a chat with the InteractUp team. Nothing is sent until you press send there.'}</p>
          </>
        ) : (
          <form ref={form} onSubmit={submit} noValidate>
            <h1>{college ? 'Bring your students.' : 'Brief a student team.'}</h1>
            <div className="chips" role="group" aria-label="I am from a"><button type="button" aria-pressed={college} onClick={() => { setB(blank('college')); setTried(false); }}>College</button><button type="button" aria-pressed={!college} onClick={() => { setB(blank('company')); setTried(false); }}>Company</button></div>
            <label className="range">{college ? 'How many students?' : 'How big a team?'}<output>{b.people}</output>
              <input type="range" min={college ? 20 : 5} max={college ? 400 : 200} step={5} value={b.people} onChange={(e) => set('people', +e.target.value)} /></label>
            <p className="hint">Every person you add takes a place in the well.</p>
            <fieldset className={err.picks ? 'bad' : ''}><legend>{college ? 'What interests you?' : 'What needs doing?'}</legend>
              <div className="chips">{(college ? COLLEGE_PICKS : COMPANY_PICKS).map((p) => <button type="button" key={p} aria-pressed={b.picks.includes(p)} onClick={() => set('picks', b.picks.includes(p) ? b.picks.filter((x) => x !== p) : [...b.picks, p])}>{p}</button>)}</div>{err.picks && <em>{err.picks}</em>}
            </fieldset>
            {college && b.picks.includes(IMMERSION) && (
              <div className="cost"><label className="range">Days in New Delhi<output>{b.days}</output><input type="range" min={2} max={7} value={b.days} onChange={(e) => set('days', +e.target.value)} /></label>
                <p><strong>From {rupees(cost!)}</strong> for {b.people} students, using the published starting price of ₹3,000 per student per day. The team confirms the final figure.</p></div>
            )}
            <div className="fields">{field('org', college ? 'College' : 'Company', 'organization')}{field('city', 'City', 'address-level2')}{field('name', 'Your name', 'name')}</div>
            <label>Anything else? (optional)<textarea rows={2} value={b.note} onChange={(e) => set('note', e.target.value)} /></label>
            <button className="btn">Write my brief</button>
          </form>
        )}
      </div>
    </div>
  );
}
