#!/usr/bin/env python3
"""Write one small share page per record (rec/N/) and per agency (agency/N/).

Social sites read a link's preview from the page it points to and ignore
everything after "#", so the search site's #rec=N links all preview as the
home page. Each page here carries its own title and description for the
preview, then sends the visitor on to the record in the search site.

Numbering matches site/app.js: records in file order across agencies, agencies
in file order. The GitHub Pages workflow runs this before every publish; the
output is git-ignored.

Usage: python3 scripts/build_share_pages.py [--base URL]
"""
import argparse
import json
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data" / "public-data-directory-1993-clean.json"
BASE = "https://betanyc.github.io/nyc-public-data-directory-1993/"

PAGE = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<meta name="description" content="{desc}">
<meta name="author" content="BetaNYC">
<link rel="canonical" href="{url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Public Data Directory 1993">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{base}site/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="The Public Data Directory 1993 search site, styled like an early-1990s desktop.">
<meta name="twitter:card" content="summary_large_image">
<meta http-equiv="refresh" content="0; url=../../#{hash}">
<script>location.replace("../../#{hash}");</script>
</head>
<body>
<p><a href="../../#{hash}">{title}</a></p>
</body>
</html>
"""


def clip(s, n=200):
    s = " ".join((s or "").split())
    return s if len(s) <= n else s[: n - 1].rsplit(" ", 1)[0] + "…"


def write(kind, i, title, desc, base):
    d = ROOT / kind / str(i)
    d.mkdir(parents=True, exist_ok=True)
    (d / "index.html").write_text(PAGE.format(
        title=escape(title), desc=escape(desc), base=base,
        url=f"{base}{kind}/{i}/", hash=f"{kind}={i}"))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default=BASE, help="site URL, ending in /")
    base = ap.parse_args().base
    doc = json.loads(DATA.read_text())
    n = 0
    for ai, a in enumerate(doc["agencies"]):
        apps = a["applications"]
        write("agency", ai, f"{a['agency_name']} (1993)",
              f"{len(apps)} database{'s' if len(apps) != 1 else ''} listed in NYC's 1993 Public Data Directory. "
              + clip(a.get("mission_statement"), 150), base)
        for ap_ in apps:
            year = ap_.get("year_activated") or "year unknown"
            write("rec", n, f"{ap_['application_name'] or '(no name)'} (1993)",
                  f"{a['agency_name']}, activated {year}. "
                  + clip(ap_.get("application_description")), base)
            n += 1
    # The site numbers the same way; a mismatch means the data changed shape.
    assert n == doc["application_count"], (n, doc["application_count"])
    assert len(doc["agencies"]) == doc["agency_count"]
    print(f"wrote {n} record pages and {len(doc['agencies'])} agency pages")


if __name__ == "__main__":
    main()
