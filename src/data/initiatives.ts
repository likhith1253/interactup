/** Content condensed from the public interactup.in home page (read 24 Dec 2026). */
export type Strand = 'voice' | 'skill' | 'build' | 'care';
export const STRANDS: Record<Strand, { label: string; hex: string; ink: string }> = {
  voice: { label: 'Voice and stage', hex: '#f59b12', ink: '#8a4b00' },
  skill: { label: 'Skills and careers', hex: '#0f8f93', ink: '#07595c' },
  build: { label: 'Building and startups', hex: '#d6324a', ink: '#a11d33' },
  care: { label: 'Friendship and community', hex: '#fff1dc', ink: '#5b4524' },
};
export interface Initiative {
  id: string; name: string; strand: Strand; line: string; rhythm: 'weekly' | 'fortnightly' | 'casual';
  who: string[]; goals: string[]; action: 'whatsapp' | 'pitch' | 'invite' | 'partner';
}
const W = 'whatsapp' as const;
export const INITIATIVES: Initiative[] = [
  { id: 'fluency', name: 'Fluency sessions', strand: 'voice', line: 'Weekly batches of impromptu speaking and debate that wear stage fear down, free of charge.', rhythm: 'weekly', who: ['student', 'postgrad', 'professional', 'artist'], goals: ['speak'], action: W },
  { id: 'community', name: 'Core student community', strand: 'voice', line: 'Mock interviews, national speaking competitions and peer learning across every stream.', rhythm: 'weekly', who: ['student', 'postgrad'], goals: ['speak', 'career'], action: W },
  { id: 'theatre', name: 'Theatre group', strand: 'voice', line: 'Acting, storytelling and scriptwriting that build vocal projection and presence.', rhythm: 'fortnightly', who: ['artist', 'student'], goals: ['speak', 'friends'], action: W },
  { id: 'inspire', name: 'InspireTalk', strand: 'voice', line: 'Speaker sessions where founders and industry leaders talk candidly about their work.', rhythm: 'casual', who: ['student', 'postgrad', 'founder', 'professional'], goals: ['career', 'build'], action: W },
  { id: 'nutrients', name: 'Mind Nutrients', strand: 'skill', line: 'Invite-only circles of six or seven. Study one hard topic, then teach it in ten minutes.', rhythm: 'weekly', who: ['student', 'postgrad', 'professional'], goals: ['solve', 'career'], action: 'invite' },
  { id: 'linkedin', name: 'LinkedIn branding', strand: 'skill', line: 'Profile and CV reviews, and a group that helps each other get seen.', rhythm: 'casual', who: ['student', 'postgrad', 'professional', 'founder'], goals: ['career'], action: W },
  { id: 'professionals', name: 'InteractUp Professionals', strand: 'skill', line: 'Meetups across industries for referrals, job moves and honest advice.', rhythm: 'fortnightly', who: ['professional', 'founder'], goals: ['career', 'friends'], action: W },
  { id: 'live', name: 'Live projects', strand: 'skill', line: 'Real assignments in Indian cities: stock, asset and mystery audits, and market research.', rhythm: 'fortnightly', who: ['student', 'postgrad'], goals: ['solve', 'career'], action: W },
  { id: 'blueprint', name: 'Blueprint Syndicate', strand: 'build', line: 'Design a business model, prototype it, and test the idea on real people.', rhythm: 'fortnightly', who: ['student', 'postgrad', 'founder'], goals: ['build', 'solve'], action: W },
  { id: 'startup', name: 'Start-up group', strand: 'build', line: 'Pitch practice, funding expos and co-founders for people already building.', rhythm: 'weekly', who: ['founder', 'professional'], goals: ['build'], action: 'pitch' },
  { id: 'connect', name: 'Connect Circle', strand: 'care', line: 'Small, warm circles where strangers become friends and nobody has to perform.', rhythm: 'casual', who: ['student', 'postgrad', 'professional', 'artist', 'founder'], goals: ['friends'], action: W },
  { id: 'social', name: 'InteractUp Social', strand: 'care', line: 'Education support and civic drives with schools and local communities.', rhythm: 'casual', who: ['student', 'postgrad', 'professional', 'artist'], goals: ['friends'], action: W },
  { id: 'international', name: 'InteractUp International', strand: 'care', line: 'Monthly youth conferences with delegates from other countries.', rhythm: 'casual', who: ['student', 'postgrad', 'professional'], goals: ['speak', 'friends'], action: W },
];
export const LINKS = {
  whatsapp: 'https://chat.whatsapp.com/HrgxdxPQEn9DAlp4PFH6d0',
  chat: 'https://wa.me/918383848516',
  pitch: 'https://forms.gle/HYiU5XBBmQqhFTzx6',
  invite: 'https://forms.gle/HPDf9FKAobU9k91t7',
  linkedin: 'https://www.linkedin.com/company/interactup/',
  instagram: 'https://www.instagram.com/interactup/',
  site: 'https://interactup.in/',
};
export const actionFor = (i: Initiative) =>
  i.action === 'pitch' ? { href: LINKS.pitch, label: 'Submit a pitch deck' }
  : i.action === 'invite' ? { href: LINKS.invite, label: 'Apply for an invite' }
  : { href: LINKS.whatsapp, label: 'Join on WhatsApp' };
