// Small helpers that all pages use.
export const main = document.getElementById('main');
export const el = (tag, props = {}, ...children) => { const e = Object.assign(document.createElement(tag), props); e.append(...children.flat().filter(c => c != null && c !== false)); return e; };
export const button = (textContent, onclick, className = '') => el('button', { type: 'button', textContent, onclick, className });

export function show(...content) {
  main.replaceChildren(...content.flat());
  scrollTo(0, 0);
}

export const LINES = () => el('ul', { className: 'lines' },
  el('li', {}, el('a', { href: 'tel:1166', textContent: '1166' }), el('div', {}, el('b', { textContent: 'National Suicide Prevention Helpline' }), 'Mental Hospital Lagankhel, day and night. Free from Nepal Telecom, normal price from other networks.')),
  el('li', {}, el('a', { href: 'tel:16600102005', textContent: '1660 010 2005' }), el('div', {}, el('b', { textContent: 'TPO Nepal, counselling' }), 'Every day from 9 in the morning to 5 in the afternoon. Free from Nepal Telecom.')),
  el('li', {}, el('a', { href: 'tel:102', textContent: '102' }), el('div', {}, el('b', { textContent: 'Ambulance' }), 'If somebody is hurt or in danger. The police are on 100.')));
