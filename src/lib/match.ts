import { INITIATIVES, type Initiative } from '../data/initiatives';

export interface Answers { who: string; goal: string; rhythm: string }
export const QUESTIONS = [
  { key: 'who', ask: 'What are you doing these days?', options: [['student', 'Undergraduate'], ['postgrad', 'Postgraduate'], ['professional', 'Working'], ['founder', 'Starting something up'], ['artist', 'Writing, acting, making']] },
  { key: 'goal', ask: 'What would you like more of?', options: [['speak', 'Nerve on a stage'], ['career', 'A better career'], ['friends', 'Real friends'], ['solve', 'Hard problems'], ['build', 'Help with my idea']] },
  { key: 'rhythm', ask: 'How often can you show up?', options: [['weekly', 'Every week'], ['fortnightly', 'Every other week'], ['casual', 'When I can']] },
] as const;

export interface Match { initiative: Initiative; score: number; because: string }
const label = (q: number, v: string) => (QUESTIONS[q].options.find((o) => o[0] === v)?.[1] ?? v).toLowerCase();
const ORDER = ['casual', 'fortnightly', 'weekly'];

/** Goal weighs most, then who you are, then rhythm. A group that asks for more time than you have loses points. */
export function match(a: Answers, n = 3): Match[] {
  return INITIATIVES.map((initiative, i) => {
    const g = initiative.goals.indexOf(a.goal), w = initiative.who.indexOf(a.who);
    const gap = ORDER.indexOf(initiative.rhythm) - ORDER.indexOf(a.rhythm);
    const score = (g === 0 ? 50 : g > 0 ? 38 : 0) + (w === 0 ? 30 : w > 0 ? 25 : 0) + (gap === 0 ? 20 : gap < 0 ? 13 : Math.max(0, 8 - gap * 4));
    const why = [g >= 0 && `you asked for ${label(1, a.goal)}`, gap <= 0 && `it fits “${label(2, a.rhythm)}”`].filter(Boolean);
    return { initiative, score, because: why.length ? `Because ${why.join(' and ')}.` : 'A wider match, worth a look.', i };
  }).sort((x, y) => y.score - x.score || x.i - y.i).slice(0, n).map(({ initiative, score, because }) => ({ initiative, score, because }));
}
