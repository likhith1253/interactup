import { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { World } from './World';

export type Status = 'loading' | 'ready' | 'none';
export const WorldContext = createContext<{ world: World | null; status: Status }>({ world: null, status: 'loading' });
export const useWorld = () => useContext(WorldContext);
export const prefersStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Loads the 3D world after first paint. If WebGL is missing or fails, the site carries on over a still picture. */
export function useWorldLoader() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [world, setWorld] = useState<World | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  useEffect(() => {
    let w: World | null = null, gone = false;
    const el = document.createElement('canvas'), host = canvas.current!.parentElement!;
    el.className = 'stage'; el.setAttribute('aria-hidden', 'true');
    (async () => {
      if (!document.createElement('canvas').getContext('webgl2')) throw new Error('WebGL 2 is not available');
      const { World } = await import('./World');
      if (gone) return;
      host.insertBefore(el, canvas.current);
      const lite = matchMedia('(max-width: 760px)').matches || (navigator.hardwareConcurrency ?? 8) <= 4 && matchMedia('(pointer: coarse)').matches;
      w = new World(el, lite, prefersStill());
      await w.load();
      if (gone) return;
      (window as unknown as { __world: World }).__world = w;
      setWorld(w); setStatus('ready');
    })().catch((e) => { console.info('3D scene unavailable, using the still image.', e); if (!gone) { el.remove(); w?.dispose(); setStatus('none'); } });
    return () => { gone = true; w?.dispose(); el.remove(); };
  }, []);
  return { canvas, world, status };
}
