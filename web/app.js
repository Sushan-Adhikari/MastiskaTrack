import { add, ANSWERS, asksImpact, BANDS, change, clean, CUTOFF, HIGHEST, IMPACT, IMPACTS, LEAD, QUESTIONS, read } from './check.js';

const KEY = 'mastiska.checks', main = document.getElementById('main');
const el = (tag, props = {}, ...children) => { const e = Object.assign(document.createElement(tag), props); e.append(...children.flat().filter(c => c != null && c !== false)); return e; };
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const nice = (d, year = true) => new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(year && { year: 'numeric' }) });
const load = () => { try { return clean(JSON.parse(localStorage.getItem(KEY))); } catch { return []; } };
const save = entries => { try { localStorage.setItem(KEY, JSON.stringify(entries)); return true; } catch { return false; } };
const button = (textContent, onclick, className = '') => el('button', { type: 'button', textContent, onclick, className });

/** Two weeks as fourteen suns, to show what an answer means. */
const weeks = (full, className = '') => el('span', { className: `weeks ${className}`, ariaHidden: 'true' }, Array.from({ length: 14 }, (_, i) => el('i', { className: i < full ? 'on' : '' })));
const DAYS = [0, 4, 9, 13];

let answers = [], impact = null, kept = false;

function show(...content) {
  main.replaceChildren(...content.flat());
  scrollTo(0, 0);
}

function start() {
  const entries = load(), last = entries.at(-1);
  show(el('div', { className: 'hero' },
    el('div', {},
      el('h1', { textContent: 'How have the last two weeks been?' }),
      el('p', { className: 'big', textContent: 'Nine questions that health workers use to look for signs of depression. They take about two minutes.' }),
      el('div', { className: 'acts' }, button('Start', begin, 'go'), last && el('a', { href: '#before', textContent: `Last check on ${nice(last.day)}` })),
      el('p', { textContent: 'Your answers stay on this device. Nothing is sent. The questions are meant for adults.' })),
    weeks(9, 'large')));
}

function begin() { answers = []; impact = null; kept = false; location.hash = 'q1'; }

function question(n) {
  const pick = value => {
    answers[n] = value;
    location.hash = n === 8 ? (value > 0 ? 'stay' : asksImpact(answers) ? 'q10' : 'result') : `q${n + 2}`;
  };
  const h = el('h1', { textContent: QUESTIONS[n], tabIndex: -1, id: 'question' });
  show(el('div', { className: 'ask' },
    el('p', { className: 'where', textContent: `Question ${n + 1} of 9` }), el('p', { className: 'lead', textContent: LEAD }), h,
    el('div', { className: 'answers', role: 'group' }, ANSWERS.map((a, v) => { const b = el('button', { type: 'button', onclick: () => pick(v) }, weeks(DAYS[v]), a); b.setAttribute('aria-pressed', answers[n] === v); return b; })),
    el('p', {}, el('a', { href: n ? `#q${n}` : '#start', textContent: n ? 'Back to the question before' : 'Back to the start' }))));
  h.focus({ preventScroll: true });
}

function difficulty() {
  const h = el('h1', { textContent: IMPACT, tabIndex: -1 });
  show(el('div', { className: 'ask' }, el('p', { className: 'where', textContent: 'One last question' }), h,
    el('div', { className: 'answers plain', role: 'group' }, IMPACTS.map((a, v) => button(a, () => { impact = v; location.hash = 'result'; }))),
    el('p', {}, el('a', { href: '#q9', textContent: 'Back to the question before' }))));
  h.focus({ preventScroll: true });
}

const LINES = () => el('ul', { className: 'lines' },
  el('li', {}, el('a', { href: 'tel:1166', textContent: '1166' }), el('div', {}, el('b', { textContent: 'National Suicide Prevention Helpline' }), 'Mental Hospital Lagankhel, day and night. Free from Nepal Telecom, normal price from other networks.')),
  el('li', {}, el('a', { href: 'tel:16600102005', textContent: '1660 010 2005' }), el('div', {}, el('b', { textContent: 'TPO Nepal, counselling' }), 'Every day from 9 in the morning to 5 in the afternoon. Free from Nepal Telecom.')),
  el('li', {}, el('a', { href: 'tel:102', textContent: '102' }), el('div', {}, el('b', { textContent: 'Ambulance' }), 'If somebody is hurt or in danger. The police are on 100.')));

/** Shown right after the last question if the answer was anything but "Not at all". */
function stay() {
  const h = el('h1', { textContent: 'Please talk to somebody today', tabIndex: -1 });
  show(el('div', { className: 'ask' }, h,
    el('p', { className: 'big', textContent: 'Thoughts like these are a reason to get help, and many people who had them feel better later. You do not have to explain everything. “I am not feeling safe” is enough to start.' }),
    LINES(),
    el('p', { textContent: 'If you can, stay with somebody you trust and keep away from anything you could hurt yourself with. If you are in danger now, go to the nearest hospital.' }),
    el('div', { className: 'acts' }, el('a', { className: 'go quiet', href: '#q10', textContent: 'Go on with the check' }))));
  h.focus({ preventScroll: true });
}

function advice(r) {
  if (r.urgent) return ['Talk to somebody today', 'You said you have had thoughts of being dead or of hurting yourself. This matters more than the number above. Call 1166, or go to a doctor or a person you trust.'];
  if (r.score >= 15) return ['See a doctor or counsellor soon', 'Try to go within the next few days. Take the sheet below with you, so that you do not have to find the words.'];
  if (r.score >= CUTOFF) return ['See a doctor or counsellor', 'From 10 points it is worth talking to somebody who can find out more. Take the sheet below with you.'];
  if (r.score >= 5) return ['Keep an eye on it', 'Do this check again in two weeks. If it goes up, or if daily life is getting hard, talk to a doctor or counsellor without waiting.'];
  return ['Nothing to do now', 'If you do not feel well all the same, trust that more than this number and talk to somebody.'];
}

function scale(score) {
  const s = el('div', { className: 'scale', role: 'img', ariaLabel: `${score} on a scale from 0 to ${HIGHEST}` });
  s.append(...BANDS.map((b, i) => { const p = el('i', { className: i === read0(score) ? 'here' : '' }, el('small', { textContent: b.from })); p.style.flex = (BANDS[i + 1]?.from ?? HIGHEST + 1) - b.from; return p; }));
  const mark = el('b', { textContent: score }); mark.style.left = `${(score + 0.5) / (HIGHEST + 1) * 100}%`; s.append(mark);
  return s;
}
const read0 = score => BANDS.findLastIndex(b => score >= b.from);

function result(entry, old) {
  const r = read(entry.answers), [title, text] = advice(r), entries = load();
  const difference = !old && change(entries.filter(e => e.day <= entry.day).at(-1)?.day === entry.day ? entries : add(entries, entry));
  const h = el('h1', { textContent: BANDS[r.band].name, tabIndex: -1 }), keepLine = el('p', { role: 'status' });
  const keepIt = () => { kept = save(add(load(), entry)); keepLine.textContent = kept ? 'Kept on this device.' : 'This browser does not let the page keep anything. Print the sheet instead.'; if (kept) keepButton.remove(); };
  const keepButton = button('Keep it on this device', keepIt, 'go');
  show(el('div', { className: 'result' },
    h, scale(r.score),
    el('p', { className: 'big' }, el('b', { textContent: `${title}. ` }), text),
    r.urgent && LINES(),
    difference && el('p', { textContent: { higher: `That is clearly more than the ${difference.before} of the check before.`, lower: `That is clearly less than the ${difference.before} of the check before.`, similar: `The check before gave ${difference.before}. A difference of less than five points usually means little.` }[difference.kind] }),
    el('div', { className: 'acts' }, !old && !kept && keepButton, button('Print the sheet for a doctor', () => print(), 'go quiet'), el('a', { href: old ? '#before' : '#start', textContent: old ? 'All earlier checks' : 'Back to the start' })), keepLine,
    el('section', { className: 'sheet' }, el('h2', { textContent: `PHQ-9, ${nice(entry.day)}` }), el('p', { className: 'lead', textContent: LEAD }),
      el('table', {}, el('tbody', {}, QUESTIONS.map((q, i) => el('tr', {}, el('td', { textContent: q }), el('td', { textContent: ANSWERS[entry.answers[i]] }), el('td', { textContent: entry.answers[i] }))),
        el('tr', { className: 'total' }, el('td', { textContent: 'Total, out of 27' }), el('td'), el('td', { textContent: r.score })))),
      entry.impact != null && el('p', { textContent: `${IMPACT} ` }, el('b', { textContent: `${IMPACTS[entry.impact]}.` })),
      el('p', { textContent: 'Filled in by the person alone, on MastiskaTrack. A total of 10 or more had a sensitivity of 0.94 and a specificity of 0.80 for depression in primary care in Nepal (Kohrt and others, 2016). It does not replace a clinical interview.' }))));
  h.focus({ preventScroll: true });
}

function before() {
  const entries = load();
  if (!entries.length) return show(el('div', { className: 'ask' }, el('h1', { textContent: 'Earlier checks' }), el('p', { className: 'big', textContent: 'Checks that you choose to keep appear here, so that you can see whether things get better or worse.' }), el('div', { className: 'acts' }, button('Start a check', begin, 'go'))));
  const W = Math.min(760, Math.max(320, main.clientWidth - 40)), H = 260, L = 34, R = 24, T = 16, B = 30, NS = 'http://www.w3.org/2000/svg';
  const svg = (t, p, text) => { const e = document.createElementNS(NS, t); for (const k in p) e.setAttribute(k, p[k]); if (text != null) e.textContent = text; return e; };
  const t = entries.map(e => Date.parse(e.day)), x = v => (t.length === 1 ? (L + W - R) / 2 : L + 10 + (W - L - R - 20) * (v - t[0]) / (t.at(-1) - t[0])), y = s => H - B - (H - T - B) * s / HIGHEST;
  const chart = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Points of every check. The table below has the same numbers.' });
  chart.append(svg('rect', { x: L, y: T, width: W - L - R, height: y(CUTOFF) - T, class: 'zone' }), svg('text', { x: W - R - 8, y: T + 20, 'text-anchor': 'end' }, 'See a doctor or counsellor'));
  for (const s of [0, 5, 10, 15, 20, HIGHEST]) chart.append(svg('line', { x1: L, x2: W - R, y1: y(s), y2: y(s) }), svg('text', { x: L - 8, y: y(s) + 5, 'text-anchor': 'end' }, s));
  if (entries.length > 1) chart.append(svg('path', { d: entries.map((e, i) => `${i ? 'L' : 'M'}${x(t[i])} ${y(read(e.answers).score)}`).join('') }));
  entries.forEach((e, i) => { const c = svg('circle', { cx: x(t[i]), cy: y(read(e.answers).score), r: 6 }); c.append(svg('title', {}, `${nice(e.day)}: ${read(e.answers).score} points`)); chart.append(c); });
  chart.append(svg('text', { x: entries.length > 1 ? L : x(t[0]), y: H - 6, 'text-anchor': entries.length > 1 ? 'start' : 'middle' }, nice(entries[0].day)));
  if (entries.length > 1) chart.append(svg('text', { x: W - R, y: H - 6, 'text-anchor': 'end' }, nice(entries.at(-1).day)));
  let sure = false;
  const wipe = button('Delete all checks', () => { if (!sure) { sure = true; wipe.textContent = 'Really delete all? This cannot be undone'; return; } localStorage.removeItem(KEY); before(); }, 'go quiet');
  show(el('div', { className: 'ask' }, el('h1', { textContent: 'Earlier checks' }), el('div', { className: 'chart' }, chart),
    el('ul', { className: 'log' }, [...entries].reverse().map(e => { const r = read(e.answers); return el('li', {}, el('a', { href: `#on-${e.day}`, textContent: nice(e.day) }), el('span', { textContent: BANDS[r.band].name }), el('b', { textContent: r.score })); })),
    el('div', { className: 'acts' }, button('Start a new check', begin, 'go'), wipe)));
}

const help = () => show(el('div', { className: 'ask' }, el('h1', { textContent: 'Who can help' }), LINES(),
  el('p', { textContent: 'These numbers were checked in December 2026 on the pages of the World Health Organization in Nepal and TPO Nepal. If a number does not work, go to the nearest hospital.' }),
  el('h2', { textContent: 'If you are worried about somebody else' }), el('p', { textContent: 'Ask directly how they are, and listen without judging. Asking about suicide does not put the idea into their head. Offer to call or go to a doctor together, and do not leave them alone if they are in danger.' })));

const about = () => show(el('div', { className: 'ask' }, el('h1', { textContent: 'About the check' }),
  el('h2', { textContent: 'What it is' }), el('p', { textContent: 'The questions are the PHQ-9, a questionnaire from 1999 that doctors use around the world. Each answer gives 0 to 3 points. The words and the limits are the published ones.' }),
  el('h2', { textContent: 'How far to trust it' }), el('p', { textContent: 'It was tested in Nepal with 125 patients in primary care. A total of 10 or more found 94% of the 17 people who had depression. But of all people who reached 10, only 42% had it. So a high number is a reason to see somebody, not a diagnosis.' }),
  el('p', { textContent: 'That study used the questions in Nepali, read out by an interviewer. This page has them in English for you to fill in alone, which may give somewhat different results.' }),
  el('h2', { textContent: 'What happens with your answers' }), el('p', { textContent: 'They stay in this browser, and only if you choose to keep them. The page has no server, no account and no tracking. Anybody who uses this browser can see kept checks, so delete them on a shared device.' }),
  el('h2', { textContent: 'Sources' }), el('ul', { className: 'sources' },
    [['Kroenke, Spitzer, Williams (2001), The PHQ-9', 'https://doi.org/10.1046/j.1525-1497.2001.016009606.x'], ['Kohrt and others (2016), the study in Nepal', 'https://doi.org/10.1186/s12888-016-0768-y'], ['WHO Nepal about the helpline 1166', 'https://www.who.int/nepal/news/detail/09-12-2022-Nepal-National-Suicide-Prevention-Helpline-Service-helping-save-lives'], ['TPO Nepal', 'https://www.tponepal.org/']].map(([t, href]) => el('li', {}, el('a', { href, textContent: t }))))));

function route() {
  const h = location.hash.slice(1), q = h.match(/^q(\d+)$/), day = h.match(/^on-(.+)$/)?.[1], done = answers.length === 9 && !answers.includes(undefined);
  if (day) { const e = load().find(x => x.day === day); return e ? result(e, true) : before(); }
  if (q && +q[1] <= 9) { const n = +q[1] - 1; return answers.length < n ? (location.hash = 'start') : question(n); }
  if (h === 'q10' || h === 'stay' || h === 'result') {
    if (!done) return location.replace('#start');
    if (h === 'result') return result({ day: today(), answers: [...answers], impact: asksImpact(answers) ? impact : null });
    return h === 'stay' ? stay() : difficulty();
  }
  return ({ before, help, about }[h] ?? start)();
}
addEventListener('hashchange', route);
route();
