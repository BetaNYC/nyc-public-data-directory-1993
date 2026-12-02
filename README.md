# NYC Public Data Directory (1993), machine readable

In April 1993, New York City published its first inventory of the computerized databases held by City agencies: the **Public Data Directory, First Edition**. It was produced by the Commission on Public Information and Communication (COPIC) under NYC Charter § 1062, a requirement added by the 1989 Charter revision, with design and preparation funded in part by a grant from the New York Times Foundation.

Nearly two decades before the City's open data law (Local Law 11 of 2012) and the launch of the NYC Open Data portal, this typewritten directory told researchers, community groups, and the public what electronic data the City kept, which agency held it, and who to call about it. It is the direct ancestor of today's open data catalog.

This repository makes that document machine readable for the first time: **37 agencies and 273 database ("application") records**, parsed from the original scan into JSON and CSV.

**Search it online: [betanyc.github.io/nyc-public-data-directory-1993](https://betanyc.github.io/nyc-public-data-directory-1993/)**

## Search it in your browser

The site at **https://betanyc.github.io/nyc-public-data-directory-1993/** (`index.html`, published with GitHub Pages by a workflow on every push to `main`) is a small search site styled after early-1990s desktop software. It reads this repository's own files when it loads, so it always shows what is in `data/` and `source/`:

- **Find a Database** searches the 273 records by the directory's own fields (application name, description, database contents, user bureau, status, confidentiality, method of access), by agency, and by year activated. Switch between the clean edition and the reading as-is, save the results as CSV, and share a search by its URL.
- **Agency Cardfile** shows each of the 37 agency profiles: address, public liaison, phones, mission and its databases.
- **Full Text** searches the text of every page (`source/ocr-text.txt`), including the introduction, users notes and sample FOIL letters.
- **Original Scan** shows the 1993 PDF, and **Data Files** lists every file in this repository to open or download.
- **About 1993** explains the document and how we used AI to build this. **About BetaNYC** introduces BetaNYC, with links to become a BetaBuilder and to subscribe to the newsletter.

On a computer, every window opens when the page loads. On a phone, the page starts with the Directory Manager and Find a Database, and each icon opens its window just below the manager. Every five minutes a small window asks visitors to donate to BetaNYC.

**Direct links.** Each window has its own link, which opens that window on top:

| Window | Link |
|---|---|
| Find a Database | [`#find`](https://betanyc.github.io/nyc-public-data-directory-1993/#find) |
| Agency Cardfile | [`#agencies`](https://betanyc.github.io/nyc-public-data-directory-1993/#agencies) |
| Full Text | [`#text`](https://betanyc.github.io/nyc-public-data-directory-1993/#text) |
| About 1993 | [`#about`](https://betanyc.github.io/nyc-public-data-directory-1993/#about) |
| Original Scan | [`#scan`](https://betanyc.github.io/nyc-public-data-directory-1993/#scan) |
| Data Files | [`#files`](https://betanyc.github.io/nyc-public-data-directory-1993/#files) |
| About BetaNYC | [`#betanyc`](https://betanyc.github.io/nyc-public-data-directory-1993/#betanyc) |

A search is a link too, for example [`#app=find&q=parking`](https://betanyc.github.io/nyc-public-data-directory-1993/#app=find&q=parking).

**Accessible view.** The *Accessible view* button (top right of the Directory Manager, and the first thing a keyboard or screen-reader user reaches) stacks the windows in one column, uses larger text and bigger buttons, and turns off the donation pop-up. The page remembers the choice. Link straight to it with [`#accessible`](https://betanyc.github.io/nyc-public-data-directory-1993/#accessible). In both views the controls are real buttons, links and form fields with labels, result counts are announced, and the result and agency lists work with the arrow keys.

Every record links to its page in the original scan. To run it locally: `python3 -m http.server` in this folder, then open http://localhost:8000. It is plain HTML, CSS and JavaScript (`site/`), with no outside libraries.

Every record and agency has its own link, like `…/rec/256/` or `…/agency/3/`; the **Copy URL** button in each window copies it. Those links point to small share pages that give each record its own preview on social media, then open the record in the search site. The pages are made by `scripts/build_share_pages.py`, which the GitHub Actions workflow (`.github/workflows/pages.yml`) runs every time it publishes the site. They are not kept in git. The older `#rec=256` and `#agency=3` links still work.

## What's here

| Path | Contents |
|---|---|
| `data/public-data-directory-1993.json` | Full structured record, **values as read from the scan**: document metadata, plus each agency's address, public liaison, phone numbers, mission statement, and nested application entries |
| `data/public-data-directory-1993-applications.csv` | Flat table of all 273 application records (as read), one row per database |
| `data/public-data-directory-1993-clean.json` | **Clean edition** of the JSON: the reading plus reviewed corrections (see "Two editions" below) |
| `data/public-data-directory-1993-applications-clean.csv` | Clean edition of the applications table |
| `data/agencies-1993.csv` | One row per agency: durable slug, normalized name, verbatim name, address, public liaison, phones, application count |
| `data/agency-name-registry.csv` | Longitudinal agency-name registry, seeded with the 37 names observed in 1993 (see "Agency name registry" below) |
| `index.html`, `site/` | The browser search site (see above) |
| `source/1993-NYC-Public-Data-Directory.pdf` | The original scan (169 pages) |
| `source/ocr/` | The scan read page by page by dots.ocr (`page_XXXX.json`), plus Tesseract's reading of pages 6 and 13 (`tesseract/`) |
| `source/ocr-text.txt` | Plain text of every page, for full-text search (`scripts/build_ocr_text.py`) |
| `source/extracted-text.txt` | The PDF's original text layer, kept for comparison; it has many misreadings |
| `data/record-ids.csv` | Each record's fixed number (`#rec=N`), so links keep working when records are added |
| `scripts/build_ocr_text.py` | Turns `source/ocr/` into page text |
| `scripts/parse_directory.py` | The parser that produces the data files from the page text |
| `scripts/normalize_text.py` | Produces the clean edition: the reading plus `data/corrections.csv` |
| `scripts/build_agency_tables.py` | Produces the agency table and the name registry |
| `scripts/build_wordlists.py` | Builds civic word lists (`data/wordlists/`) from the Charter, Code and Rules, the Green Book and the City's agency list |
| `scripts/check_ocr_words.py` | Lists clean-edition words that still look like scan errors (`data/review/ocr-review.csv`) |
| `data/corrections.csv` | Fixes a person checked against the scan; `normalize_text.py` applies them |
| `scripts/build_share_pages.py` | Writes the share pages (`rec/`, `agency/`) at publish time |

## Two editions

`public-data-directory-1993.json` holds the values exactly as dots.ocr read them from the scan (see "How the scan was read"). The **clean** edition is that reading plus fixes a person checked against the scan (`data/corrections.csv`), and nothing else. If a value matters, verify it against the PDF page in `pdf_page`.

## Reviewing the clean edition

The new reading still has a few mistakes. To find and fix them:

1. `python3 scripts/check_ocr_words.py` lists every clean-edition word that is not in the system dictionary or in the civic word lists in `data/wordlists/` (built by `scripts/build_wordlists.py` from the NYC Charter, Administrative Code and Rules, the Green Book `mdcw-n682`, and the City's agency list `t3jq-9nkf`; sources and dates in `data/wordlists/SOURCES.json`). The list, `data/review/ocr-review.csv`, gives each word's pages and a snippet. Words that mix letters with digits or `~` come first.
2. Open the scan page and decide. A real word goes in `data/wordlists/reviewed-keep.txt`. A scan error gets a row in `data/corrections.csv` (`scan_text,fix,pages,reviewer,date,note`).
3. `python3 scripts/normalize_text.py` rebuilds the clean edition with the corrections, then rerun the check.

The word lists only answer "is this a real word?" They never change a 1993 name into a modern one. Every correction is made by a person.

## Agency name registry

`data/agency-name-registry.csv` is an authority file for NYC agency names over time. Each row is one observation of an agency name in a dated source:

| Column | Meaning |
|---|---|
| `agency_slug` | Durable join key for the agency across sources and decades (e.g. `hpd`, `tlc`, `city-planning`) |
| `observed_name` | The name exactly as the source styles it (normalized for OCR, not modernized) |
| `observed_date` | Date or month of the source (`1993-04`) |
| `source` | The document or system the name was observed in |
| `source_detail` | Pointer for verification (PDF page, URL, notice ID) |
| `notes` | Renames, merges, successor relationships, anything a future researcher needs |

It is seeded with the 37 agencies of the 1993 directory. The intent is longitudinal: future sources append rows under the same slug, so the file accumulates each agency's naming history. The next planned source is the City Record (notices back to the early 2000s), which BetaNYC will be processing in a companion repository; its crawler can append one row per distinct agency-name spelling it encounters. When an agency is renamed or absorbed (for example, the 1993 Department of Personnel or Department of General Services, whose functions later moved to DCAS), record the relationship in `notes` on the newer observation rather than rewriting history on the older row.

## The data

Each application record has these fields:

| Field | Description |
|---|---|
| `agency` | Agency name from the profile page |
| `user_bureau` | Bureau or division operating the system (where listed) |
| `application_name` | Name of the database or system |
| `year_activated` | Year the system went live (as reported in 1993) |
| `application_description` | What the system did |
| `database_contents` | What kinds of records it held |
| `status` / `confidentiality` / `method_of_access` | Present on a minority of records |
| `pdf_page` | 1-indexed page of the source PDF, so every value can be checked against the scan |

Three agencies (the Police Department, Housing Preservation and Development, and the Human Resources Administration) filed placeholders promising entries "in future editions" and therefore have zero records. That is the original document, not a parsing gap.

## Caveats

The values were read from a 1993 typescript scan by a vision-language model (see "How the scan was read"). It reads far better than the PDF's old text layer, but it can still misread a word or number, and a misreading that makes a real word cannot be caught by a dictionary. Use `pdf_page` to verify anything you plan to cite.

Corrections are welcome. If you spot an OCR error against the scan, open an issue or a pull request.

## Reproducing the extraction

```bash
python3 scripts/build_ocr_text.py       # source/ocr/ -> source/ocr-text.txt
python3 scripts/parse_directory.py      # page text -> JSON + CSV (as read)
cd scripts && python3 normalize_text.py # + data/corrections.csv -> clean JSON + CSV
python3 scripts/build_agency_tables.py  # -> agency tables
```

These steps need only Python and rewrite everything in `data/`. Reading the scan again (`source/ocr/`) is a separate, slower step; see "How the scan was read".

## How this was built, and our use of AI

BetaNYC used an AI coding assistant (Anthropic's Claude, via Claude Code) to write the extraction and normalization scripts and to structure the data. We disclose this in keeping with [BetaNYC's AI Policy](https://beta.nyc/about/ai-policy) — specifically its transparency principle and its rule that AI-assisted analysis carries **methodology documentation, human verification, and disclosure**.

Two points matter for anyone relying on this data:

- **An AI model read the scan.** The PDF's own text layer was full of misreadings ("aqency", "APPLZCATZON"). In December 2026 we read the scan again with [dots.ocr](https://github.com/rednote-hilab/dots.ocr), a vision-language model that turns page images into text, run entirely on our own computer (see "How the scan was read"). The model only transcribed what is on each page. No model rewrote, summarized or filled in any value. Everything after that step is plain code with fixed rules, and re-running it on `source/ocr/` reproduces the same files.
- **People check it.** A person spot-checked records against the scan. We compared the model's reading with the old text layer and with a second reading by Tesseract (a standard, non-AI OCR program). Where they disagreed on a number, the scan sided with the model. Every record carries a `pdf_page` so values can be checked against the scan, and every correction in the clean edition is made by a person (`data/corrections.csv`).

### Methodology

1. **Read** — dots.ocr reads each page image (`source/ocr/`); `build_ocr_text.py` turns that into page text.
2. **Parse** — segment the typescript into agency profiles and 273 application records, matching field labels (`parse_directory.py`). Record numbers are fixed in `data/record-ids.csv`.
3. **Correct** — produce the clean edition from reviewed corrections only (`normalize_text.py`).
4. **Structure** — emit JSON + CSV and build the agency-name registry with durable `agency_slug` keys (`build_agency_tables.py`).

## How the scan was read

Each page was read by dots.ocr, a vision-language model, with the pipeline from BetaNYC's [nyc-executive-orders](https://github.com/BetaNYC/nyc-executive-orders) (`src/nyc_executive_orders/vlm_ocr.py`, commit `16278867`): model `mlx-community/dots.mocr-8bit` on Apple Silicon, pages rendered at 200 DPI, temperature 0 (no sampling), no network. Command, run from that repository:

```bash
uv run --extra vlm python -m nyc_executive_orders.vlm_ocr \
  <path>/source/1993-NYC-Public-Data-Directory.pdf --output-dir <dir>
```

The page records (`<dir>/json/page_XXXX.json`) are copied to `source/ocr/`. On pages 6 and 13 the model treated the signature blocks as pictures and left out their text, so those two pages use Tesseract's reading (`source/ocr/tesseract/`).

How it compared on all 169 pages, counting words that are not in a dictionary or the civic word lists:

| Reading | Unknown words |
|---|---|
| The PDF's text layer | 1,178 of 20,895 (5.6%) |
| Tesseract | 268 of 20,931 (1.3%) |
| dots.ocr | 235 of 20,393 (1.2%) |

What remains is mostly real system names (CAPIS, CDCSA, FAIRTAX). The new reading also found **four records the old text hid**, because their labels were garbled ("APPL:ICATION NAME", "APPLICATION NAKE"): FBI Index Crimes (City Planning), Patient Information and Billing System/Data Line (Health), Citywide Equal Employment Database System (Personnel) and Car Inventory System (Transportation). They are records 269–272; every earlier record kept its number.

## Why this matters

The 1993 directory is a census of municipal computing at a specific moment: mainframe payroll tapes, COBOL-era claim systems, and the first generation of agency databases, each with a named human being you could call. Comparing it with today's [NYC Open Data catalog](https://opendata.cityofnewyork.us/) shows how far public access has come, and which systems quietly persisted for decades.

## About BetaNYC

BetaNYC is a civic organization dedicated to improving lives in New York through civic design, technology, and data. We organize NYC's civic tech community, teach New Yorkers how to use open data, and advocate for a more open and equitable government.

Get involved:

- 🌐 [beta.nyc](https://beta.nyc)
- 🛠️ [Become a BetaBuilder](https://beta.nyc/donate)
- 📰 [Subscribe to our weekly newsletter](https://beta.nyc)
- 📅 [Come to an event](https://www.beta.nyc/events/)

## Acknowledgments

- **[dots.ocr](https://github.com/rednote-hilab/dots.ocr)** (rednote-hilab), run through [MLX](https://github.com/ml-explore/mlx) with `mlx-community/dots.mocr-8bit` — the model that read the scan.
- **[Tesseract](https://github.com/tesseract-ocr/tesseract)** — the second reading used to check it, and the text of pages 6 and 13.
- **[pypdf](https://pypdf.readthedocs.io/)** — read the PDF's original text layer (`source/extracted-text.txt`).
- The Unix **`words`** dictionary (`/usr/share/dict/words`) — the wordlist the review check uses.
- **Anthropic's Claude** (via Claude Code) — the AI coding assistant used to author the scripts, disclosed above under [How this was built](#how-this-was-built-and-our-use-of-ai).
- The original 1993 directory, per its own acknowledgements: produced by the **New York City Commission on Public Information and Communication (COPIC)**; its design and preparation funded by a grant from the **New York Times Foundation**; with valuable assistance from the **Community Service Society** and the **Fund for the City of New York**.

Consistent with BetaNYC's civic-tech ethos and [AI Policy](https://beta.nyc/about/ai-policy), the tooling is open source and runs locally: the model that read the scan ran on our own computer, and every step after it is plain code.

## License and provenance

This repository has three layers, licensed separately:

- **Code** (`scripts/`) — [MIT License](LICENSE), © BetaNYC.
- **Extracted data** (`data/`) — dedicated to the public domain under [CC0 1.0](DATA-LICENSE.md). Use it freely, no permission needed.
- **Source document** (`source/`) — the 1993 Public Data Directory is a **public record of the City of New York** (COPIC, Office of the Mayor), published expressly for public access under NYC Charter § 1062. The facts within it are not subject to copyright. BetaNYC claims no rights over the City's underlying content; our CC0 dedication covers only our own contribution — the extraction, normalization, and structure. See [DATA-LICENSE.md](DATA-LICENSE.md) for the full provenance note.
