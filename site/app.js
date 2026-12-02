/* Public Data Directory 1993 search.
 * Reads the repository's own files at runtime: the JSON records and the page
 * text. Served from GitHub Pages they load from this site; opened anywhere
 * else they load from the repository on GitHub. Nothing is rewritten. */
(function () {
  "use strict";

  var RAW = "https://raw.githubusercontent.com/BetaNYC/nyc-public-data-directory-1993/main/";
  var FILES = {
    clean: "data/public-data-directory-1993-clean.json",
    verbatim: "data/public-data-directory-1993.json",
    text: "source/ocr-text.txt"
  };
  var PDF_PATH = "source/1993-NYC-Public-Data-Directory.pdf";
  // Page anchors only work when the PDF is served next to this page.
  function pdf(page) {
    return sourceLabel === "this site" ? PDF_PATH + "#page=" + page
      : "https://github.com/BetaNYC/nyc-public-data-directory-1993/blob/main/" + PDF_PATH;
  }
  var FIELDS = [
    ["user_bureau", "User Bureau"],
    ["application_name", "Application Name"],
    ["year_activated", "Year Activated"],
    ["application_description", "Application Description"],
    ["database_contents", "Database Contents"],
    ["status", "Status"],
    ["confidentiality", "Confidentiality"],
    ["method_of_access", "Method of Access"]
  ];
  var SEARCHABLE = FIELDS.map(function (f) { return f[0]; });

  var editions = {};      // clean / verbatim -> { doc, records }
  var edition = "clean";
  var results = [];
  var selected = -1;
  var current = null;     // record shown in the viewer
  var sourceLabel = "";
  var fullText = null;

  var $ = function (id) { return document.getElementById(id); };

  /* ---------- loading ---------- */
  function fetchFile(path, asText) {
    var local = location.protocol === "file:" ? Promise.reject() : fetch(path).then(ok);
    return local.then(function (r) { sourceLabel = "this site"; return r; }, function () {
      return fetch(RAW + path).then(ok).then(function (r) { sourceLabel = "github.com/BetaNYC"; return r; });
    }).then(function (r) { return asText ? r.text() : r.json(); });
    function ok(r) { if (!r.ok) throw new Error(r.status); return r; }
  }

  function yearNumber(v) {
    if (!v) return null;
    var m = /\b(19[0-9]{2})\b/.exec(v);
    if (m) return +m[1];
    m = /\b[0-9]{1,2}\/([0-9]{2})\b/.exec(v);
    return m ? 1900 + +m[1] : null;
  }

  function flatten(doc) {
    var out = [];
    doc.agencies.forEach(function (a, ai) {
      a.applications.forEach(function (ap) {
        var r = { id: ap.record_id != null ? ap.record_id : out.length, pos: out.length, ai: ai, agency: a.agency_name, pdf_page: ap.pdf_page, year: yearNumber(ap.year_activated) };
        SEARCHABLE.forEach(function (k) { r[k] = ap[k] || ""; });
        out.push(r);
      });
    });
    // #rec=N is the pinned record_id, not the position (data/record-ids.csv)
    out.byId = {};
    out.forEach(function (r) { out.byId[r.id] = r; });
    return out;
  }

  function load(ed) {
    if (editions[ed]) return Promise.resolve(editions[ed]);
    return fetchFile(FILES[ed]).then(function (doc) {
      editions[ed] = { doc: doc, records: flatten(doc) };
      return editions[ed];
    });
  }

  /* ---------- search ---------- */
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function escapeRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

  // Words and "quoted phrases"; every term must match.
  function terms(q) {
    var out = [], re = /"([^"]+)"|(\S+)/g, m;
    while ((m = re.exec(q))) out.push((m[1] || m[2]).toLowerCase());
    return out;
  }
  function termRe(t, whole, flags) {
    var body = escapeRe(t);
    return new RegExp(whole ? "(^|[^a-z0-9])(" + body + ")(?![a-z0-9])" : "()(" + body + ")", flags || "i");
  }

  function criteria() {
    return {
      q: $("q").value.trim(),
      field: $("field").value,
      agency: $("agency").value,
      y1: parseInt($("y1").value, 10) || null,
      y2: parseInt($("y2").value, 10) || null,
      whole: $("whole").checked,
      access: $("has-access").checked,
      conf: $("has-conf").checked
    };
  }

  function search() {
    var c = criteria();
    var ts = terms(c.q);
    var res = ts.map(function (t) { return termRe(t, c.whole); });
    var keys = c.field === "all" ? SEARCHABLE.concat(["agency"]) : [c.field];
    var recs = editions[edition].records;
    results = [];
    recs.forEach(function (r) {
      if (c.agency !== "" && String(r.ai) !== c.agency) return;
      if (c.access && !r.method_of_access) return;
      if (c.conf && !r.confidentiality) return;
      if ((c.y1 || c.y2) && (r.year === null || (c.y1 && r.year < c.y1) || (c.y2 && r.year > c.y2))) return;
      var score = 0;
      for (var i = 0; i < res.length; i++) {
        var hit = false;
        for (var k = 0; k < keys.length; k++) {
          if (res[i].test(r[keys[k]])) { hit = true; score += keys[k] === "application_name" ? 5 : 1; }
        }
        if (!hit) return;
      }
      results.push({ r: r, score: score });
    });
    if (ts.length) results.sort(function (a, b) { return b.score - a.score || a.r.pos - b.r.pos; });
    results = results.map(function (x) { return x.r; });
    renderResults(ts, c.whole);
    writeHash();
  }

  function highlight(text, ts, whole) {
    var h = escapeHtml(text);
    ts.forEach(function (t) {
      h = h.replace(termRe(escapeHtml(t), whole, "gi"), "$1<mark>$2</mark>");
    });
    return h;
  }

  function renderResults(ts, whole) {
    var ul = $("results");
    ul.innerHTML = "";
    selected = -1;
    if (!results.length) {
      ul.innerHTML = '<li class="empty" role="option" aria-disabled="true">No databases match. Try fewer words, or "All fields".</li>';
    }
    var frag = document.createDocumentFragment();
    results.forEach(function (r, i) {
      var li = document.createElement("li");
      li.setAttribute("role", "option");
      li.setAttribute("aria-selected", "false");
      li.id = "res-" + i;
      li.setAttribute("aria-label", (r.application_name || "No name") + ", " + r.agency + (r.year ? ", activated " + r.year : "") + ", scan page " + r.pdf_page);
      li.innerHTML =
        "<span>" + highlight(r.application_name || "(no name)", ts, whole) + "</span>" +
        "<span>" + highlight(r.agency, ts, whole) + "</span>" +
        "<span>" + escapeHtml(r.year || "") + "</span>" +
        "<span>" + escapeHtml(r.pdf_page) + "</span>";
      li.addEventListener("click", function () { select(i); });
      li.addEventListener("dblclick", function () { openRecord(results[i]); });
      frag.appendChild(li);
    });
    ul.appendChild(frag);
    var total = editions[edition].records.length;
    $("status").textContent = results.length + " of " + total + " database(s) found";
    $("src").textContent = (edition === "clean" ? "Clean edition" : "As read") + " · from " + sourceLabel;
  }

  function select(i, scroll) {
    var ul = $("results");
    if (selected >= 0 && ul.children[selected]) ul.children[selected].setAttribute("aria-selected", "false");
    selected = i;
    var li = ul.children[i];
    if (!li || li.classList.contains("empty")) return;
    li.setAttribute("aria-selected", "true");
    ul.setAttribute("aria-activedescendant", li.id);
    if (scroll) li.scrollIntoView({ block: "nearest" });
    openRecord(results[i], true);
  }

  /* ---------- record viewer ---------- */
  function openRecord(r, keepFocus) {
    current = r;
    var c = criteria(), ts = terms(c.q);
    var a = editions[edition].doc.agencies[r.ai];
    var rows = FIELDS.filter(function (f) { return r[f[0]]; }).map(function (f) {
      return "<dt>" + f[1] + ":</dt><dd>" + highlight(r[f[0]], ts, c.whole) + "</dd>";
    }).join("");
    $("record-title").textContent = "Record - " + (r.application_name || "(no name)");
    $("record").innerHTML =
      "<h3>" + escapeHtml(r.application_name || "(no name)") + "</h3>" +
      "<dl>" +
      "<dt>Agency:</dt><dd><a data-agency=\"" + r.ai + "\" href=\"#agency=" + r.ai + "\">" + escapeHtml(a.agency_name) + "</a></dd>" +
      rows +
      "<dt>Public Liaison:</dt><dd>" + escapeHtml([a.public_liaison, a.liaison_title].filter(Boolean).join(", ") || "(none listed)") +
        (a.phone_numbers && a.phone_numbers.length ? "\n" + escapeHtml(a.phone_numbers.join(" · ")) : "") + "</dd>" +
      "<dt>Scan Page:</dt><dd><a href=\"" + pdf(r.pdf_page) + "\" target=\"_blank\" rel=\"noopener\">Open page " + r.pdf_page + " of the 1993 scan</a></dd>" +
      "</dl>" +
      "<div class=\"btns\">" +
        "<button class=\"btn\" data-step=\"-1\">&lt; Previous</button>" +
        "<button class=\"btn\" data-step=\"1\">Next &gt;</button>" +
        "<button class=\"btn\" data-copy=\"rec=" + r.id + "\">Copy URL</button>" +
      "</div>";
    showWin("w-record", !keepFocus);
    writeHash();
  }

  function copyUrl(btn) {
    // rec=256 -> rec/256/: a share page with its own social preview (scripts/build_share_pages.py)
    var url = new URL(btn.dataset.copy.replace("=", "/") + "/", location.href.split("#")[0]).href;
    (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () {
      btn.textContent = "Copied";
    }, function () { window.prompt("Copy this URL:", url); });
  }

  $("record").addEventListener("click", function (e) {
    var t = e.target;
    if (t.dataset.step) {
      var i = results.indexOf(current) + +t.dataset.step;
      if (i >= 0 && i < results.length) select(i, true);
    } else if (t.dataset.copy) {
      copyUrl(t);
    } else if (t.dataset.agency) {
      e.preventDefault();
      showAgency(+t.dataset.agency);
    }
  });

  /* ---------- agency cardfile ---------- */
  function renderAgencies() {
    var doc = editions[edition].doc;
    var ul = $("agency-list"), sel = $("agency");
    var keep = sel.value;
    ul.innerHTML = "";
    sel.length = 1;
    doc.agencies.forEach(function (a, i) {
      var li = document.createElement("li");
      li.setAttribute("role", "option");
      li.setAttribute("aria-selected", "false");
      li.id = "ag-" + i;
      li.textContent = a.agency_name + " (" + a.applications.length + ")";
      li.addEventListener("click", function () { showAgency(i); });
      ul.appendChild(li);
      sel.add(new Option(a.agency_name + " (" + a.applications.length + ")", String(i)));
    });
    sel.value = keep;
  }

  var agencySel = 0;
  $("agency-list").addEventListener("keydown", function (e) {
    var n = editions[edition].doc.agencies.length, i = agencySel;
    if (e.key === "ArrowDown") i = Math.min(n - 1, i + 1);
    else if (e.key === "ArrowUp") i = Math.max(0, i - 1);
    else if (e.key === "Home") i = 0;
    else if (e.key === "End") i = n - 1;
    else return;
    e.preventDefault();
    showAgency(i, true);
  });
  function showAgency(i, quiet) {
    var a = editions[edition].doc.agencies[i];
    var ul = $("agency-list");
    Array.prototype.forEach.call(ul.children, function (li, j) { li.setAttribute("aria-selected", String(j === i)); });
    agencySel = i;
    ul.setAttribute("aria-activedescendant", "ag-" + i);
    if (ul.children[i]) ul.children[i].scrollIntoView({ block: "nearest" });
    var recs = editions[edition].records.filter(function (r) { return r.ai === i; });
    $("agency-card").innerHTML =
      "<h3>" + escapeHtml(a.agency_name) + "</h3><dl>" +
      (a.address ? "<dt>Address:</dt><dd>" + escapeHtml(a.address) + "</dd>" : "") +
      "<dt>Public Liaison:</dt><dd>" + escapeHtml([a.public_liaison, a.liaison_title].filter(Boolean).join(", ") || "(none listed)") + "</dd>" +
      (a.phone_numbers && a.phone_numbers.length ? "<dt>Phone:</dt><dd>" + escapeHtml(a.phone_numbers.join("\n")) + "</dd>" : "") +
      (a.mission_statement ? "<dt>Mission:</dt><dd>" + escapeHtml(a.mission_statement) + "</dd>" : "") +
      "<dt>Scan Page:</dt><dd><a href=\"" + pdf(a.pdf_page) + "\" target=\"_blank\" rel=\"noopener\">Open page " + a.pdf_page + "</a></dd>" +
      "</dl>" +
      "<p><b>Databases (" + recs.length + "):</b></p>" +
      (recs.length
        ? "<ol class=\"apps\">" + recs.map(function (r) {
            return "<li><a href=\"#rec=" + r.id + "\" data-rec=\"" + r.id + "\">" + escapeHtml(r.application_name || "(no name)") + "</a></li>";
          }).join("") + "</ol>"
        : "<p>No databases listed. The agency promised entries \"in future editions.\"</p>") +
      "<div class=\"btns\"><button class=\"btn\" data-find-agency=\"" + i + "\">Find in this agency…</button>" +
      "<button class=\"btn\" data-copy=\"agency=" + i + "\">Copy URL</button></div>";
    if (!quiet) { showWin("w-agencies", true); if (!booting) setUrl("agency=" + i); }
  }

  $("agency-card").addEventListener("click", function (e) {
    var t = e.target;
    if (t.dataset.copy) {
      copyUrl(t);
    } else if (t.dataset.rec) {
      e.preventDefault();
      openRecordById(+t.dataset.rec);
    } else if (t.dataset.findAgency) {
      $("agency").value = t.dataset.findAgency;
      search();
      showWin("w-find", true);
      $("q").focus();
    }
  });

  function openRecordById(id) {
    var r = editions[edition].records.byId[id];
    if (!r) return;
    if (results.indexOf(r) < 0) { $("q").value = ""; $("agency").value = String(r.ai); search(); }
    var i = results.indexOf(r);
    if (i >= 0) select(i, true); else openRecord(r);
    showWin("w-record", true);
  }

  /* ---------- full text ---------- */
  function textSearch(q) {
    var out = $("text-results");
    if (!q) { out.innerHTML = ""; $("text-status").textContent = "Ready"; return; }
    $("text-status").textContent = "Searching…";
    (fullText ? Promise.resolve(fullText) : fetchFile(FILES.text, true).then(function (t) { return (fullText = t.split(/\r?\n/)); }))
      .then(function (lines) {
        var re = new RegExp(escapeRe(q), "i"), hits = [], LIMIT = 200;
        for (var i = 0; i < lines.length && hits.length < LIMIT; i++) if (re.test(lines[i])) hits.push(i);
        var total = hits.length;
        if (total === LIMIT) for (var j = hits[LIMIT - 1] + 1; j < lines.length; j++) if (re.test(lines[j])) total++;
        out.innerHTML = hits.map(function (n) {
          var from = Math.max(0, n - 2), to = Math.min(lines.length - 1, n + 2), body = "";
          for (var k = from; k <= to; k++) {
            var line = escapeHtml(lines[k]);
            if (k === n) line = line.replace(new RegExp(escapeRe(escapeHtml(q)), "gi"), "<mark>$&</mark>");
            body += "<span class=\"ln\">" + String(k + 1).padStart(5, " ") + " </span>" + line + "\n";
          }
          return "<div class=\"hit\">" + body + "</div>";
        }).join("") || "<p>Cannot find \"" + escapeHtml(q) + "\".</p>";
        $("text-status").textContent = total + " line(s) match" + (total > LIMIT ? ", showing the first " + LIMIT : "") + " · " + lines.length + " lines from " + sourceLabel;
        out.scrollTop = 0;
      }, function () { $("text-status").textContent = "Could not load the text file."; });
  }
  $("text-form").addEventListener("submit", function (e) { e.preventDefault(); textSearch($("tq").value.trim()); });

  /* ---------- CSV export of current results ---------- */
  $("export").addEventListener("click", function () {
    var cols = ["agency"].concat(SEARCHABLE).concat(["pdf_page"]);
    var q = function (v) { v = v == null ? "" : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var csv = cols.join(",") + "\n" + results.map(function (r) { return cols.map(function (c) { return q(r[c]); }).join(","); }).join("\n");
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "pdd-1993-search-" + edition + ".csv";
    document.body.appendChild(a); a.click(); a.remove();
  });

  /* ---------- form wiring ---------- */
  $("find-form").addEventListener("submit", function (e) { e.preventDefault(); search(); });
  ["field", "agency", "whole", "has-access", "has-conf"].forEach(function (id) { $(id).addEventListener("change", search); });
  $("clear").addEventListener("click", function () { $("find-form").reset(); edition = "clean"; search(); $("q").focus(); });
  Array.prototype.forEach.call(document.querySelectorAll("input[name=ed]"), function (el) {
    el.addEventListener("change", function () {
      var want = el.value, keepId = current ? current.id : null;
      $("status").textContent = "Loading the " + want + " edition…";
      load(want).then(function () {
        edition = want; renderAgencies(); search();
        if (keepId !== null && !$("w-record").classList.contains("hidden")) openRecord(editions[edition].records.byId[keepId], true);
      });
    });
  });
  $("results").addEventListener("keydown", function (e) {
    if (!results.length) return;
    if (e.key === "ArrowDown") { e.preventDefault(); select(Math.min(results.length - 1, selected + 1), true); }
    else if (e.key === "ArrowUp") { e.preventDefault(); select(Math.max(0, selected - 1), true); }
    else if (e.key === "Home") { e.preventDefault(); select(0, true); }
    else if (e.key === "End") { e.preventDefault(); select(results.length - 1, true); }
    else if (e.key === "Enter" && selected >= 0) { openRecord(results[selected]); }
  });

  /* ---------- URL hash: shareable searches and records ---------- */
  var writing = false;
  var booting = false;
  function writeHash() {
    if (booting) return;
    var c = criteria(), p = new URLSearchParams();
    if (c.q) p.set("q", c.q);
    if (c.field !== "all") p.set("in", c.field);
    if (c.agency) p.set("agency", c.agency);
    if (c.y1) p.set("from", c.y1);
    if (c.y2) p.set("to", c.y2);
    if (c.whole) p.set("whole", "1");
    if (c.access) p.set("access", "1");
    if (c.conf) p.set("conf", "1");
    if (edition !== "clean") p.set("ed", edition);
    // ponytail: ids are positions in the frozen 1993 JSON; reordering the data would move them.
    if (current && !$("w-record").classList.contains("hidden")) {
      p = new URLSearchParams({ rec: current.id });  // one record, one URL: no search state
      if (edition !== "clean") p.set("ed", edition);
    }
    setUrl(p.toString());
  }
  function setUrl(h) {
    writing = true;
    history.replaceState(null, "", h ? "#" + h : location.pathname + location.search);
    writing = false;
  }
  function readHash() {
    var p = new URLSearchParams(location.hash.slice(1));
    $("q").value = p.get("q") || "";
    $("field").value = p.get("in") || "all";
    $("agency").value = p.get("agency") || "";
    $("y1").value = p.get("from") || "";
    $("y2").value = p.get("to") || "";
    $("whole").checked = p.get("whole") === "1";
    $("has-access").checked = p.get("access") === "1";
    $("has-conf").checked = p.get("conf") === "1";
    return p;
  }
  window.addEventListener("hashchange", function () {
    if (writing) return;
    var app = linkedApp();
    if (new URLSearchParams(location.hash.slice(1)).has("accessible")) setPlain(true);
    booting = true;
    boot().then(function () {
      booting = false;
      if (app) showWin(app, true);
    });
  });

  /* ---------- layout modes ---------- */
  // Direct links: #find, #agencies, #text, #about, #scan, #files, #betanyc
  // (or #app=find alongside search terms). #accessible turns on the accessible view.
  var APPS = { find: "w-find", agencies: "w-agencies", text: "w-text", about: "w-about",
    scan: "w-scan", files: "w-files", betanyc: "w-betanyc", manager: "w-manager" };
  var phoneQuery = window.matchMedia("(max-width: 760px)");
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function plain() { return document.body.classList.contains("plain"); }
  function stacked() { return plain() || phoneQuery.matches; }
  function applyLayout() { document.body.classList.toggle("stack", stacked()); }
  function setPlain(on) {
    document.body.classList.toggle("plain", on);
    store("pdd-view", on ? "accessible" : "classic");
    document.querySelectorAll(".view-switch").forEach(function (b) {
      b.textContent = on ? (b.classList.contains("view-toggle") ? "Classic view" : "Switch to classic view")
                         : (b.classList.contains("view-toggle") ? "Accessible view" : "Switch to accessible view");
      b.setAttribute("aria-pressed", String(on));
    });
    applyLayout();
  }
  phoneQuery.addEventListener ? phoneQuery.addEventListener("change", applyLayout) : phoneQuery.addListener(applyLayout);
  document.querySelectorAll(".view-switch").forEach(function (b) {
    b.addEventListener("click", function () {
      setPlain(!plain());
      startLayout(null);
      $("w-manager").querySelector(".title").focus();
    });
  });
  $("skip-search").addEventListener("click", function () { showWin("w-find"); $("q").focus(); });

  // In the stacked layout a newly opened window goes right under the
  // Directory Manager; a record goes right under Find a Database.
  var stackTop = 0;
  function placeInStack(w) {
    if (w.id === "w-manager") { w.style.order = -100000; return; }
    if (w.id === "w-record") { w.style.order = (+$("w-find").style.order || 0) + 1; return; }
    stackTop -= 10;
    w.style.order = -1000 + stackTop;
  }
  var scanLoaded = false;
  function loadScan() {
    if (scanLoaded || !sourceLabel) return;
    scanLoaded = true;
    $("scan-frame").src = pdf(1);
    $("scan-open").href = pdf(1);
  }

  /* ---------- window manager ---------- */
  var z = 10;
  document.querySelectorAll(".win .title").forEach(function (t) { t.setAttribute("tabindex", "-1"); });
  function activate(win) {
    document.querySelectorAll(".win.active").forEach(function (w) { w.classList.remove("active"); });
    win.classList.add("active");
    win.style.zIndex = ++z;
  }
  function showWin(id, focus) {
    var w = $(id);
    w.classList.remove("hidden", "minimized");
    var t = $("tray-" + id); if (t) t.remove();
    activate(w);
    if (id === "w-scan") loadScan();
    if (stacked()) {
      if (w.style.order === "" || focus) placeInStack(w);
      if (focus) {
        // announce the window by its title; does not pop up a phone keyboard
        w.querySelector(".title").focus({ preventScroll: true });
        w.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    } else if (focus) {
      var f = w.querySelector("input, select, .listbox, button.btn");
      if (f) f.focus({ preventScroll: true });
    }
  }
  function hideWin(w) {
    w.classList.add("hidden");
    if (w.id === "w-record") writeHash();
  }
  function minimize(w) {
    w.classList.add("minimized");
    var b = document.createElement("button");
    b.id = "tray-" + w.id;
    b.innerHTML = '<span class="glyph" aria-hidden="true"></span><span class="cap">' + escapeHtml(w.dataset.title) + "</span>";
    b.addEventListener("click", function () { showWin(w.id, true); });
    $("tray").appendChild(b);
  }

  document.querySelectorAll(".win").forEach(function (w) {
    w.addEventListener("pointerdown", function () { activate(w); });
    var bar = w.querySelector(".titlebar");
    bar.addEventListener("dblclick", function (e) { if (!e.target.closest("button") && w.querySelector(".max")) w.classList.toggle("maxed"); });
    bar.addEventListener("pointerdown", function (e) {
      if (e.target.closest("button") || w.classList.contains("maxed") || stacked()) return;
      var sx = e.clientX - w.offsetLeft, sy = e.clientY - w.offsetTop;
      bar.setPointerCapture(e.pointerId);
      function move(ev) {
        w.style.left = Math.max(-w.offsetWidth + 60, Math.min(window.innerWidth - 60, ev.clientX - sx)) + "px";
        w.style.top = Math.max(0, Math.min(window.innerHeight - 24, ev.clientY - sy)) + "px";
      }
      function up() { bar.removeEventListener("pointermove", move); bar.removeEventListener("pointerup", up); }
      bar.addEventListener("pointermove", move);
      bar.addEventListener("pointerup", up);
    });
    w.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (!b) return;
      if (b.classList.contains("close") || b.hasAttribute("data-close")) hideWin(w);
      else if (b.classList.contains("min")) minimize(w);
      else if (b.classList.contains("max")) w.classList.toggle("maxed");
    });
  });
  document.querySelectorAll("[data-open]").forEach(function (b) {
    b.addEventListener("click", function (e) {
      e.preventDefault();  // icons are links (#scan etc.) so they can be copied and shared
      var id = b.dataset.open;
      showWin(id, true);
      if (id === "w-agencies" && editions[edition] && !$("agency-card").innerHTML) showAgency(0, true);
      if (id === "w-text" && !stacked()) $("tq").focus();
    });
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape" || nag.open) return;
    var top = null;
    document.querySelectorAll(".win:not(.hidden):not(.minimized)").forEach(function (w) {
      if (w.querySelector(".close") && (!top || +w.style.zIndex > +top.style.zIndex)) top = w;
    });
    if (top) hideWin(top);
  });

  /* ---------- start ---------- */
  function boot() {
    var p = readHash();
    var want = p.get("ed") === "verbatim" ? "verbatim" : "clean";
    document.querySelector("input[name=ed][value=" + want + "]").checked = true;
    return load(want).then(function () {
      edition = want;
      renderAgencies();
      $("agency").value = p.get("agency") || "";
      search();
      var rec = p.get("rec");
      var r0 = rec !== null && editions[edition].records.byId[+rec];
      if (r0) { var i0 = results.indexOf(r0); if (i0 >= 0) select(i0, true); else openRecord(r0, true); }
      var ag = /(?:^|&)agency=(\d+)/.exec(location.hash.slice(1));
      if (!p.get("q") && ag && p.toString() === "agency=" + ag[1]) showAgency(+ag[1]);
    }, function () {
      $("status").textContent = "Could not load the directory data. Check your connection and reload.";
    });
  }
  /* ---------- donation reminder: every 5 minutes, never stacked ---------- */
  var NAG_MS = 5 * 60 * 1000, nag = $("nag"), nagDue = false;
  function showNag() {
    if (nag.open || plain()) return;
    if (document.hidden) { nagDue = true; return; }  // wait until the tab is back
    nagDue = false;
    if (nag.showModal) nag.showModal(); else nag.setAttribute("open", "");
  }
  setInterval(showNag, NAG_MS);
  document.addEventListener("visibilitychange", function () { if (!document.hidden && nagDue) showNag(); });
  $("nag-donate").addEventListener("click", function () { if (nag.close) nag.close(); else nag.removeAttribute("open"); });

  /* ---------- data files window ---------- */
  var DATA_FILES = [
    ["data/public-data-directory-1993-clean.json", 233191, "All records, clean edition (JSON)"],
    ["data/public-data-directory-1993.json", 233208, "All records, as read from the scan (JSON)"],
    ["data/public-data-directory-1993-applications-clean.csv", 111256, "273 databases, one per row, clean (CSV)"],
    ["data/public-data-directory-1993-applications.csv", 111256, "273 databases, one per row, as read (CSV)"],
    ["data/agencies-1993.csv", 8215, "37 agencies, one per row (CSV)"],
    ["data/agency-name-registry.csv", 4257, "Agency names over time (CSV)"],
    ["source/ocr-text.txt", 181254, "Text of all 169 pages"],
    ["source/extracted-text.txt", 194323, "The PDF's original text layer (many misreadings)"],
    ["source/1993-NYC-Public-Data-Directory.pdf", 9026315, "The original scan (PDF)"],
    ["scripts/parse_directory.py", 10813, "Page text to JSON and CSV"],
    ["scripts/normalize_text.py", 5033, "Builds the clean edition"],
    ["scripts/build_agency_tables.py", 5727, "Builds the agency tables"],
    ["DATA-LICENSE.md", 1766, "Data license (CC0)"],
    ["LICENSE", 1064, "Code license"]
  ];
  function fileUrl(path) {
    if (sourceLabel === "this site") return path;
    return /\.(pdf|py|md)$|LICENSE$/.test(path) ? "https://github.com/BetaNYC/nyc-public-data-directory-1993/blob/main/" + path : RAW + path;
  }
  function size(n) { return n >= 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB"; }
  function renderFiles() {
    var total = 0;
    $("file-list").innerHTML = DATA_FILES.map(function (f) {
      total += f[1];
      var name = f[0].split("/").pop();
      return "<li><span class=\"fi\" aria-hidden=\"true\"></span><a href=\"" + fileUrl(f[0]) + "\" target=\"_blank\" rel=\"noopener\" title=\"" + escapeHtml(f[0]) + "\">" + escapeHtml(name) +
        "</a><span class=\"sz\">" + size(f[1]) + "</span><span class=\"desc\">" + escapeHtml(f[2]) + "</span></li>";
    }).join("");
    $("files-status").textContent = DATA_FILES.length + " file(s) · " + size(total);
    if (!$("w-scan").classList.contains("hidden")) loadScan();
  }

  /* ---------- start ----------
   * Desktop: every window open, About 1993 on top (or the linked window).
   * Phone or accessible view: Directory Manager, then the linked window if
   * any, then Find a Database; the rest open from the icons. */
  function fitOnScreen(w) {
    if (window.innerWidth <= 760) return;
    var maxL = window.innerWidth - w.offsetWidth - 8, maxT = window.innerHeight - w.offsetHeight - 8;
    if (w.offsetLeft > maxL) w.style.left = Math.max(0, maxL) + "px";
    if (w.offsetTop > maxT) w.style.top = Math.max(0, maxT) + "px";
  }
  var DESKTOP_START = ["w-files", "w-text", "w-agencies", "w-scan", "w-find", "w-manager", "w-about"];
  function linkedApp() {
    var p = new URLSearchParams(location.hash.slice(1)), a = p.get("app");
    if (a && APPS[a]) return APPS[a];
    for (var k in APPS) if (p.has(k) && !p.get(k)) return APPS[k];
    return null;
  }
  function startLayout(app) {
    var recOpen = !$("w-record").classList.contains("hidden");
    document.querySelectorAll("section.win").forEach(function (w) {
      if (w.id !== "w-record") w.classList.add("hidden");
      w.style.order = "";
    });
    stackTop = 0;
    if (stacked()) {
      ["w-find", app, "w-manager"].forEach(function (id) {
        if (!id) return;
        $(id).classList.remove("hidden");
        placeInStack($(id));
        activate($(id));
      });
      if (recOpen) placeInStack($("w-record"));
    } else {
      DESKTOP_START.forEach(function (id) {
        $(id).classList.remove("hidden");
        fitOnScreen($(id));
        activate($(id));
      });
      if (app) { $(app).classList.remove("hidden"); fitOnScreen($(app)); activate($(app)); }
      if (recOpen) activate($("w-record"));
    }
    if (!$("w-scan").classList.contains("hidden")) loadScan();
    if (app === "w-agencies" && editions[edition] && !$("agency-card").innerHTML) showAgency(0, true);
  }

  var hashView = new URLSearchParams(location.hash.slice(1));
  setPlain(hashView.has("accessible") || store("pdd-view") === "accessible");
  var firstApp = linkedApp();
  startLayout(firstApp);
  booting = true;
  boot().then(function () {
    booting = false;
    renderFiles();
    if (!$("agency-card").innerHTML) showAgency(0, true);
    var rec = !$("w-record").classList.contains("hidden");
    if (firstApp && !rec) {
      if (stacked()) { $(firstApp).scrollIntoView({ block: "start" }); $(firstApp).querySelector(".title").focus({ preventScroll: true }); }
      else { var f = $(firstApp).querySelector("input, select, .listbox, button.btn"); if (f) f.focus({ preventScroll: true }); }
    } else if (!stacked() && !rec) {
      $("w-about").querySelector("[data-close]").focus();
    }
  }, function () { booting = false; });
})();
