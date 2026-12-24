import { LINKS } from '../data/initiatives';

export type Side = 'college' | 'company';
export interface Brief { side: Side; org: string; name: string; city: string; people: number; days: number; picks: string[]; note: string }

export const COLLEGE_PICKS = ['Campus chapter', 'Competitions', 'Live projects', 'Internships', 'International delegation', 'New Delhi immersion'];
export const COMPANY_PICKS = ['Mystery audit', 'Stock audit', 'Fixed asset audit', 'Youth market research', 'Campus activation', 'Case competition'];
export const IMMERSION = 'New Delhi immersion';
/** Published starting price on interactup.in/immersion, per student per day. */
export const IMMERSION_FROM = 3000;

export const estimate = (b: Brief) => (b.side === 'college' && b.picks.includes(IMMERSION) ? b.people * b.days * IMMERSION_FROM : null);
export const rupees = (n: number) => '₹' + n.toLocaleString('en-IN');

export function validate(b: Brief): Partial<Record<'org' | 'name' | 'city' | 'picks', string>> {
  const e: ReturnType<typeof validate> = {};
  if (b.org.trim().length < 2) e.org = b.side === 'college' ? 'Add your college’s name.' : 'Add your company’s name.';
  if (b.name.trim().length < 2) e.name = 'Add your name so the team knows who to ask for.';
  if (b.city.trim().length < 2) e.city = 'Add a city.';
  if (!b.picks.length) e.picks = 'Pick at least one thing to talk about.';
  return e;
}
export function briefText(b: Brief): string {
  const cost = estimate(b);
  return [
    `Hello InteractUp, I’m ${b.name.trim()} from ${b.org.trim()}, ${b.city.trim()}.`, '',
    b.side === 'college' ? `We would like to bring InteractUp to about ${b.people} students.` : `We are looking for a team of about ${b.people} students.`,
    `Interested in: ${b.picks.join(', ')}.`,
    ...(cost != null ? [`Immersion: ${b.days} days, from ${rupees(cost)} at the published starting rate.`] : []),
    ...(b.note.trim() ? ['', b.note.trim()] : []), '', 'When could we talk?',
  ].join('\n');
}
export const whatsappLink = (b: Brief) => `${LINKS.chat}?text=${encodeURIComponent(briefText(b))}`;
