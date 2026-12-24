import { useEffect, useState } from 'react';
import { useWorldLoader, WorldContext } from './world/useWorld';
import type { Scene } from './world/World';
import { Home } from './pages/Home';
import { Speak } from './pages/Speak';
import { Circles } from './pages/Circles';
import { Partner } from './pages/Partner';
import { Community } from './pages/Community';

const ROUTES: { id: Scene; label: string; title: string }[] = [
  { id: 'home', label: 'The well', title: 'InteractUp: your voice goes up from here' },
  { id: 'speak', label: 'Speak', title: 'Speak for 30 seconds | InteractUp' },
  { id: 'circles', label: 'Find your circle', title: 'Find your circle | InteractUp' },
  { id: 'partner', label: 'Partner', title: 'For colleges and companies | InteractUp' },
  { id: 'community', label: 'Community', title: 'Community | InteractUp' },
];
const PAGES = { home: Home, speak: Speak, circles: Circles, partner: Partner, community: Community };
const parse = (): Scene => { const h = location.hash.replace(/^#\/?/, '').split('?')[0]; return ROUTES.some((r) => r.id === h) ? (h as Scene) : 'home'; };

export function App() {
  const [route, setRoute] = useState<Scene>(parse);
  const [open, setOpen] = useState(false);
  const { canvas, world, status } = useWorldLoader();
  useEffect(() => {
    const on = () => { setRoute(parse()); setOpen(false); window.scrollTo(0, 0); document.getElementById('main')?.focus({ preventScroll: true }); };
    addEventListener('hashchange', on); return () => removeEventListener('hashchange', on);
  }, []);
  useEffect(() => { document.title = ROUTES.find((r) => r.id === route)!.title; world?.setScene(route); }, [route, world]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  const Page = PAGES[route];
  return (
    <WorldContext.Provider value={{ world, status }}>
      <button className="skip" onClick={() => document.getElementById('main')?.focus()}>Skip to content</button>
      <div className={`backdrop ${status}`} aria-hidden="true"><canvas ref={canvas} hidden /></div>
      <header className="bar" data-ui>
        <a className="mark" href="#/home" aria-label="InteractUp, home">
          <svg viewBox="0 0 32 26" aria-hidden="true"><path d="M2 26v-6h5v-5h5v-5h8v5h5v5h5v6z" /><circle cx="16" cy="4" r="3.4" /></svg>
          <span>Interact<b>Up</b></span>
        </a>
        <button className="menu" aria-expanded={open} aria-controls="nav" onClick={() => setOpen(!open)}>{open ? 'Close' : 'Menu'}</button>
        <nav id="nav" className={open ? 'open' : ''} aria-label="Main">
          {ROUTES.map((r) => <a key={r.id} href={`#/${r.id}`} aria-current={r.id === route ? 'page' : undefined}>{r.label}</a>)}
        </nav>
      </header>
      <main id="main" tabIndex={-1} key={route} className={`page ${route}`}><Page /></main>
      {status === 'loading' && <p className="loading" role="status">Lighting the lamps…</p>}
    </WorldContext.Provider>
  );
}
