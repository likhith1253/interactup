import { LINKS } from '../data/initiatives';

const FAQ = [
  ['Is it really free?', 'Yes. The community, the weekly sessions and the 30-second stage cost nothing. Campus immersions in New Delhi are paid programmes arranged with colleges.'],
  ['Do I have to be a student?', 'No. Working professionals, founders and artists have groups of their own, and InteractUp International runs online meets for people outside India.'],
  ['I freeze when I have to speak. Is this for me?', 'It was made for you. Start alone on the 30-second stage, then join a small fluency batch, and speak to a bigger room when you want to.'],
  ['What happens to my recording?', 'The 30-second stage keeps your audio in your browser tab and drops it when you leave. If your browser offers live transcription, its maker (Google, for Chrome) processes the speech to produce the text.'],
];
const PLACES = [
  ['Streak Arena', 'Win central events, claim blocks of land and challenge other holders.', `${LINKS.site}#streak`],
  ['Verify a certificate', 'Recruiters and colleges can check a certificate by its ID.', `${LINKS.site}#streak`],
  ['Announcements', 'Open slots, meetups and milestones, posted by the team.', `${LINKS.site}#announcements`],
  ['Event gallery', 'Debates, workshops and leader talks from past events.', `${LINKS.site}#gallery`],
  ['Core committee', 'The volunteers who run InteractUp, tenure by tenure.', `${LINKS.site}#committee`],
];

export function Community() {
  return (
    <div className="dock">
      <div className="panel" data-ui>
        <h1>Up here, it’s a crowd.</h1>
        <p>InteractUp is a national youth organisation run by its members. Say hello where they already are.</p>
        <div className="row"><a className="btn" href={LINKS.whatsapp} target="_blank" rel="noreferrer">Join on WhatsApp</a><a className="btn quiet" href={LINKS.linkedin} target="_blank" rel="noreferrer">LinkedIn</a><a className="btn quiet" href={LINKS.instagram} target="_blank" rel="noreferrer">Instagram</a></div>
        <h2>Questions people ask</h2>
        <div className="faq">{FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
        <h2>On interactup.in</h2>
        <ul className="places">{PLACES.map(([n, l, h]) => <li key={n}><a href={h} target="_blank" rel="noreferrer">{n}</a><p>{l}</p></li>)}</ul>
      </div>
    </div>
  );
}
