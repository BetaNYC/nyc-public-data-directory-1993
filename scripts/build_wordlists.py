#!/usr/bin/env python3
"""Build civic word lists for the OCR review (scripts/check_ocr_words.py).

Each list is a plain set of lowercase words, one per line, taken from a public
New York City source. They answer one question: "is this a real civic word?"
They are never used to change a 1993 word into a modern one.

Sources (local copies; pass the paths you have):
  --charter DIR    markdown of the NYC Charter, Administrative Code and Rules
                   (BetaNYC/nyc-charter-laws-rules, data/index/markdown/)
  --greenbook CSV  The Green Book, NYC Open Data mdcw-n682 (DCAS)
  --agencies CSV   NYC Governance Organizations, NYC Open Data t3jq-9nkf (MODA)

Writes data/wordlists/<name>.txt and records what it read in
data/wordlists/SOURCES.json. Person names in the Green Book are skipped: only
agency, acronym, division and title columns are read.

Usage:
  python3 scripts/build_wordlists.py --charter ~/Code/nyc-charter-laws-rules/data/index/markdown \
      --greenbook greenbook.csv --agencies t3jq-9nkf.csv
"""
import argparse
import csv
import datetime
import json
import re
from collections import Counter
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "data" / "wordlists"
WORD = re.compile(r"[A-Za-z][A-Za-z'-]*[A-Za-z]")
MIN_CHARTER_COUNT = 2  # a word seen once in 130 MB of law text may be a typo there


def words(text):
    for w in WORD.findall(text):
        for part in w.split("-"):
            if len(part) >= 2:
                yield part.lower().strip("'")


def save(name, vocab, source):
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / f"{name}.txt").write_text("\n".join(sorted(vocab)) + "\n")
    source["words"] = len(vocab)
    return source


def from_columns(path, columns):
    vocab = set()
    with open(path, newline="") as f:
        for row in csv.DictReader(f):
            for c in columns:
                vocab.update(words(row.get(c) or ""))
    return vocab


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--charter", type=Path)
    ap.add_argument("--greenbook", type=Path)
    ap.add_argument("--agencies", type=Path)
    a = ap.parse_args()
    today = datetime.date.today().isoformat()
    meta = json.loads((OUT / "SOURCES.json").read_text()) if (OUT / "SOURCES.json").exists() else {}

    if a.charter:
        counts = Counter()
        files = sorted(a.charter.glob("*.md"))
        for p in files:
            counts.update(words(p.read_text(errors="replace")))
        meta["charter-code-rules"] = save("charter-code-rules",
            {w for w, n in counts.items() if n >= MIN_CHARTER_COUNT}, {
                "source": "NYC Charter, Administrative Code and Rules (American Legal Publishing), via BetaNYC/nyc-charter-laws-rules",
                "files": [p.name for p in files], "min_count": MIN_CHARTER_COUNT, "built": today})
    if a.greenbook:
        meta["greenbook"] = save("greenbook", from_columns(a.greenbook, [
            "Agency Name", "Agency Acronym", "Office Title", "Division Name", "Parent Division",
            "Grand Parent Division", "Great Grand Parent Division"]), {
                "source": "The Green Book, NYC Open Data mdcw-n682 (DCAS)",
                "url": "https://data.cityofnewyork.us/dataset/mdcw-n682",
                "columns": "agency, acronym, division and title only; no person names", "built": today})
    if a.agencies:
        meta["agencies"] = save("agencies", from_columns(a.agencies, [
            "name", "acronym", "alternate_or_former_names", "alternate_or_former_acronyms",
            "principal_officer_title", "organization_type"]), {
                "source": "NYC Governance Organizations, NYC Open Data t3jq-9nkf (MODA)",
                "url": "https://data.cityofnewyork.us/dataset/t3jq-9nkf", "built": today})

    (OUT / "SOURCES.json").write_text(json.dumps(meta, indent=2) + "\n")
    for k, v in meta.items():
        print(f"{k}: {v['words']} words")


if __name__ == "__main__":
    main()
