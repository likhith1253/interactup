import type { World } from '../world/World';
import type { Report } from './speech';

/** 1080x1350 share card: a fresh render of the voiceprint with the topic and score set around it. */
export async function shareCard(world: World | null, levels: number[], topic: string, r: Report, sample: boolean): Promise<HTMLCanvasElement> {
  const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!;
  await document.fonts.ready;
  const font = (size: number, weight: number) => `${weight} ${size}px "Anek Latin Variable", sans-serif`;
  g.fillStyle = '#06363a'; g.fillRect(0, 0, W, H);
  if (world) g.drawImage(world.snapshot(W, 960), 0, 0);
  else { g.fillStyle = '#f59b12'; levels.forEach((l, i) => { const h = l * 420; g.fillRect(60 + (i * 960) / levels.length, 560 - h / 2, 2, h); }); }
  g.fillStyle = '#fff1dc'; // stepped edge, the same stair the site is cut from
  g.beginPath(); g.moveTo(0, H); g.lineTo(0, 850); for (let i = 0; i < 6; i++) { g.lineTo((i + 1) * 90, 850 + i * 26); g.lineTo((i + 1) * 90, 850 + (i + 1) * 26); } g.lineTo(W, 1006); g.lineTo(W, H); g.fill();
  g.fillStyle = '#06363a'; g.font = font(58, 800);
  const lines: string[] = []; let line = '';
  for (const w of topic.split(' ')) { if (g.measureText(`${line} ${w}`).width > 940 && line) { lines.push(line); line = w; } else line = line ? `${line} ${w}` : w; } lines.push(line);
  const shown = lines.slice(0, 2); shown.forEach((l, i) => g.fillText(l, 64, 1092 + i * 62));
  g.font = font(34, 500); g.fillText([`${r.overall} out of 100`, r.wpm != null ? `${r.wpm} words a minute` : '', `${Math.round(r.duration)} seconds`].filter(Boolean).join('  /  '), 64, 1240);
  g.font = font(30, 700); g.fillStyle = '#a11d33'; g.fillText(sample ? 'Sample speech, InteractUp' : 'Spoken at InteractUp', 64, 1296);
  return c;
}
