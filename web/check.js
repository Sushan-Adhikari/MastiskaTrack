// The PHQ-9 as published by Spitzer, Williams, Kroenke and colleagues. Do not reword it: the scores only mean something for these words.
export const LEAD = 'Over the last 2 weeks, how often have you been bothered by any of the following problems?';
export const QUESTIONS = [
  'Little interest or pleasure in doing things',
  'Feeling down, depressed, or hopeless',
  'Trouble falling or staying asleep, or sleeping too much',
  'Feeling tired or having little energy',
  'Poor appetite or overeating',
  'Feeling bad about yourself — or that you are a failure or have let yourself or your family down',
  'Trouble concentrating on things, such as reading the newspaper or watching television',
  'Moving or speaking so slowly that other people could have noticed? Or the opposite — being so fidgety or restless that you have been moving around a lot more than usual',
  'Thoughts that you would be better off dead or of hurting yourself in some way',
];
export const ANSWERS = ['Not at all', 'Several days', 'More than half the days', 'Nearly every day'];
export const IMPACT = 'How difficult have these problems made it for you to do your work, take care of things at home, or get along with other people?';
export const IMPACTS = ['Not difficult at all', 'Somewhat difficult', 'Very difficult', 'Extremely difficult'];

// Kroenke, Spitzer, Williams 2001
export const BANDS = [
  { from: 0, name: 'Few or no signs of depression' },
  { from: 5, name: 'Mild signs of depression' },
  { from: 10, name: 'Moderate signs of depression' },
  { from: 15, name: 'Moderately severe signs of depression' },
  { from: 20, name: 'Severe signs of depression' },
];
export const HIGHEST = 27, CUTOFF = 10;

const valid = answers => Array.isArray(answers) && answers.length === 9 && answers.every(a => Number.isInteger(a) && a >= 0 && a <= 3);

export function read(answers) {
  if (!valid(answers)) throw new Error('All nine questions need an answer from 0 to 3.');
  const score = answers.reduce((a, b) => a + b, 0), band = BANDS.findLastIndex(b => score >= b.from);
  // Any answer but "Not at all" to the last question matters, whatever the total is.
  return { score, band, urgent: answers[8] > 0, seeSomeone: score >= CUTOFF || answers[8] > 0 };
}

/** Whether question 10 has to be asked: only if there was any problem at all. */
export const asksImpact = answers => answers.some(a => a > 0);

/** Keeps only entries that this version can show. */
export function clean(saved) {
  return (Array.isArray(saved) ? saved : []).filter(e => e && valid(e.answers) && /^\d{4}-\d{2}-\d{2}$/.test(e.day) && (e.impact === null || [0, 1, 2, 3].includes(e.impact)))
    .map(({ day, answers, impact }) => ({ day, answers, impact })).sort((a, b) => a.day.localeCompare(b.day));
}

/** One entry a day. The questions are about two weeks, so a second check on the same day replaces the first. */
export const add = (entries, entry) => clean([...entries.filter(e => e.day !== entry.day), entry]);

/** What changed since the last check. Five points is the smallest change that usually means something. */
export function change(entries) {
  if (entries.length < 2) return null;
  const [before, now] = entries.slice(-2).map(e => read(e.answers).score);
  return { before, now, kind: now - before >= 5 ? 'higher' : before - now >= 5 ? 'lower' : 'similar' };
}
