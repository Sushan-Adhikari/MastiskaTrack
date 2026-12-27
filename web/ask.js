import { button, el, LINES, show } from './page.js';
import { embed, inDanger, rank, readModel, TOO_FAR } from './language.js';

const SOURCES = {
  depression: ['Depression', 'https://www.nimh.nih.gov/health/publications/depression'],
  ptsd: ['Post-Traumatic Stress Disorder', 'https://www.nimh.nih.gov/health/publications/post-traumatic-stress-disorder-ptsd'],
  stress: ['I’m So Stressed Out!', 'https://www.nimh.nih.gov/health/publications/so-stressed-out-fact-sheet'],
};
const IDEAS = ['Why am I so tired all the time?', 'How do I help a friend who is depressed?', 'I keep dreaming about the accident', 'What happens in therapy?'];
const FILES = 'mastiska-language-1';

/** Gets a file once and keeps it, because the model is 13 MB. */
async function load(name, kind) {
  const url = new URL(`language/${name}`, import.meta.url).href, kept = await caches?.open(FILES).catch(() => null);
  let reply = await kept?.match(url);
  if (!reply) {
    reply = await fetch(url);
    if (!reply.ok) throw new Error(String(reply.status));
    await kept?.put(url, reply.clone()).catch(() => {});
  }
  return kind === 'bytes' ? reply.arrayBuffer() : kind === 'json' ? reply.json() : reply.text();
}
let loading = null;
export const getModel = () => (loading ??= readModel(load).catch(e => { loading = null; throw e; }));

function passage({ passage: p, best }) {
  const [title, href] = SOURCES[p.doc], blocks = [];
  p.sentences.forEach((line, l) => {
    const text = line.flatMap((s, i) => [i ? ' ' : '', l === best[0] && i === best[1] ? el('mark', { textContent: s }) : s]);
    if (!p.list[l]) blocks.push(el('p', {}, text));
    else { if (blocks.at(-1)?.tagName !== 'UL') blocks.push(el('ul')); blocks.at(-1).append(el('li', {}, text)); }
  });
  return el('article', {}, el('h2', { textContent: p.section }), blocks, el('p', { className: 'from' }, 'From ', el('a', { href, textContent: title }), ', National Institute of Mental Health, USA'));
}

export function ask() {
  const field = el('input', { type: 'text', id: 'words', maxLength: 300, autocomplete: 'off', enterKeyHint: 'search' }), go = el('button', { type: 'submit', className: 'go', textContent: 'Search' });
  const status = el('p', { role: 'status' }), results = el('div', { className: 'found' });
  const search = async () => {
    const text = field.value.trim();
    if (!text) return field.focus();
    go.disabled = true;
    status.textContent = 'Reading the texts. The first time, this loads 13 MB.';
    try {
      const model = await getModel();
      await new Promise(done => setTimeout(done, 20)); // lets the line above appear before the work starts
      const question = embed(model, text), found = rank(model, question).slice(0, 3).filter(r => r.score > TOO_FAR);
      const danger = inDanger(model, text, question);
      results.replaceChildren(...(danger ? [el('section', { className: 'first-help' }, el('h2', { textContent: 'Please talk to somebody today' }), el('p', { textContent: 'It sounds as if you or somebody else may be in danger. A person can help you better than any text.' }), LINES())] : []), ...found.map(passage));
      status.textContent = danger ? '' : found.length ? 'The closest passages, word for word. The sentence nearest to your question is marked.' : 'These texts say nothing close to that. They are about depression, trauma and stress. Try other words, or ask a health worker.';
    } catch { status.textContent = 'The search could not be loaded. Check your connection and press Search again.'; }
    go.disabled = false;
  };
  show(el('div', { className: 'ask' },
    el('h1', { textContent: 'Ask the health texts' }),
    el('p', { className: 'big', textContent: 'Ask in your own words, in English. You get the passages that are closest in meaning, from three texts by the National Institute of Mental Health in the USA.' }),
    el('form', { className: 'search', onsubmit: e => { e.preventDefault(); search(); } }, el('label', { htmlFor: 'words', textContent: 'Your question' }), field, go),
    el('p', { className: 'ideas' }, IDEAS.map(t => button(t, () => { field.value = t; search(); }))),
    status, results,
    el('p', { className: 'small', textContent: 'No answer is written by a computer, and your question stays on this device. The texts are general information and not advice for you. Treatments and medicines in Nepal can differ from those in the USA.' }),
    el('p', {}, el('a', { href: '#how', textContent: 'How the search understands a question' }))));
}
