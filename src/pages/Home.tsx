import { useEffect, useRef } from 'react';
import { useWorld } from '../world/useWorld';
import { LINKS } from '../data/initiatives';

const DEPTH = 21.6;
const DOORS = [
  { who: 'Students', line: 'Speak every week, work on live projects, find an internship and a few good friends.', href: '#/circles', go: 'Find your circle' },
  { who: 'Working professionals', line: 'Meet people outside your industry. Trade referrals, job moves and honest advice.', href: '#/circles', go: 'Find your circle' },
  { who: 'Colleges', line: 'Open a campus chapter with competitions, live projects and an immersion in New Delhi.', href: '#/partner', go: 'Plan a chapter' },
  { who: 'Companies', line: 'Brief a trained student team for audits, youth research or a campus launch.', href: '#/partner?for=company', go: 'Brief a team' },
];

export function Home() {
  const { world } = useWorld();
  const gauge = useRef<HTMLDivElement>(null), root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const on = () => {
      // Each section owns one camera stop, whatever its height, so words and picture always agree.
      const s = [...root.current!.querySelectorAll<HTMLElement>('section')], y = scrollY + innerHeight * 0.5;
      const mid = s.map((e) => e.offsetTop + e.offsetHeight / 2); mid[0] = innerHeight * 0.5; mid[mid.length - 1] = document.documentElement.scrollHeight - innerHeight * 0.5;
      let i = 0; while (i < mid.length - 2 && y > mid[i + 1]) i++;
      const raw = Math.min(1, Math.max(0, (y - mid[i]) / (mid[i + 1] - mid[i]))), f = raw * raw * (3 - 2 * raw);
      const p = (i + f) / (mid.length - 1);
      world?.setClimb(p); root.current!.style.setProperty('--p', p.toFixed(4));
      // A panel fades before it can slide under the header. It is always solid when centred. Panels taller than the screen are left alone.
      for (const e of root.current!.querySelectorAll<HTMLElement>('.panel, .hero > div')) {
        const r = e.getBoundingClientRect();
        e.style.opacity = r.height > innerHeight - 90 ? '' : String(Math.min(1, Math.max(0, 1 - (Math.min(100, (innerHeight - r.height) / 2 - 8) - r.top) / 50)));
      }
      const g = gauge.current; if (!g) return;
      g.style.setProperty('--p', String(p));
      const left = Math.max(0, DEPTH * (1 - p * 1.18));
      g.querySelector('span')!.textContent = left > 0.05 ? `${left.toFixed(1)} m below ground` : 'Ground level';
    };
    on(); addEventListener('scroll', on, { passive: true }); addEventListener('resize', on);
    return () => { removeEventListener('scroll', on); removeEventListener('resize', on); };
  }, [world]);

  return (
    <div ref={root}>
      <div className="gauge" ref={gauge} aria-hidden="true"><i /><span>21.6 m below ground</span></div>
      <section className="hero">
        <div>
          <h1>Your voice goes up from here.</h1>
          <p>InteractUp is a free community where 6,000+ young people learn to speak, lead and build. Everyone starts down by the water. Scroll to climb.</p>
          <div className="row"><a className="btn" href="#/speak">Speak for 30 seconds</a><a className="btn quiet" href="#/circles">Find your circle</a></div>
        </div>
      </section>
      <section className="left">
        <div className="panel">
          <h2>First, you’re the only one talking.</h2>
          <p>That’s the hard part, so we made it short. Take a surprise topic and thirty seconds. The well hears you ring by ring, and what you said becomes a shape you can keep.</p>
          <a className="btn" href="#/speak">Take the stage</a>
        </div>
      </section>
      <section className="right">
        <div className="panel">
          <h2>Then someone sits down to listen.</h2>
          <dl className="facts">
            <div><dt>members</dt><dd>6,000+</dd></div><div><dt>campuses reached</dt><dd>45+</dd></div>
            <div><dt>groups to join</dt><dd>13</dd></div><div><dt>to join, ever</dt><dd>₹0</dd></div>
          </dl>
        </div>
      </section>
      <section className="left">
        <div className="panel wide">
          <h2>People come down different stairs.</h2>
          <ul className="doors">{DOORS.map((d) => <li key={d.who}><h3>{d.who}</h3><p>{d.line}</p><a href={d.href}>{d.go}<span className="sr"> for {d.who.toLowerCase()}</span></a></li>)}</ul>
        </div>
      </section>
      <section className="low">
        <div className="panel">
          <h2>Thirteen kites, thirteen groups.</h2>
          <p>Debate, theatre, live audits, start-ups, or a circle that just talks. Answer three questions and the right ones fly closer.</p>
          <a className="btn" href="#/circles">See which are yours</a>
        </div>
      </section>
      <section className="end">
        <div className="panel">
          <h2>There’s a step here with your name on it.</h2>
          <div className="row"><a className="btn" href={LINKS.whatsapp} target="_blank" rel="noreferrer">Join on WhatsApp</a><a className="btn quiet" href="#/speak">Speak first</a></div>
        </div>
      </section>
    </div>
  );
}
