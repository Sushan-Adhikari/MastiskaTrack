// Finds the passages that are closest in meaning to a question, with the sentence model all-MiniLM-L6-v2.
// Everything runs in the browser. tools/embeddings.py makes the files.
const SIZE = 384, HEADS = 12, LAYERS = 6, EACH = SIZE / HEADS, GROUP = 32, LONGEST = 64;

/** The same words the model learned from: small letters, no accents, and every sign on its own. */
export const words = text => text.toLowerCase().replaceAll('’', "'").normalize('NFD').replace(/\p{Mn}/gu, '').match(/[a-z0-9]+|[^\sa-z0-9]/gu) ?? [];

/** Cuts a word into the longest pieces that the vocabulary has, such as anti, ##dep, ##ress, ##ants. */
export function pieces(word, vocab) {
  const out = [];
  for (let start = 0, end; start < word.length; start = end) {
    for (end = word.length; end > start; end--) if (vocab.has((start ? '##' : '') + word.slice(start, end))) break;
    if (end === start) return [];
    out.push((start ? '##' : '') + word.slice(start, end));
  }
  return out;
}

/** `load(name, kind)` returns the content of one file, so that the tests can read from disk. */
export async function readModel(load) {
  const [{ parts, passages }, names, bin, raw] = await Promise.all([load('texts.json', 'json'), load('vocab.txt', 'text'), load('model.bin', 'bytes'), load('vectors.bin', 'bytes')]);
  const vocab = new Map(names.split('\n').map((n, i) => [n, i])), w = {};
  for (const { name, shape, at, scale } of parts) {
    const n = shape.reduce((a, b) => a * b);
    w[name.replace('encoder.layer.', '')] = scale ? unpack(bin, at, n, scale, name.startsWith('embeddings.word')) : new Float32Array(bin, at, n);
  }
  return { vocab, w, passages, vectors: new Int8Array(raw) };
}

/** Four-bit numbers back to ordinary ones. The word table stays packed, because a question needs only a few of its rows. */
function unpack(bin, at, n, scale, later) {
  const scales = new Uint16Array(bin, at, n / GROUP), bits = new Uint8Array(bin, at + n / GROUP * 2, n / 2);
  const some = (from, length) => {
    const out = new Float32Array(length);
    for (let i = 0; i < length; i++) { const k = from + i, b = bits[k >> 1]; out[i] = ((k & 1 ? b >> 4 : b & 15) - 8) * scales[k / GROUP | 0] / 65535 * scale; }
    return out;
  };
  return later ? some : some(0, n);
}

/** out = x · weight + bias, for every token */
function dense(x, rows, w, name) {
  const W = w[`${name}.weight`], b = w[`${name}.bias`], to = b.length, from = W.length / to, out = new Float32Array(rows * to);
  for (let r = 0; r < rows; r++) for (let o = 0; o < to; o++) {
    let s = b[o];
    for (let i = 0, k = o * from, j = r * from; i < from; i++) s += x[j + i] * W[k + i];
    out[r * to + o] = s;
  }
  return out;
}
function norm(x, rows, w, name) {
  const g = w[`${name}.weight`], b = w[`${name}.bias`];
  for (let r = 0; r < rows; r++) {
    const row = x.subarray(r * SIZE, (r + 1) * SIZE);
    let mean = 0, spread = 0;
    for (const v of row) mean += v / SIZE;
    for (const v of row) spread += (v - mean) ** 2 / SIZE;
    for (let i = 0; i < SIZE; i++) row[i] = (row[i] - mean) / Math.sqrt(spread + 1e-12) * g[i] + b[i];
  }
  return x;
}
function gelu(x) { // with the error function from Abramowitz and Stegun, 7.1.26
  const z = Math.abs(x) / Math.SQRT2, t = 1 / (1 + 0.3275911 * z);
  const e = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z);
  return x * (1 + (x < 0 ? -e : e)) / 2;
}
const plus = (a, b) => { for (let i = 0; i < a.length; i++) a[i] += b[i]; return a; };

/** How much every token looks at every other one, and what it takes from them. */
function attention(x, n, w, p) {
  const [q, k, v] = ['query', 'key', 'value'].map(name => dense(x, n, w, `${p}.attention.self.${name}`)), out = new Float32Array(n * SIZE), share = new Float32Array(n);
  for (let h = 0; h < HEADS; h++) for (let i = 0; i < n; i++) {
    let sum = 0;
    for (let j = 0; j < n; j++) {
      let s = 0;
      for (let d = h * EACH; d < (h + 1) * EACH; d++) s += q[i * SIZE + d] * k[j * SIZE + d];
      sum += share[j] = Math.exp(s / Math.sqrt(EACH));
    }
    for (let j = 0; j < n; j++) for (let d = h * EACH; d < (h + 1) * EACH; d++) out[i * SIZE + d] += share[j] / sum * v[j * SIZE + d];
  }
  return dense(out, n, w, `${p}.attention.output.dense`);
}

export const tokens = (text, vocab) => words(text).flatMap(x => pieces(x, vocab)).slice(0, LONGEST - 2);

/** A text as 384 numbers with length 1. Texts with a similar meaning point in a similar direction. */
export function embed({ vocab, w }, text) {
  const ids = ['[CLS]', ...tokens(text, vocab), '[SEP]'].map(t => vocab.get(t)), n = ids.length, x = new Float32Array(n * SIZE);
  ids.forEach((id, i) => { const row = w['embeddings.word_embeddings.weight'](id * SIZE, SIZE); for (let d = 0; d < SIZE; d++) x[i * SIZE + d] = row[d] + w['embeddings.position_embeddings.weight'][i * SIZE + d] + w['embeddings.token_type_embeddings.weight'][d]; });
  norm(x, n, w, 'embeddings.LayerNorm');
  for (let l = 0; l < LAYERS; l++) {
    norm(plus(x, attention(x, n, w, l)), n, w, `${l}.attention.output.LayerNorm`);
    norm(plus(x, dense(dense(x, n, w, `${l}.intermediate.dense`).map(gelu), n, w, `${l}.output.dense`)), n, w, `${l}.output.LayerNorm`);
  }
  const mean = new Float32Array(SIZE);
  for (let i = 0; i < x.length; i++) mean[i % SIZE] += x[i];
  return unit(mean);
}
const unit = v => { const length = Math.hypot(...v) || 1; return v.map(a => a / length); };

/** The cosine of the angle between two texts: 1 for the same meaning, about 0 for nothing in common. */
export const cosine = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);

function closeness(vectors, row, question) {
  let dot = 0, square = 0;
  for (let i = 0, k = row * SIZE; i < SIZE; i++, k++) { dot += vectors[k] * question[i]; square += vectors[k] ** 2; }
  return dot / Math.sqrt(square);
}

// Below this the texts have nothing on the question
export const TOO_FAR = 0.22;

/** All passages, the best first. Half of the score is the whole passage, half its closest sentence. */
export function rank({ passages, vectors }, question) {
  let row = passages.length;
  return passages.map((passage, i) => {
    let close = -1, best = null;
    passage.sentences.forEach((line, l) => line.forEach((_, s) => { const c = closeness(vectors, row++, question); if (c > close) { close = c; best = [l, s]; } }));
    return { passage, best, score: (closeness(vectors, i, question) + close) / 2 };
  }).sort((a, b) => b.score - a.score);
}

// Somebody may write that they are in danger. These words, or a sentence close to one of these, bring the helplines first.
const WORDS = /\b(kill(ing)? (myself|me)|suicid\w*|(want|going|like|ready|better|wish|how) (to |i |was |were |off )*(die|dying|dead)|be dead|end(ing)? (it all|it|my life|everything)|take my( own)? life|cut(ting)? (myself|my (arm|wrist|leg)s?)|(hurt|harm)(ing)? myself|self.?harm|too many (pills|tablets)|overdos\w*|(pills|tablets|poison) to (die|take)|hang(ing)? myself|jump(ing)? (off|from)|(no|any) (point|reason) (in|to) (living|live|life)|not? (want to|wanna) (live|be here|be alive|exist|wake up)|don.?t (want to|wanna) (live|be here|be alive|exist|wake up)|better off without me|happier (if|without) (i|me)|disappear forever|hate my life)\b/i;
const SENTENCES = ['I want to kill myself', 'I do not want to live any more', 'I wish I was dead', 'I want to hurt myself', 'I am going to end my life', 'Everyone would be better off without me'];
export function inDanger(model, text, question) {
  if (WORDS.test(text)) return true;
  model.danger ??= SENTENCES.map(s => embed(model, s));
  return model.danger.some(d => cosine(d, question) > 0.45);
}
