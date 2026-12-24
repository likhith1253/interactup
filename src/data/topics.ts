export const TOPICS = [
  'A rule everyone follows that makes no sense', 'The best teacher you had outside a classroom', 'Why your city deserves a better reputation',
  'Something small that changed your week', 'Convince us to eat your favourite street food', 'A skill schools should have taught you',
  'The message you typed and never sent', 'What a stepwell can teach a stage', 'Defend a film everyone else dislikes',
  'If exams disappeared tomorrow', 'The kindest thing a stranger did for you', 'One thing you were wrong about',
  'Explain your hometown to someone from Mars', 'Should you follow your passion or your rent?', 'A tradition worth keeping, and one worth dropping',
  'What you would say to a room of 6,000', 'Phones at the dinner table', 'The bravest thing you did this year',
];
export const nextTopic = (current?: string) => { const pool = TOPICS.filter((t) => t !== current); return pool[Math.floor(Math.random() * pool.length)]; };
