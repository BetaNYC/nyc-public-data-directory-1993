#!/usr/bin/env python3
"""Turn the page-by-page OCR of the scan into plain text.

The scan's own text layer (source/extracted-text.txt) is full of misreadings
("aqency", "APPLZCATZON"). The scan was read again with dots.ocr, a
vision-language model that ran locally on this Mac (see README, "How the scan
was read"). Its page records are source/ocr/page_XXXX.json.

dots.ocr left the signature blocks on pages 6 and 13 as pictures with no text,
so those two pages use Tesseract's reading (source/ocr/tesseract/).

pages() gives (0-based page index, text) for scripts/parse_directory.py.
Run directly, it writes source/ocr-text.txt for the site's Full Text search.

Usage: python3 scripts/build_ocr_text.py
"""
import html
import json
import re
from pathlib import Path

SRC = Path(__file__).resolve().parent.parent / "source"
OCR = SRC / "ocr"


def element_text(e):
    t = e.get("text") or ""
    if e["category"] == "Table":  # one <td> per line, as the typescript reads
        t = re.sub(r"</t[dh]>|</tr>|<br\s*/?>", "\n", t)
        t = html.unescape(re.sub(r"<[^>]+>", "", t))
    t = t.replace("**", "")
    return re.sub(r"(?m)^#+\s+", "", t)


def pages():
    out = []
    for f in sorted(OCR.glob("page_*.json")):
        fallback = OCR / "tesseract" / (f.stem + ".txt")
        if fallback.exists():
            text = fallback.read_text()
        else:
            text = "\n".join(element_text(e) for e in json.loads(f.read_text())["elements"])
        out.append((int(f.stem[5:]) - 1, re.sub(r"\n{3,}", "\n\n", text).strip()))
    return out


def main():
    ps = pages()
    assert [i for i, _ in ps] == list(range(169)), "expected pages 1-169"
    (SRC / "ocr-text.txt").write_text(
        "\n\n".join(f"=== PDF page {i + 1} ===\n{t}" for i, t in ps) + "\n")
    print(f"wrote source/ocr-text.txt ({len(ps)} pages)")


if __name__ == "__main__":
    main()
