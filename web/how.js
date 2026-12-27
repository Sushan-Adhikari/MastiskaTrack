import { QUESTIONS } from './check.js';
import { el, main, show } from './page.js';
import { getModel } from './ask.js';
import { cosine, embed, tokens } from './language.js';

// The ten questions that our 2023 page asked, and the PHQ-9 question on the same symptom
const OLD = [['How have you been feeling lately?', 2], ['Changes in your sleep?', 3], ['Changes in your appetite or weight?', 5], ['Lost interest in activities?', 1], ['Difficult to concentrate or decide?', 7], ['Feeling guilty or worthless?', 6], ['Thoughts of death or suicide?', 9], ['How is your energy level?', 4], ['Isolating yourself from friends and family?', 0], ['Headaches or stomachaches?', 0]];

const PAGE = `
<h1>How it works</h1>
<p class="big">There are two parts. A short questionnaire turns two weeks into one number. A search finds what trusted texts say about a question in your own words. Neither tells you that you have an illness.</p>

<div class="pair">
<figure><svg viewBox="0 0 360 372" role="img" aria-label="Use cases. A person answers nine questions, sees what the number means, prints a sheet for the doctor, asks the health texts and finds a helpline. A health worker reads the printed sheet.">
<rect class="frame" x="88" y="8" width="184" height="356" rx="18"/><text class="b" x="180" y="34">MastiskaTrack</text>
${['Answer nine questions', 'See what it means', 'Compare over time', 'Take a sheet along', 'Ask the texts', 'Find a helpline'].map((t, i) => `<ellipse cx="180" cy="${70 + i * 52}" rx="82" ry="20"/><text x="180" y="${75 + i * 52}">${t}</text>`).join('')}
<path d="${[70, 122, 174, 226, 278, 330].map(y => `M46 196L98 ${y}`).join('')}M314 222L262 226"/>
<g class="who"><circle cx="30" cy="172" r="9"/><path d="M30 181V206M14 190H46M30 206L17 226M30 206L43 226"/><circle cx="330" cy="198" r="9"/><path d="M330 207V232M314 216H346M330 232L317 252M330 232L343 252"/></g><text x="30" y="246">You</text><text x="326" y="272">Health</text><text x="326" y="289">worker</text>
</svg><figcaption>Who can do what</figcaption></figure>
<figure><svg viewBox="0 0 360 372" role="img" aria-label="Flow. After nine questions, any thoughts of death lead to the helplines at once. Then the points are added. 10 or more: see a doctor. 5 to 9: check again in two weeks. Below 5: nothing to do now.">
<rect x="100" y="8" width="160" height="40" rx="20"/><text x="180" y="33">Nine questions</text><path d="M180 48V74"/><path class="tip" d="M175 70L180 78L185 70"/>
<path class="ask-box" d="M180 78L284 116L180 154L76 116Z"/><text x="180" y="112">Any thoughts</text><text x="180" y="129">of death?</text>
<path d="M284 116H318V160"/><path class="tip" d="M313 156L318 164L323 156"/><text x="300" y="108">Yes</text><rect class="now-box" x="262" y="164" width="94" height="44" rx="12"/><text class="light" x="309" y="191">Helplines</text>
<path d="M180 154V196"/><path class="tip" d="M175 192L180 200L185 192"/><text x="162" y="178">No</text><path d="M262 188H226V200"/>
<rect x="110" y="200" width="140" height="40" rx="20"/><text x="180" y="225">Add the points</text>
<path d="M180 240V264M60 292V264H300V292M180 264V292"/><path class="tip" d="M55 288L60 296L65 288M175 288L180 296L185 288M295 288L300 296L305 288"/>
<text class="b" x="60" y="256">0 to 4</text><text class="b" x="212" y="258">5 to 9</text><text class="b" x="306" y="256">10 to 27</text>
<rect x="8" y="296" width="104" height="60" rx="12"/><text x="60" y="322">Nothing</text><text x="60" y="340">to do now</text><rect x="128" y="296" width="104" height="60" rx="12"/><text x="180" y="322">Check again in</text><text x="180" y="340">two weeks</text><rect x="248" y="296" width="104" height="60" rx="12"/><text x="300" y="322">See a doctor</text><text x="300" y="340">with the sheet</text>
</svg><figcaption>What happens to your answers</figcaption></figure>
</div>

<h2>From nine answers to a number</h2>
<p>The nine questions of the PHQ-9 stand for the nine signs that doctors look for in depression. “Not at all” gives 0 points, “several days” 1, “more than half the days” 2 and “nearly every day” 3. The number is their sum, from 0 to 27:</p>
<math display="block"><mi>S</mi><mo>=</mo><munderover><mo>∑</mo><mrow><mi>i</mi><mo>=</mo><mn>1</mn></mrow><mn>9</mn></munderover><msub><mi>a</mi><mi>i</mi></msub><mo>,</mo><mspace width=".6em"/><msub><mi>a</mi><mi>i</mi></msub><mo>∈</mo><mo>{</mo><mn>0</mn><mo>,</mo><mn>1</mn><mo>,</mo><mn>2</mn><mo>,</mo><mn>3</mn><mo>}</mo></math>
<p>One answer is not left to the sum. Any thought of being dead or hurting yourself shows the helplines at once, even if the total is 1.</p>

<h2>Why a high number is not a diagnosis</h2>
<p>In the study in Nepal, 125 patients answered the questions and then had a full diagnostic interview. 17 had depression. Every circle is one patient, and a filled one has depression.</p>
<div id="patients"></div>
<label class="slide" for="ill">Patients with depression: <output id="ill-out">17</output> of 125<input type="range" id="ill" min="2" max="70" value="17"></label>
<p>The questionnaire finds 94 of 100 people who are ill (its sensitivity) and leaves 80 of 100 healthy people alone (its specificity). But there are many more healthy people, so even a few mistakes among them add up. Bayes’ rule says how likely depression is after a high number, where <i>r</i> is the share of people who have it:</p>
<math display="block"><mi>P</mi><mo>(</mo><mtext>ill</mtext><mspace width=".25em"/><mo>|</mo><mspace width=".25em"/><mi>S</mi><mo>≥</mo><mn>10</mn><mo>)</mo><mo>=</mo><mfrac><mrow><mn>0.94</mn><mi>r</mi></mrow><mrow><mn>0.94</mn><mi>r</mi><mo>+</mo><mn>0.20</mn><mo>(</mo><mn>1</mn><mo>−</mo><mi>r</mi><mo>)</mo></mrow></mfrac></math>
<p>Move the slider. The rarer depression is, the more often a high number is a false alarm. That is why the page says “see a doctor” and never “you have depression”.</p>

<h2>How the search understands you</h2>
<p>“I jump at every loud noise” and “being easily startled” have no word in common, so a word search fails. Instead, a language model turns every text into 384 numbers. Think of them as an arrow: texts with a similar meaning point in a similar direction.</p>
<form class="compare" id="compare"><label>One text<input type="text" id="one" value="I jump at every loud noise" maxlength="200" autocomplete="off"></label><label>Another<input type="text" id="two" value="Being easily startled" maxlength="200" autocomplete="off"></label><button class="go">Compare</button></form>
<div id="arrows" role="status"><p>Press Compare to run the model here. The first time, this loads 13 MB.</p></div>
<ol class="road">
<li><b>Cut into pieces</b>Long words become parts that the model knows, such as “psycho” and “##therapy”.</li>
<li><b>Look up</b>Every piece has its own 384 numbers, learned beforehand from a great many texts.</li>
<li><b>Mix, six times</b>Each piece looks at all others and takes over some of their numbers. So “down” means something else in “feeling down” than in “sit down”.</li>
<li><b>Average</b>The mean over all pieces is the arrow of the whole text.</li>
<li><b>Compare</b>The passages of the three health texts have their arrows ready. The closest three are shown.</li>
</ol>
<p>The mixing step is called attention. For each piece, a question <i>q</i> is compared with the key <i>k</i> of every other piece, and the results say how much of its value <i>v</i> to take:</p>
<math display="block"><msub><mtext>new</mtext><mi>i</mi></msub><mo>=</mo><munder><mo>∑</mo><mi>j</mi></munder><mfrac><msup><mi>e</mi><mrow><msub><mi>q</mi><mi>i</mi></msub><mo>·</mo><msub><mi>k</mi><mi>j</mi></msub><mo>/</mo><msqrt><mn>32</mn></msqrt></mrow></msup><mrow><munder><mo>∑</mo><mi>m</mi></munder><msup><mi>e</mi><mrow><msub><mi>q</mi><mi>i</mi></msub><mo>·</mo><msub><mi>k</mi><mi>m</mi></msub><mo>/</mo><msqrt><mn>32</mn></msqrt></mrow></msup></mrow></mfrac><msub><mi>v</mi><mi>j</mi></msub></math>
<p>How close two arrows are is the cosine of the angle between them. It is 1 for the same direction and about 0 for nothing in common:</p>
<math display="block"><mi>cos</mi><mi>θ</mi><mo>=</mo><mfrac><mrow><mi>a</mi><mo>·</mo><mi>b</mi></mrow><mrow><mo>|</mo><mi>a</mi><mo>|</mo><mspace width=".2em"/><mo>|</mo><mi>b</mi><mo>|</mo></mrow></mfrac></math>
<p>Half of a passage’s score comes from the whole passage and half from its closest sentence. If nothing reaches 0.22, the page says that the texts do not cover the question.</p>
<h3>Does it find the right passage?</h3>
<p>I wrote 44 questions before the search existed. 20 were for choosing the settings, and these 24 were used once, at the end:</p>
<table class="plain"><thead><tr><th>Right passage is</th><th>First</th><th>In the first three</th></tr></thead><tbody><tr><td>By meaning, as here</td><td>18 of 24</td><td>23 of 24</td></tr><tr><td>By shared words (BM25)</td><td>9 of 24</td><td>14 of 24</td></tr></tbody></table>
<p>I wrote both the questions and the list of right passages, so real questions may do worse. The model is <a href="https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2">all-MiniLM-L6-v2</a>, made by others. I packed its numbers into four bits each, from 90 to 13 MB, and wrote the program that runs it here.</p>

<h2>What we built in 2023</h2>
<p>Our hackathon version had the same idea: find the right pages in medical documents and answer from them. The difference is who writes the answer.</p>
<div class="pair then">
<div><h3>September 2023</h3><ol class="road"><li><b>Medical PDFs</b>A treatment guideline, a leaflet on depression, a dissertation on PTSD and a school pack</li><li><b>Pieces</b>of 1,000 letters, each sharing 200 with the next</li><li><b>Embeddings</b>from OpenAI, stored in a FAISS index</li><li><b>The four closest pieces</b>to what the person wrote</li><li class="bad"><b>GPT writes the answer</b>Nobody had tested what it says to a person in danger</li></ol></div>
<div><h3>Now</h3><ol class="road"><li><b>Three public health texts</b>that may be reused</li><li><b>Whole paragraphs and lists</b>with their headings</li><li><b>Embeddings</b>worked out on your own device</li><li><b>The three closest passages</b>and the sentence that fits best</li><li class="good"><b>You read the source itself</b>If the question sounds like danger, helplines come first</li></ol></div>
</div>
<p>In 2023 the person also answered ten questions that we had written ourselves, in one text field. GPT judged the answers with no fixed points or limits. Eight of our ten ask about the same signs as the PHQ-9, so the rebuilt check uses the tested questionnaire instead:</p>
<table class="plain" id="old"><thead><tr><th>Our question in 2023</th><th>In the PHQ-9</th></tr></thead><tbody></tbody></table>

<h2>What it cannot do</h2>
<ul>
<li>Recognising danger is not certain. It looks for certain words and for sentences that are close to six examples, and it will miss some. The helpline is at the top of every page for that reason.</li>
<li>The questions and texts are in English. A tested Nepali version of the PHQ-9 exists, and it should be used rather than my own translation.</li>
<li>No health worker has reviewed this page.</li>
</ul>
<h2>What I would do next</h2>
<ul>
<li>Get the tested Nepali questionnaire, with permission, and let a counsellor in Nepal go through every sentence here.</li>
<li>Add Nepali health texts and a model that understands Nepali, tested with questions written by other people.</li>
<li>Try it with a few adults and a health worker present, and see whether the printed sheet helps the conversation.</li>
</ul>
<p><a href="https://github.com/Sushan-Adhikari/MastiskaTrack">Code, sources and tests</a></p>`;

const dots = (ill, well) => `<span class="dots">${'<i class="on"></i>'.repeat(ill)}${'<i></i>'.repeat(well)}</span>`;
function patients() {
  const n = +main.querySelector('#ill').value, found = Math.round(0.94 * n), alarms = Math.round(0.2 * (125 - n));
  main.querySelector('#ill-out').textContent = n;
  main.querySelector('#patients').innerHTML = `<div><b>10 points or more</b>${dots(found, alarms)}<p>${found} of ${found + alarms} have depression, ${Math.round(found / (found + alarms) * 100)}%</p></div><div><b>Below 10</b>${dots(n - found, 125 - n - alarms)}<p>${n - found} of ${125 - found - alarms} ${n - found === 1 ? 'has' : 'have'} depression</p></div>`;
}

async function compare(e) {
  e.preventDefault();
  const box = main.querySelector('#arrows'), texts = ['one', 'two'].map(id => main.querySelector(`#${id}`).value.trim());
  if (texts.includes('')) return;
  box.innerHTML = '<p>Working it out.</p>';
  try {
    const model = await getModel(), [a, b] = texts.map(t => embed(model, t)), c = cosine(a, b), angle = Math.acos(Math.min(1, c)), x = 150 * Math.cos(angle), y = 150 * Math.sin(angle);
    const chips = t => el('p', { className: 'chips' }, tokens(t, model.vocab).map(p => el('span', { textContent: p })));
    box.innerHTML = `<svg viewBox="-60 -165 230 180" role="img" aria-label="Two arrows with ${Math.round(angle * 180 / Math.PI)} degrees between them"><path class="a" d="M0 0H150"/><path class="a" d="M141 -6L152 0L141 6"/><g class="second"><path d="M0 0L${x} ${-y}"/><path d="M-9 -6L2 0L-9 6" transform="translate(${x} ${-y}) rotate(${-angle * 180 / Math.PI})"/></g><path class="arc" d="M40 0A40 40 0 0 0 ${40 * Math.cos(angle)} ${-40 * Math.sin(angle)}"/></svg><div class="says"><p class="big"><b>${c.toFixed(2)}</b> ${c > 0.6 ? 'Nearly the same meaning.' : c > 0.35 ? 'Related.' : c > 0.2 ? 'Loosely related.' : 'Nothing much in common.'} The angle is ${Math.round(angle * 180 / Math.PI)}°.</p></div>`;
    box.querySelector('.says').append(el('p', { textContent: 'The pieces that the model sees:' }), chips(texts[0]), chips(texts[1]));
  } catch { box.innerHTML = '<p>The model could not be loaded. Check your connection and press Compare again.</p>'; }
}

export function how() {
  show(el('div', { className: 'how', innerHTML: PAGE }));
  main.querySelector('#old tbody').append(...OLD.map(([q, n]) => el('tr', {}, el('td', { textContent: q }), el('td', { textContent: n ? QUESTIONS[n - 1].split(/ — | \(|, such/)[0] : 'Not asked' }))));
  main.querySelector('#ill').oninput = patients;
  main.querySelector('#compare').onsubmit = compare;
  patients();
}
