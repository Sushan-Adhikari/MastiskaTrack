"""Make the files behind "Look it up": the language model in 4-bit numbers, and the passages with their embeddings.

The model is all-MiniLM-L6-v2 (Apache 2.0), which turns a text into 384 numbers. web/language.js runs it in the browser.
Needs numpy, a folder with the model's vocab.txt and model.safetensors, and a folder with the three NIMH pages as .html:

    python tools/embeddings.py MODEL_FOLDER PAGES_FOLDER
"""
import json
import math
import re
import struct
import sys
import unicodedata
from html.parser import HTMLParser
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
PAGES = {"depression": "depression", "ptsd": "post-traumatic-stress-disorder-ptsd", "stress": "so-stressed-out-fact-sheet"}
LONGEST_QUESTION = 64  # tokens
GROUP = 32  # neighbours that share a scale


# ---- the model, in numpy ----
class MiniLM:
    def __init__(self, folder):
        raw = (Path(folder) / "model.safetensors").read_bytes()
        n = struct.unpack("<Q", raw[:8])[0]
        self.w = {k: np.frombuffer(raw, "<f4", offset=8 + n + v["data_offsets"][0], count=math.prod(v["shape"])).reshape(v["shape"])
                  for k, v in json.loads(raw[8:8 + n]).items() if k != "__metadata__" and v["dtype"] == "F32"}

    def dense(self, x, name):
        return x @ self.w[name + ".weight"].T + self.w[name + ".bias"]

    def norm(self, x, name):
        x = x - x.mean(-1, keepdims=True)
        return x / np.sqrt((x * x).mean(-1, keepdims=True) + 1e-12) * self.w[name + ".weight"] + self.w[name + ".bias"]

    def __call__(self, ids):
        """ids: (batch, length), all of the same length. Returns the mean over the tokens."""
        b, t = ids.shape
        w = self.w
        x = w["embeddings.word_embeddings.weight"][ids] + w["embeddings.position_embeddings.weight"][:t] + w["embeddings.token_type_embeddings.weight"][0]
        x = self.norm(x, "embeddings.LayerNorm")
        for i in range(6):
            p = f"encoder.layer.{i}."
            q, k, v = (self.dense(x, f"{p}attention.self.{n}").reshape(b, t, 12, 32).transpose(0, 2, 1, 3) for n in ("query", "key", "value"))
            a = q @ k.transpose(0, 1, 3, 2) / math.sqrt(32)
            a = np.exp(a - a.max(-1, keepdims=True))
            a = (a / a.sum(-1, keepdims=True) @ v).transpose(0, 2, 1, 3).reshape(b, t, 384)
            x = self.norm(x + self.dense(a, p + "attention.output.dense"), p + "attention.output.LayerNorm")
            h = self.dense(x, p + "intermediate.dense")
            h = 0.5 * h * (1 + erf(h / math.sqrt(2)))
            x = self.norm(x + self.dense(h, p + "output.dense"), p + "output.LayerNorm")
        return x.mean(1)


def erf(x):  # Abramowitz and Stegun 7.1.26, error below 1.5e-7
    t = 1 / (1 + 0.3275911 * np.abs(x))
    y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * np.exp(-x * x)
    return np.sign(x) * y


def words(text):
    text = "".join(c for c in unicodedata.normalize("NFD", text.lower().replace("’", "'")) if unicodedata.category(c) != "Mn")
    return re.findall(r"[a-z0-9]+|[^\sa-z0-9]", text)


def pieces(word, vocab):
    out, start = [], 0
    while start < len(word):
        for end in range(len(word), start, -1):
            p = ("##" if start else "") + word[start:end]
            if p in vocab:
                out.append(p)
                start = end
                break
        else:
            return []
    return out


def tokens(text, vocab):
    return [p for w in words(text) for p in pieces(w, vocab)]


# ---- the passages ----
class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.out, self.kind, self.text, self.skip = [], None, "", 0

    def flush(self):
        t = re.sub(r"\s+", " ", self.text).strip()
        if t and self.kind:
            self.out.append((self.kind, t))
        self.kind, self.text = None, ""

    def handle_starttag(self, tag, attrs):
        self.skip += tag in ("script", "style", "nav", "footer", "header", "figure")
        if tag in ("h1", "h2", "h3", "p", "li"):
            self.flush()
            self.kind = tag

    def handle_endtag(self, tag):
        self.skip = max(0, self.skip - (tag in ("script", "style", "nav", "footer", "header", "figure")))
        if tag in ("h1", "h2", "h3", "p", "li"):
            self.flush()

    def handle_data(self, d):
        if not self.skip:
            self.text += d


# American services and research, which do not help a reader in Nepal
LEAVE_OUT = re.compile(r"988|SAMHSA|Substance Abuse and Mental Health|clinical trial|NIMH|National Center for PTSD, a program|MedlinePlus|public domain|DEPARTMENT|Download PDF|En español", re.I)
POINTERS = re.compile(r"\s*(Learn more|Find tips|Find more information|Read the latest|Information about medication changes)[^.]*\.")
SKIP = {"Reprints", "For more information", "More Resources", "What are clinical trials and why are they important?", "Where can I find more information on PTSD?",
        "Are there clinical trials studying PTSD?", "How can I find help?", "How can I find help for depression?"}
LONGEST = 700


def passages(folder):
    """Whole paragraphs and lists, each with its heading. A list stays with the sentence that introduces it."""
    out = []
    for doc, file in PAGES.items():
        page = Page()
        page.feed((Path(folder) / f"{file}.html").read_text(encoding="utf8"))
        items = page.out[next(i for i, (k, _) in enumerate(page.out) if k == "h1") + 1:]
        section, now = None, None
        for kind, text in items:
            if kind in ("h1", "h2", "h3"):
                if section == "Reprints":
                    break
                section, now = text, None
                continue
            text = POINTERS.sub("", text).strip()
            if not text or not section or section in SKIP or LEAVE_OUT.search(text):
                if kind == "p":
                    now = None
                continue
            full = now and sum(map(len, now["lines"])) + len(text) > LONGEST
            joins = kind == "li" and now and not full
            if not joins:
                now = {"doc": doc, "section": section, "lines": []}
                out.append(now)
            now["lines"].append(("• " if kind == "li" else "") + text)
    return out


def plain(p):
    return p["section"] + " " + " ".join(l.removeprefix("• ") for l in p["lines"])


def sentences(line):
    return re.split(r"(?<=[.!?])\s+(?=[A-Z])", line.removeprefix("• "))


# ---- the files ----
def four_bits(x):
    """Every number becomes a whole number from -7 to 7. Each 32 neighbours share a scale, kept in 16 bits."""
    rows, cols = x.shape
    y = x.reshape(rows * cols // GROUP, GROUP)
    scale = np.abs(y).max(1) / 7
    most = float(scale.max())
    scale16 = np.maximum(1, np.round(scale / most * 65535)).astype("<u2")
    q = np.clip(np.round(y / (scale16[:, None] / 65535 * most)), -7, 7).astype(int).reshape(-1) + 8
    return scale16.tobytes() + (q[::2] | q[1::2] << 4).astype("u1").tobytes(), most


def main():
    folder, pages = map(Path, sys.argv[1:3])
    names = (folder / "vocab.txt").read_text(encoding="utf8").rstrip("\n").split("\n")
    vocab, model = {n: i for i, n in enumerate(names)}, MiniLM(folder)

    def embed(text):
        ids = [vocab["[CLS]"], *(vocab[t] for t in tokens(text, vocab)[:254]), vocab["[SEP]"]]
        v = model(np.array([ids]))[0]
        return v / np.linalg.norm(v)

    ps = passages(pages)
    for p in ps:
        p["sentences"] = [sentences(line) for line in p["lines"]]
        p["list"] = [line.startswith("• ") for line in p["lines"]]
    vectors = np.array([embed(plain(p)) for p in ps] + [embed(s) for p in ps for line in p["sentences"] for s in line])
    texts = [{k: p[k] for k in ("doc", "section", "sentences", "list")} for p in ps]

    blob, parts = b"", []
    for name, x in model.w.items():
        if "pooler" in name or "position_ids" in name:
            continue
        if "position_embeddings" in name:
            x = x[:LONGEST_QUESTION]
        if "token_type" in name:
            x = x[:1]
        if x.ndim == 2 and len(x) > 1:
            data, most = four_bits(x)
            parts.append({"name": name, "shape": x.shape, "at": len(blob), "scale": most})
        else:
            data = x.astype("<f4").tobytes()
            parts.append({"name": name, "shape": x.shape, "at": len(blob)})
        blob += data + b"\0" * (-len(data) % 4)
    web = ROOT / "web/language"
    web.mkdir(exist_ok=True)
    (web / "model.bin").write_bytes(blob)
    (web / "vocab.txt").write_text("\n".join(names), encoding="utf8")
    (web / "vectors.bin").write_bytes(np.round(vectors * 127 / np.abs(vectors).max()).astype("i1").tobytes())
    (web / "texts.json").write_text(json.dumps({"parts": parts, "passages": texts}, ensure_ascii=False), encoding="utf8")
    # the same sentences, worked out here in full, for tests/language.test.mjs
    check = ["I jump at every loud noise", "How long do antidepressants take to work?", "Café, naïve; it’s 3 o'clock"]
    (ROOT / "tests/embeddings.json").write_text(json.dumps([{"text": t, "tokens": tokens(t, vocab), "vector": [round(float(v), 5) for v in embed(t)]} for t in check], ensure_ascii=False))
    print(f"{len(ps)} passages, {len(vectors) - len(ps)} sentences, model {len(blob) / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
