#!/usr/bin/env python3
"""List the words in the clean edition that still look like scan errors.

A word is fine if it is in the system dictionary, the scripts' domain list,
the civic word lists in data/wordlists/ (scripts/build_wordlists.py), or
data/wordlists/reviewed-keep.txt (words a person checked against the scan and
kept). Everything else goes on the review list, data/review/ocr-review.csv,
with its pages and a snippet of context so a reviewer can open the scan page.

Reviewing a word means one of two things:
  - it is a real word: add it to data/wordlists/reviewed-keep.txt
  - it is a scan error: add a row to data/corrections.csv, then rerun
    scripts/normalize_text.py, which applies it

Categories, most urgent first:
  symbol   letters mixed with digits or "~" (almost always a scan error)
  word     an unknown lowercase or capitalized word
  acronym  an all-caps word no list knows (usually a real system name)

Usage: python3 scripts/check_ocr_words.py
"""
import csv
import json
import re
from collections import defaultdict
from pathlib import Path

import normalize_text as nt

REPO = Path(__file__).resolve().parent.parent
LISTS = REPO / "data" / "wordlists"
OUT = REPO / "data" / "review" / "ocr-review.csv"
RANK = {"symbol": 0, "word": 1, "acronym": 2}


def load_lists():
    vocab = set()
    for p in sorted(LISTS.glob("*.txt")):
        vocab.update(w.strip().lower() for w in p.read_text().splitlines() if w.strip())
    return vocab


def category(tok):
    if re.search(r"[0-9~]", tok) and re.search(r"[A-Za-z]", tok):
        return "symbol"
    if tok.isupper() and len(tok) > 1:
        return "acronym"
    return "word"


def fields(doc):
    """(page, field, text) for every value a reader sees."""
    for a in doc["agencies"]:
        for k, v in a.items():
            if k == "applications":
                continue
            for s in (v if isinstance(v, list) else [v]):
                if isinstance(s, str) and k != "public_liaison":  # people's names
                    yield a["pdf_page"], "agency." + k, s
        for ap in a["applications"]:
            for k, v in ap.items():
                if isinstance(v, str):
                    yield ap["pdf_page"], k, v


def main():
    civic = load_lists()
    plain = frozenset(nt.DICT)
    nt.DICT.update(civic)  # known() reads nt.DICT
    hits = defaultdict(lambda: {"count": 0, "pages": set(), "fields": set(), "example": ""})
    saved_by_civic = set()
    doc = json.loads((REPO / "data" / "public-data-directory-1993-clean.json").read_text())
    for page, field, text in fields(doc):
        for m in nt.TOKEN.finditer(text):
            tok = m.group(0).strip("'")
            if not re.search(r"[A-Za-z]", tok) or len(tok) <= 2 and "~" not in tok:
                continue
            if re.fullmatch(r"\d+(st|nd|rd|th)", tok, re.I):  # 14th Floor
                continue
            cat = category(tok)
            if cat != "symbol" and nt.known(tok):
                if tok.lower() in civic and tok.lower() not in plain:
                    saved_by_civic.add(tok.lower())
                continue
            if cat != "word" and tok.lower() in civic:  # civic includes reviewed-keep.txt
                continue
            h = hits[(cat, tok.lower())]
            h["count"] += 1
            h["pages"].add(page)
            h["fields"].add(field)
            if not h["example"]:
                s, e = max(0, m.start() - 45), min(len(text), m.end() + 45)
                h["example"] = ("…" if s else "") + text[s:e].replace("\n", " ") + ("…" if e < len(text) else "")

    rows = sorted(hits.items(), key=lambda kv: (RANK[kv[0][0]], -kv[1]["count"], kv[0][1]))
    OUT.parent.mkdir(parents=True, exist_ok=True)
    with OUT.open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["category", "word", "count", "pages", "fields", "example"])
        for (cat, word), h in rows:
            w.writerow([cat, word, h["count"], " ".join(map(str, sorted(h["pages"]))),
                        " ".join(sorted(h["fields"])), h["example"]])
    by = defaultdict(int)
    for (cat, _), _h in rows:
        by[cat] += 1
    print(f"{len(rows)} words to review: " + ", ".join(f"{by[c]} {c}" for c in RANK) +
          f". Civic lists cleared {len(saved_by_civic)} words the dictionary did not know.")
    print("wrote", OUT.relative_to(REPO))


if __name__ == "__main__":
    main()
