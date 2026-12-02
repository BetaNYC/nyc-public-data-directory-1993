#!/usr/bin/env python3
"""Produce the "clean" edition of the 1993 Public Data Directory data.

Reads:  data/public-data-directory-1993.json  (the scan as dots.ocr read it)
        data/corrections.csv                  (fixes a person checked against the scan)
Writes: data/public-data-directory-1993-clean.json
        data/public-data-directory-1993-applications-clean.csv

The clean edition is the reading plus the reviewed corrections, nothing else.
The substitution rules that repaired the PDF's old text layer (q->g, z->i, ...)
were retired when the scan was re-read: on clean text they turned real words
into wrong ones ("has" -> "mas"). DICT, TOKEN and known() stay for
scripts/check_ocr_words.py.
"""
import csv
import json
import re
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
DATA = REPO / "data"

DOMAIN_WORDS = {
    "citywide", "online", "database", "databases", "printout", "printouts",
    "reimbursement", "reimbursements", "subsystem", "subsystems", "workload",
    "payroll", "payrolls", "backlog", "microfilm", "micrographics",
    "intergovernmental", "programmatic", "demographics", "geocoded",
    "adjudication", "adjudications", "arrestee", "arrestees", "recidivism",
    "vouchering", "misdemeanor", "misdemeanors", "landmarked", "rezoning",
    "brooklyn", "queens", "manhattan", "bronx", "yorkers",
    "immunobiology", "retrovirology", "geosupport", "geocoding",
}


def load_dictionary():
    words = set(DOMAIN_WORDS)
    for p in ("/usr/share/dict/words",):
        try:
            with open(p) as f:
                words.update(w.strip().lower() for w in f)
        except OSError:
            pass
    if len(words) < 10000:
        sys.exit("system dictionary not found; refusing to normalize blind")
    return words


DICT = load_dictionary()
TOKEN = re.compile(r"[A-Za-z0-9~']+")

FIXES = {}

# Reviewed fixes: one row per scan word a person checked against the scan page
# (data/corrections.csv; review list: scripts/check_ocr_words.py).
with (DATA / "corrections.csv").open(newline="") as _f:
    for _row in csv.DictReader(_f):
        FIXES[_row["scan_text"].strip().lower()] = _row["fix"].strip()


def known(word):
    w = word.lower().strip("'")
    if not w or w.isdigit() or len(w) <= 2 or w in DICT:
        return True
    if w.endswith("'s") and w[:-2] in DICT:
        return True
    # /usr/share/dict/words omits most inflected forms; check the stem
    for suf in ("s", "es", "ed", "ing", "ly"):
        if w.endswith(suf) and len(w) - len(suf) >= 3:
            stem = w[: -len(suf)]
            if stem in DICT or stem + "e" in DICT:
                return True
            # doubled final consonant: planning -> plann -> plan
            if suf in ("ed", "ing") and len(stem) >= 4 and stem[-1] == stem[-2] and stem[:-1] in DICT:
                return True
    # categories -> category
    if w.endswith("ies") and len(w) >= 6 and w[:-3] + "y" in DICT:
        return True
    return False


STATS = {"repaired": 0}


def normalize_token(m):
    word = m.group(0)
    fix = FIXES.get(word.lower())
    if fix is None:
        return word
    STATS["repaired"] += 1
    return fix.capitalize() if word[0].isupper() else fix


def normalize_str(s):
    return TOKEN.sub(normalize_token, s)


def walk(obj):
    if isinstance(obj, str):
        return normalize_str(obj)
    if isinstance(obj, list):
        return [walk(x) for x in obj]
    if isinstance(obj, dict):
        return {k: walk(v) for k, v in obj.items()}
    return obj


def main():
    doc = json.loads((DATA / "public-data-directory-1993.json").read_text())
    clean = walk(doc)
    clean["extraction_note"] = (
        "Clean edition: the dots.ocr reading of the scan plus fixes a person checked "
        "against the scan (data/corrections.csv). For the reading alone, use "
        "public-data-directory-1993.json. Verify citations against the PDF page in "
        "pdf_page.")
    out = DATA / "public-data-directory-1993-clean.json"
    out.write_text(json.dumps(clean, indent=2, ensure_ascii=False))

    csv_path = DATA / "public-data-directory-1993-applications-clean.csv"
    with csv_path.open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["record_id", "agency", "user_bureau", "application_name", "year_activated",
                    "application_description", "database_contents", "status",
                    "confidentiality", "method_of_access", "pdf_page"])
        for a in clean["agencies"]:
            for r in a["applications"]:
                w.writerow([r["record_id"], a["agency_name"], r["user_bureau"], r["application_name"],
                            r["year_activated"], r["application_description"],
                            r["database_contents"], r["status"], r["confidentiality"],
                            r["method_of_access"], r["pdf_page"]])
    print(f"reviewed corrections applied: {STATS['repaired']}")
    print("wrote", out.name, "and", csv_path.name)


if __name__ == "__main__":
    main()
