(function () {
  "use strict";

  var form = document.querySelector("[data-calc4]");
  var dataEl = document.getElementById("tuition-data");
  if (!form || !dataEl || !window.TuitionEngine) return;
  var box = form.querySelector("[data-calc4-questions]");
  var card = form.querySelector("[data-calc4-card]");
  var bar = form.querySelector("[data-calc4-bar]");
  var statusEl = document.querySelector("[data-calc4-status]");
  if (!box || !card || !bar || !statusEl) return;

  var DATA = JSON.parse(dataEl.textContent);
  if (!DATA.view) return;
  var E = window.TuitionEngine(DATA);
  var esc = E.esc, CHOICES = E.CHOICES, LEVELS = E.LEVELS;
  var PATHS = {}, PATH_OF = {};   // the study paths by id, and the path of each choice
  DATA.view.paths.forEach(function (p) {
    PATHS[p.id] = p;
    p.categories.forEach(function (c) { PATH_OF[c.choice] = p.id; });
  });
  var pathBlock = box.querySelector('[data-key="path"]');
  pathBlock.setAttribute("data-sig", "path");
  var PATH_HTML = pathBlock.outerHTML;   // 1. Study Path, as the builder wrote it
  var ICONS = {};                        // the brand's icons, from the builder's template
  var iconsEl = document.querySelector("[data-calc4-icons]");
  if (iconsEl) Array.prototype.forEach.call(iconsEl.content.querySelectorAll("[data-icon]"), function (el) { ICONS[el.getAttribute("data-icon")] = el.innerHTML; });
  function icon(name, cls) { return ICONS[name] ? '<span class="' + cls + '" aria-hidden="true">' + ICONS[name] + "</span>" : ""; }


  var TITLES = { nationality: "Nationality", kfupm: "Student Type", funding: "Sponsorship / Funding", distance: "Distance From Campus" };
  var SHORT = {   // the vendor's short answers (KFUPM's own words show under them once one is chosen)
    "nationality.saudi": "Saudi", "nationality.saudi-mother": "Child of a Saudi Mother", "nationality.resident": "Resident",
    "nationality.international": "International", "nationality.non-saudi": "Non-Saudi",
    "kfupm.continuing": "Continuing", "kfupm.returning": "Returning", "kfupm.none": "Non-KFUPM",
    "funding.self": "No, I Pay Myself", "funding.employer": "Yes, Company-Sponsored",
    "track.1": "One Year", "track.2": "Two Years",
    "distance.far": "More Than 75 km", "distance.near": "75 km or Less"
  };
  var HELP = {   // under a question until its answer has words of its own (the vendor's captions, in KFUPM's terms)
    "ms-project.nationality": "Saudi includes the children of Saudi mothers. Resident = non-Saudi living in the Kingdom.",
    "bs.nationality": "Resident = non-Saudi living in the Kingdom. International = non-Saudi living outside it.",
    "ms-project.kfupm": "Continuing and Returning are for KFUPM bachelor’s graduates.",
    track: "This program runs in one year or two. The track sets when you pay, not the fee."
  };
  var THESIS_FUNDING = [   // the vendor's three answers; the engine knows two (with a KFUPM scholarship, or without one)
    { id: "self", engine: "none", short: "Self-Sponsored", caption: "Without a KFUPM scholarship, you pay the fees each semester." },
    { id: "scholarship", engine: "scholarship", short: "KFUPM Scholarship", caption: "With a KFUPM scholarship you pay no tuition." },
    { id: "sponsor", engine: "none", short: "Employer / Sponsor", caption: "The same fees apply when your employer or a sponsor pays them." }
  ];


  function blank() {
    return { path: "", choice: "", program: "", track: "", nationality: "", kfupm: "", funding: "", cycle: "", cycleSet: false,
      distance: "", years: "", stage: "", credits: "" };
  }
  var ui = blank();
  var currency = "SAR";

  function level() { return ui.choice ? LEVELS[CHOICES[ui.choice].level] : null; }
  function kind(pathId) {   // bs, project or thesis: how the path's levels work out a fee
    var p = PATHS[pathId];
    if (!p) return "";
    var calc = LEVELS[CHOICES[p.categories[0].choice].level].calc;
    return calc === "by-case" ? "bs" : calc === "program-fee" ? "project" : "thesis";
  }
  function category() {
    var p = PATHS[ui.path];
    return p ? p.categories.filter(function (c) { return c.choice === ui.choice; })[0] || null : null;
  }
  function programList() {   // the category's programs: the level's own, or the program pages' (the thesis path)
    var c = category();
    if (!c) return [];
    if (c.catalog) return DATA.view.catalog[c.catalog] || [];
    if (!LEVELS[CHOICES[c.choice].level].programs) return [];
    return E.programs(CHOICES[c.choice]).slice().sort(function (a, b) { return E.shortName(a).localeCompare(E.shortName(b)); });
  }
  function q(id) { return ui.choice ? E.question(id) : null; }
  function trackNeeded() { var t = q("track"); return Boolean(t && t.only_for_programs_with_two_tracks && E.shown(t)); }

  var CYCLE_LEVEL = DATA.levels.filter(function (l) { return l.questions.some(function (x) { return x.id === "cycle"; }); })[0] || null;
  var CYCLE_Q = CYCLE_LEVEL ? CYCLE_LEVEL.questions.filter(function (x) { return x.id === "cycle"; })[0] : null;
  var EARLY = CYCLE_LEVEL ? (CYCLE_LEVEL.discounts || []).filter(function (d) { return d.when && d.when.cycle; })[0] : null;
  function today() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function stateOf(a) { var t = today(); return !a || !a.opens ? "" : t < a.opens ? "upcoming" : t > a.closes ? "closed" : "open"; }
  function datedCycle() {   // the cycle the data's dates are for (its label begins with theirs)
    var a = CYCLE_LEVEL && CYCLE_LEVEL.applications;
    return a ? CYCLE_Q.options.filter(function (o) { return o.label.indexOf(a.label) === 0; })[0] || null : null;
  }
  function autoCycle() {   // the cycle open now, or the next: the dated cycle until it closes, then the one after it
    if (!CYCLE_Q) return "";
    var first = datedCycle(), opts = CYCLE_Q.options;
    if (first && stateOf(CYCLE_LEVEL.applications) === "closed") {
      var i = opts.indexOf(first);
      return (opts[i + 1] || first).id;
    }
    return (first || opts[0]).id;
  }
  function early(cycleId) { return Boolean(EARLY && [].concat(EARLY.when.cycle).indexOf(cycleId) !== -1); }


  function engineValue(id) {
    var lv = level();
    if (id === "track" && lv.calc === "per-semester") return "thesis";   // the vendor's Stage covers the thesis track's coursework and thesis
    if (id === "funding" && lv.calc === "per-semester") return ui.funding ? (ui.funding === "scholarship" ? "scholarship" : "none") : "";
    if (id === "years") return lv.length && lv.length.years ? String(lv.length.years) : "";
    return ui[id] || "";
  }
  function syncEngine() {
    E.reset();
    if (!ui.choice) return;
    E.setChoice(ui.choice);
    var start = E.START.options.filter(function (o) { return o.choices.indexOf(ui.choice) !== -1; })[0];
    E.state.start = start ? start.id : null;
    E.questions().forEach(function (x) {   // in order: a question can depend on the answers before it
      var v = engineValue(x.id);
      if (!v || !E.shown(x)) return;
      if (x.type === "program" && !E.programs(CHOICES[ui.choice]).some(function (p) { return p.id === v; })) return;
      if (x.options) {
        var o = x.options.filter(function (y) { return y.id === v; })[0];
        if (!o || !E.optionShown(o)) return;
      }
      E.state.answers[x.id] = String(v);
    });
  }
  function tidy() {   // forget an answer the engine refuses (a 60% Continuing answer for the MBA), and a track not asked
    var lv = level();
    if (!lv) return;
    if (ui.program && !programList().some(function (p) { return p.id === ui.program; })) ui.program = "";
    E.questions().forEach(function (x) {
      if (x.id === "program" || (lv.calc === "per-semester" && (x.id === "track" || x.id === "funding"))) return;
      if (ui[x.id] && E.shown(x) && E.state.answers[x.id] === undefined) ui[x.id] = "";
    });
    if (!trackNeeded()) ui.track = "";
  }
  function askedIfPaying(id) {   // asked when the applicant pays: the vendor's "No, I pay myself", chosen to start
    var x = q(id);
    if (!x) return false;
    if (!x.show_if) return true;
    var answers = {};
    Object.keys(E.state.answers).forEach(function (k) { answers[k] = E.state.answers[k]; });
    answers.funding = "self";
    return E.matches(x.show_if, answers, E.program());
  }

  function steps() {
    var list = [{ key: "path" }];
    if (!ui.path) return list;
    var k = kind(ui.path);
    if (k !== "bs") {
      list.push({ key: "callout" }, { key: "program" });
      if (!(ui.choice && ui.program && (!trackNeeded() || ui.track))) return list;
    }
    if (k === "project") {
      var seq = ["nationality", "kfupm"].filter(askedIfPaying);
      for (var i = 0; i < seq.length; i++) {
        list.push({ key: "q:" + seq[i] });
        if (!ui[seq[i]]) return list;
      }
      list.push({ key: "q:funding" });
      return list;
    }
    if (k === "thesis") {
      list.push({ key: "q:nationality" });
      if (!ui.nationality) return list;
      list.push({ key: "q:funding" });
      if (!ui.funding) return list;
      if (ui.funding !== "scholarship") list.push({ key: "stage" });
      return list;
    }
    var qs = E.questions();   // the bachelor's: the level's questions as the engine asks them
    for (var j = 0; j < qs.length; j++) {
      if (!E.shown(qs[j]) || qs[j].id === "years") continue;   // Years of Study: not asked, the usual five (engineValue)
      list.push({ key: "q:" + qs[j].id });
      if (!ui[qs[j].id]) return list;
    }
    return list;
  }
  function answeredAll(list) {
    return list.every(function (s) {
      if (s.key === "path") return Boolean(ui.path);
      if (s.key === "callout") return true;
      if (s.key === "program") return Boolean(ui.choice && ui.program && (!trackNeeded() || ui.track));
      if (s.key === "stage") return Boolean(ui.stage && ui.credits);
      return Boolean(ui[s.key.slice(2)]);
    });
  }


  function shortFor(id, o) {
    if (id === "stage") return o.id === "full" ? "Coursework" : (level() && level().id === "phd" ? "Dissertation" : "Thesis");
    return SHORT[id + "." + o.id] || o.label;
  }
  function captionFor(id, o, short) {   // KFUPM's own words for an answer, when the box says it shorter
    if (id === "funding" || id === "distance" || id === "track") return "";
    var label = o.label || "";
    if (label.length < 4 || label.toLowerCase() === short.toLowerCase()) return o.hint || "";
    return label + (/[.!?]$/.test(label) ? "" : ".") + (o.hint ? " " + o.hint : "");
  }
  function options(id) {   // the boxes of a question: {id, short, caption}
    var lv = level();
    if (id === "funding" && lv && lv.calc === "per-semester") return THESIS_FUNDING;
    var x = q(id);
    return x ? x.options.filter(E.optionShown).map(function (o) {
      var s = shortFor(id, o);
      return { id: o.id, short: s, caption: captionFor(id, o, s) };
    }) : [];
  }
  function noteText(id) {
    if (id === "program") return ui.program ? "" : "Choose a category, then your program.";
    if (id === "track") return HELP.track;
    if (id === "credits") { var c = q("credits"); return c ? "Minimum " + c.min + ", maximum " + c.max + "." : ""; }
    var lv = level();
    if (!lv) return "";
    var note = (q(id) && q(id).note) || "";
    if (!ui[id]) return HELP[lv.id + "." + id] || note;   // before an answer, what the answers mean
    var chosen = options(id).filter(function (o) { return o.id === ui[id]; })[0];
    return (chosen && chosen.caption) || note;            // then KFUPM's words for the one chosen
  }

  function legend(n, text) { return '<legend class="calc4-q__legend"><span class="calc4-q__n">' + n + ".</span> " + esc(text) + "</legend>"; }
  function radio(name, o) {
    var id = "calc4-" + name + "-" + o.id;
    return '<label class="calc4-option" for="' + esc(id) + '"><input class="calc4-option__input" type="radio" name="calc4-' + esc(name) + '" id="' + esc(id) + '" value="' + esc(o.id) + '" data-q="' + esc(name) + '">' +
      '<span class="calc4-option__box"><span class="calc4-option__text"><span class="calc4-option__label">' + esc(o.short) + "</span></span>" +
      '<span class="calc4-check" aria-hidden="true"></span></span></label>';
  }
  function select(id, name, first, opts, disabled) {
    return '<div class="calc4-select"><select id="' + id + '" data-q="' + name + '"' + (disabled ? " disabled" : "") + '><option value="">' + esc(first) + "</option>" +
      opts.map(function (o) { return '<option value="' + esc(o.id) + '">' + esc(o.label) + "</option>"; }).join("") + "</select></div>";
  }
  function note(id) { return '<p class="calc4-q__note" id="calc4-note-' + id + '"></p>'; }

  function choiceSpec(id, n) {
    var opts = options(id);
    return { sig: "q:" + id + "|" + n + "|" + level().id + "|" + opts.map(function (o) { return o.id; }).join(","), html:
      '<fieldset class="calc4-q" data-key="q:' + id + '" aria-describedby="calc4-note-' + id + '">' + legend(n, TITLES[id] || q(id).short || q(id).text) +
      '<div class="calc4-options calc4-options--' + (opts.length === 3 ? 3 : 2) + '">' + opts.map(function (o) { return radio(id, o); }).join("") + "</div>" +
      note(id) + "</fieldset>" };
  }
  function programSpec(n) {
    var P = PATHS[ui.path], need = trackNeeded();
    var cats = P.categories.map(function (c) { return { id: c.choice, label: c.label }; });
    var progs = programList().map(function (p) { return { id: p.id, label: p.name }; });
    var track = "";
    if (need) {
      track = '<fieldset class="calc4-sub" aria-describedby="calc4-note-track"><legend class="calc4-field__label">Track</legend>' +
        '<div class="calc4-options calc4-options--2">' + q("track").options.map(function (o) { return radio("track", { id: o.id, short: shortFor("track", o) }); }).join("") + "</div>" +
        note("track") + "</fieldset>";
    }
    return { sig: "program|" + n + "|" + ui.path + "|" + ui.choice + "|" + (need ? "track" : ""), html:
      '<fieldset class="calc4-q" data-key="program" aria-describedby="calc4-note-program">' + legend(n, "Program") +
      '<div class="calc4-pick">' +
      '<div class="calc4-field"><label class="calc4-field__label" for="calc4-category">Category</label>' + select("calc4-category", "category", "Select a category", cats, false) + "</div>" +
      '<div class="calc4-field"><label class="calc4-field__label" for="calc4-program">Program</label>' +
      select("calc4-program", "program", ui.choice ? "Select your program" : "Select a category first", progs, !ui.choice) + "</div>" +
      "</div>" + track + note("program") + "</fieldset>" };
  }
  function stageSpec(n) {
    var st = q("stage"), cr = q("credits");
    var opts = st ? st.options.map(function (o) { return { id: o.id, short: shortFor("stage", o) }; }) : [];
    return { sig: "stage|" + n + "|" + level().id, html:
      '<div class="calc4-q calc4-q--stage" data-key="stage">' +
      '<fieldset class="calc4-stage" aria-describedby="calc4-note-stage">' + legend(n, "Stage") +
      '<div class="calc4-options calc4-options--2">' + opts.map(function (o) { return radio("stage", o); }).join("") + "</div>" + note("stage") + "</fieldset>" +
      '<div class="calc4-credits"><label class="calc4-field__label" for="calc4-credits">Credit Hours This Semester</label><div class="calc4-stepper">' +
      '<button class="calc4-stepper__btn" type="button" data-calc4-step="-1" aria-controls="calc4-credits"><span aria-hidden="true">−</span><span class="visually-hidden">One credit hour fewer</span></button>' +
      '<input class="calc4-stepper__input" type="number" id="calc4-credits" inputmode="numeric" min="' + cr.min + '" max="' + cr.max + '" step="1" data-q="credits" aria-describedby="calc4-note-credits">' +
      '<button class="calc4-stepper__btn" type="button" data-calc4-step="1" aria-controls="calc4-credits"><span aria-hidden="true">+</span><span class="visually-hidden">One credit hour more</span></button></div>' +
      note("credits") + "</div></div>" };
  }
  function calloutSpec() {
    if (kind(ui.path) === "project" && CYCLE_Q) {   // the cycles side by side, one click each; the chosen one's facts under them
      var seg = CYCLE_Q.options.map(function (o) {
        var id = "calc4-cycle-" + o.id;
        return '<label class="calc4-seg__item" for="' + esc(id) + '"><input type="radio" name="calc4-cycle" id="' + esc(id) + '" value="' + esc(o.id) + '" data-q="cycle">' +
          '<span class="calc4-seg__label">' + esc(cycleName(o)) + "</span></label>";
      }).join("");
      return { sig: "callout|cycle", html: '<div class="calc4-callout calc4-callout--cycle" data-key="callout"><div class="calc4-cycle__head">' + icon("calendar", "calc4-callout__icon") +
        '<div class="calc4-callout__text"><p class="calc4-callout__title">Application Cycle</p><p class="calc4-callout__hint" id="calc4-cycle-hint" data-calc4-cycle-hint></p></div>' +
        '<fieldset class="calc4-seg" aria-describedby="calc4-cycle-hint calc4-cycle-facts"><legend class="visually-hidden">Application cycle for this estimate</legend>' + seg + "</fieldset></div>" +
        '<dl class="calc4-cycle__facts" id="calc4-cycle-facts" data-calc4-cycle-facts></dl></div>' };
    }
    var a = LEVELS[CHOICES[PATHS[ui.path].categories[0].choice].level].applications;
    return { sig: "callout|window|" + ui.path, html: '<div class="calc4-callout" data-key="callout">' + icon("calendar", "calc4-callout__icon") +
      '<div class="calc4-callout__text"><p class="calc4-callout__title">Application Window</p><p class="calc4-callout__hint">' + windowWords(a) + "</p></div></div>" };
  }
  function day(iso) { return '<time datetime="' + esc(iso) + '">' + E.day(iso) + "</time>"; }
  function windowWords(a) {
    if (!a) return "";
    var s = stateOf(a), who = esc(a.label);
    if (s === "open") return who + " applications are open now, until " + day(a.closes) + ".";
    if (s === "upcoming") return who + " applications open on " + day(a.opens) + " and close on " + day(a.closes) + ".";
    return who + " applications for this intake have closed: they ran from " + day(a.opens) + " to " + day(a.closes) + ".";
  }
  function cycleName(o) { return o.label.split(":")[0]; }   // "Cycle 1"
  function daysTo(iso) { return Math.round((Date.parse(iso) - Date.parse(today())) / 864e5); }
  function inDays(n) { return n <= 0 ? "Today" : n === 1 ? "Tomorrow" : "In " + n + " days"; }
  function cycleFacts() {   // the chosen cycle: when it opens and closes, where it stands, and whether the Early Bird Discount counts
    var a = CYCLE_LEVEL.applications, first = datedCycle(), facts = [];
    function fact(term, value, sub, cls) {
      return '<div class="calc4-cycle__fact' + (cls ? " " + cls : "") + '"><dt>' + esc(term) + "</dt><dd>" + value +
        (sub ? '<span class="calc4-cycle__sub">' + esc(sub) + "</span>" : "") + "</dd></div>";
    }
    if (first && ui.cycle === first.id) {
      var s = stateOf(a);
      facts.push(fact("Opens", day(a.opens), s === "upcoming" ? inDays(daysTo(a.opens)) : s === "open" ? "Open now" : ""));
      facts.push(fact("Closes", day(a.closes), s === "open" ? inDays(daysTo(a.closes)) : s === "closed" ? "Closed" : ""));
    } else {
      facts.push(fact("Opens", "To be announced", "", "is-off"), fact("Closes", "To be announced", "", "is-off"));
    }
    if (EARLY) {
      var cq = q("cycle");
      if (ui.program && cq && !E.shown(cq)) facts.push(fact(EARLY.name, "Doesn\u2019t change this fee", "", "is-off"));
      else if (early(ui.cycle)) facts.push(fact(EARLY.name, EARLY.percent + "% off", ui.program ? "In your estimate" : "In this cycle", "is-on"));
      else facts.push(fact(EARLY.name, "Not in this cycle", "Only in " + [].concat(EARLY.when.cycle).map(function (id) {
        return cycleName(CYCLE_Q.options.filter(function (o) { return o.id === id; })[0] || { label: id });
      }).join(" and "), "is-off"));
    }
    return facts.join("");
  }

  function spec(s, n) {
    if (s.key === "path") return { sig: "path", html: PATH_HTML };
    if (s.key === "callout") return calloutSpec();
    if (s.key === "program") return programSpec(n);
    if (s.key === "stage") return stageSpec(n);
    return choiceSpec(s.key.slice(2), n);
  }
  function element(html) {
    var t = document.createElement("template");
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  }
  function sync(el, key) {   // the answers held, into the step's controls, and the words under it
    el.querySelectorAll('input[type="radio"]').forEach(function (i) { i.checked = ui[i.getAttribute("data-q")] === i.value; });
    el.querySelectorAll("select").forEach(function (s) { var n = s.getAttribute("data-q"); s.value = (n === "category" ? ui.choice : ui[n]) || ""; });
    var num = el.querySelector('input[type="number"]');
    if (num && document.activeElement !== num) num.value = ui.credits || "";
    el.querySelectorAll(".calc4-q__note[id]").forEach(function (p) { p.textContent = noteText(p.id.replace("calc4-note-", "")); });
    if (key === "callout" && el.querySelector("[data-calc4-cycle-facts]")) {
      var first = datedCycle(), open = stateOf(CYCLE_LEVEL.applications) === "open";
      el.querySelector("[data-calc4-cycle-hint]").textContent = ui.cycleSet ? "Chosen by you." :
        (first && ui.cycle === first.id && open ? "The cycle open now, chosen for you." : "The next cycle, chosen for you.");
      el.querySelector("[data-calc4-cycle-facts]").innerHTML = cycleFacts();
    }
  }
  function renderQuestions(list) {   // the steps kept stay (with the focus), the others come or go in their places
    var active = document.activeElement, activeId = active && box.contains(active) ? active.id : "";
    var have = {};
    Array.prototype.forEach.call(box.children, function (el) { have[el.getAttribute("data-key")] = el; });
    var prev = null, n = 0;
    list.forEach(function (s) {
      if (s.key !== "callout") n++;
      var sp = spec(s, n), el = have[s.key];
      if (el && el.getAttribute("data-sig") !== sp.sig) { el.remove(); el = null; }
      if (!el) { el = element(sp.html); el.setAttribute("data-sig", sp.sig); }
      var at = prev ? prev.nextElementSibling : box.firstElementChild;
      if (el !== at) box.insertBefore(el, at);
      prev = el;
      delete have[s.key];
      sync(el, s.key);
    });
    Object.keys(have).forEach(function (k) { have[k].remove(); });
    if (activeId && document.activeElement && document.activeElement.id !== activeId) {   // a step written again keeps the focus
      var again = document.getElementById(activeId);
      if (again) again.focus();
    }
  }


  var EMPTY = card.innerHTML;   // Your Estimate, as the builder wrote it
  var medium = window.matchMedia("(min-width: 40rem)");   // from here the breakdown is open, as the vendor's from its medium size
  function money(s) {   // in US dollars when asked: each SAR amount at the data's rate, rounded
    if (currency !== "USD" || !s) return s;
    return String(s).replace(/SAR (\d[\d,]*(?:\.\d+)?)/g, function (m, n) { return E.usd(Number(n.replace(/,/g, ""))); });
  }
  function cell(v) {   // a row's amount as the vendor shows it: the number, in the currency of the head
    var m = /^(−\s?)?SAR (\d[\d,]*(?:\.\d+)?)$/.exec(v);
    if (!m) return esc(money(v));
    var n = Number(m[2].replace(/,/g, ""));
    return (m[1] ? "−" : "") + esc(currency === "USD" ? E.usd(n).slice(1) : m[2]) +
      '<span class="visually-hidden"> ' + (currency === "USD" ? "US dollars" : "Saudi riyals") + "</span>";
  }
  function currencyHTML() {
    return '<div class="calc4-currency" role="group" aria-label="Currency">' + ["SAR", "USD"].map(function (c) {
      return '<button class="calc4-currency__btn" type="button" data-calc4-currency="' + c + '" aria-pressed="' + (currency === c) + '">' + c +
        '<span class="visually-hidden">, ' + (c === "SAR" ? "Saudi riyals" : "US dollars") + "</span></button>";
    }).join("") + "</div>";
  }
  function bandName(r) {
    if (r.program) return r.program.name;
    var p = programList().filter(function (x) { return x.id === ui.program; })[0];
    return p ? p.name : r.choice.label;
  }
  function bandTag(r) {
    var g = r.program && r.program.group;
    if (g) return g === "mba" ? "MBA" : g === "executive" ? "Executive" : "Master’s";
    return { "ms-thesis": "Thesis", phd: "Ph.D.", bs: "Bachelor’s" }[r.level.id] || "";
  }
  var YEARS = { 4: "four", 5: "five" };
  function bsTotal(r) {
    var len = r.level && r.level.length, tot = r.lines.filter(function (l) { return l.total; })[0];
    if (!len || r.level.id !== "bs" || !tot || !len.years_with_skipprep) return null;
    var n = Number(String(tot.value).replace(/[^\d.]/g, "")), year = n / len.years;
    return { value: tot.value, words: "You pay over " + YEARS[len.years] + " years",
      skip: E.sar(year * len.years_with_skipprep) + " over " + YEARS[len.years_with_skipprep] + " years if you skip the preparatory year with SkipPrep." };
  }
  function payWords(r, f) {
    if (f.words) return f.words;
    if (r.status === "na") return f.label;
    return { program: "You pay for the whole program", semester: "You pay per semester", year: "You pay a year" }[r.level.basis] || "You pay";
  }

  function resultHTML(r, moreOpen, breakOpen) {
    var f = r.figures[0], bt = bsTotal(r);
    if (bt) f = { label: "", value: bt.value, words: bt.words, sub: bt.skip };   // the five-year total; the yearly fee in the breakdown
    var numeric = /^SAR \d[\d,]*(\.\d+)?$/.test(f.value);
    var rate = Math.round(E.VAT * 100), vat = "", sub = [];
    String(f.sub || "").split(" · ").forEach(function (s) {
      if (!s) return;
      if (s === "VAT included") vat = "Includes " + rate + "% VAT";
      else if (/^Plus VAT: /.test(s)) { vat = "Plus " + rate + "% VAT"; sub.push(money(s.replace(/^Plus VAT: /, ""))); }
      else if (/^about \$/i.test(s)) { if (currency !== "USD") sub.push("About " + s.replace(/^about /i, "")); }
      else sub.push(money(s));
    });
    var amount = !numeric ? esc(f.value) : currency === "USD" ? esc(money(f.value)) :
      '<span class="calc4-amount__cur">SAR</span> ' + esc(f.value.slice(4));
    var head = '<div class="calc4-card__head"><div class="calc4-card__top"><div class="calc4-card__what">' +
      '<h3 class="calc4-card__label" id="calc4-estimate-title" tabindex="-1">Estimated Tuition</h3>' + (vat ? '<p class="calc4-card__vat">' + esc(vat) + "</p>" : "") + "</div>" +
      (numeric ? currencyHTML() : "") + "</div>" +
      '<p class="calc4-amount' + (numeric ? "" : " calc4-amount--words") + '">' + amount + "</p>" +
      '<p class="calc4-card__pay">' + esc(payWords(r, f)) + "</p>" +
      (sub.length ? '<p class="calc4-card__sub">' + esc(sub.join(" · ")) + "</p>" : "") + "</div>";
    var name = bandName(r), tag = bandTag(r);
    var band = '<div class="calc4-band"><p class="calc4-band__name">' + esc(name) + "</p>" + (tag ? '<p class="calc4-band__tag">' + esc(tag) + "</p>" : "") + "</div>";
    var first = f.label.toLowerCase();
    var rows = r.lines.filter(function (l) { return !l.total && l.label.toLowerCase() !== first; });   // the amount in the head isn't repeated
    var lines = rows.length ? '<dl class="calc4-lines">' + rows.map(function (l) {
      var text = !/^(\u2212\s?)?SAR \d[\d,]*(\.\d+)?$/.test(l.value);   // words, such as "SAR 1,000, SAR 750 or SAR 500"
      return '<div class="calc4-line' + (l.discount ? " calc4-line--discount" : "") + (text ? " calc4-line--text" : "") + '"><dt>' + esc(money(l.label.replace(/, (\d+(?:\.\d+)?)%$/, " ($1%)"))) + "</dt><dd>" + cell(l.value) + "</dd></div>";
    }).join("") + "</dl>" : "";
    var save = r.saved ? '<p class="calc4-save">' + icon("award", "calc4-save__icon") + '<span class="calc4-save__label">You save</span><strong class="calc4-save__amount">' +
      esc(money(E.sar(r.saved))) + "</strong></p>" : "";
    var notes = [];   // what KFUPM says the amount needs: why there is none, what a scholarship covers, who pays
    r.blocks.forEach(function (b) {
      if (b.title === "Why There Is No Estimate") notes.push({ cls: " calc4-why", html: b.html });
      if (b.title === "What the Scholarship Covers") notes.push({ title: b.title, html: b.html });
    });
    r.lines.forEach(function (l) { if (/employer-sponsored/i.test(l.label) && l.note) notes.push({ html: "<p>" + esc(l.note) + "</p>" }); });
    if (kind(ui.path) === "thesis" && ui.funding === "sponsor") notes.push({ html: "<p>" + esc(THESIS_FUNDING[2].caption) + "</p>" });
    var noteHTML = notes.map(function (x) {
      return '<div class="calc4-note' + (x.cls || "") + '">' + icon("idea", "calc4-note__icon") + '<div class="calc4-note__body">' +
        (x.title ? '<p class="calc4-note__title">' + esc(x.title) + "</p>" : "") + x.html + "</div></div>";
    }).join("");
    var pay = "";
    if (r.schedule && r.schedule.length) {
      pay = '<ol class="calc4-steps">' + r.schedule.map(function (s) {
        return '<li><span class="calc4-steps__when">' + esc(s.when) + (s.what ? '<span class="calc4-steps__what">' + esc(s.what) + "</span>" : "") + "</span>" +
          '<span class="calc4-steps__amount">' + esc(money(s.amount)) + "</span></li>";
      }).join("") + "</ol>";
    } else {
      r.blocks.forEach(function (b) { if (b.title === "When You Pay") pay = b.html; });
    }
    var payHTML = pay ? '<details class="calc4-more"' + (moreOpen ? " open" : "") + '><summary>When You Pay</summary><div class="calc4-more__body">' + pay + "</div></details>" : "";
    var apply = r.choice.page ? '<a class="button calc4-apply" href="' + esc(r.choice.page) + '">Apply to This Program<span class="visually-hidden">: ' + esc(name) + "</span></a>" : "";
    var usd = currency === "USD" && r.status === "ready" ?
      '<p class="calc4-fine">US dollars at SAR ' + E.RATE + " to the dollar, for reference: you pay in Saudi riyals.</p>" : "";
    var breakdown = lines || save ? '<details class="calc4-breakdown"' + (breakOpen ? " open" : "") + "><summary><span data-calc4-breakdown-label>" +
      (breakOpen ? "Hide Breakdown" : "View Breakdown") + '</span></summary><div class="calc4-breakdown__body">' + lines + save + "</div></details>" : "";
    return head + band + '<div class="calc4-card__body">' + breakdown + noteHTML + payHTML +
      '<div class="calc4-actions">' + apply + '<button class="calc4-reset" type="button" data-calc4-reset>Reset Calculator</button></div>' +
      usd + "</div>";
  }

  function renderCard(r) {
    var focused = document.activeElement && card.contains(document.activeElement) ? document.activeElement.getAttribute("data-calc4-currency") : null;
    var more = card.querySelector(".calc4-more"), bd = card.querySelector(".calc4-breakdown");   // what was open stays open
    card.innerHTML = r.status === "incomplete" ? EMPTY : resultHTML(r, Boolean(more && more.open), medium.matches || Boolean(bd && bd.open));
    form.classList.toggle("is-ready", r.status !== "incomplete");
    watchHead();
    if (focused) { var b = card.querySelector('[data-calc4-currency="' + focused + '"]'); if (b) b.focus(); }
  }
  function barHTML(r) {
    if (r.status === "incomplete") return "";
    var f = r.figures[0], bt = bsTotal(r);
    if (bt) f = { label: f.label, value: bt.value, unit: "" };   // the same total as the card's head
    var numeric = /^SAR /.test(f.value);
    return '<span class="calc4-bar__sum"><span class="calc4-bar__label">' + esc(r.status === "na" ? f.label : "You pay") + "</span> " +
      '<span class="calc4-bar__amount">' + esc(numeric ? money(f.value) : f.value) + (f.unit ? " <small>" + esc(f.unit) + "</small>" : "") + "</span></span>" +
      '<a class="calc4-bar__link" href="#calc4-estimate">View Breakdown</a>';
  }

  var wide = window.matchMedia("(min-width: 64rem)");
  function fit() {
    var top = document.querySelector(".site-header");
    var room = window.innerHeight - (top ? top.offsetHeight : 0) - 32;
    form.classList.toggle("is-tall", wide.matches && card.offsetHeight > room);
  }
  var fitting = 0;
  window.addEventListener("resize", function () { cancelAnimationFrame(fitting); fitting = requestAnimationFrame(function () { openWide(); fit(); showBar(); }); });
  card.addEventListener("toggle", function (e) {
    if (e.target.matches && e.target.matches(".calc4-breakdown")) {
      var label = e.target.querySelector("[data-calc4-breakdown-label]");
      if (label) label.textContent = e.target.open ? "Hide Breakdown" : "View Breakdown";
    }
    fit(); showBar();
  }, true);
  function openWide() { var d = card.querySelector(".calc4-breakdown"); if (d && medium.matches && !d.open) d.open = true; }

  var inView = { questions: false, card: false }, ready = false, headSeen = null;
  function showBar() { bar.classList.toggle("is-shown", !wide.matches && ready && inView.questions && !inView.card); }
  if (window.IntersectionObserver) {
    new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { inView.questions = en.isIntersecting; });
      showBar();
    }).observe(box);
    headSeen = new IntersectionObserver(function (entries) {   // the window under the header
      entries.forEach(function (en) { inView.card = en.isIntersecting; });
      showBar();
    }, { rootMargin: "-100px 0px 0px 0px" });
  }
  function watchHead() {   // the head is written again with each estimate
    if (!headSeen) return;
    headSeen.disconnect();
    var h = card.querySelector(".calc4-card__head");
    if (h) headSeen.observe(h);
  }


  function writeAddress(list) {
    var params = new URLSearchParams();
    if (ui.path) params.set("path", ui.path);
    if (ui.choice && PATHS[ui.path] && PATHS[ui.path].categories.length > 1) params.set("category", ui.choice);
    list.forEach(function (s) {
      if (s.key === "program") {
        if (ui.program) params.set("program", ui.program);
        if (ui.track) params.set("track", ui.track);
      } else if (s.key === "stage") {
        if (ui.stage) params.set("stage", ui.stage);
        if (ui.credits) params.set("credits", ui.credits);
      } else if (s.key.indexOf("q:") === 0 && ui[s.key.slice(2)]) {
        params.set(s.key.slice(2), ui[s.key.slice(2)]);
      }
    });
    if (kind(ui.path) === "project" && ui.cycleSet && ui.cycle) params.set("cycle", ui.cycle);
    var qs = params.toString();
    try { history.replaceState(null, "", location.pathname + (qs ? "?" + qs : "") + location.hash); } catch (e) { /* a page opened from disk in some browsers */ }
  }

  var announceTimer = null, lastAnnounced = "";
  function announce(text) {
    clearTimeout(announceTimer);
    announceTimer = setTimeout(function () {
      if (text && text !== lastAnnounced) { statusEl.textContent = text; lastAnnounced = text; }
    }, 700);
  }

  function compute(list) { return answeredAll(list) && E.remaining().length === 0 ? E.compute() : { status: "incomplete" }; }
  function update(speak) {
    syncEngine();
    tidy();
    syncEngine();
    var list = steps();
    renderQuestions(list);
    var r = compute(list);
    ready = r.status !== "incomplete";
    renderCard(r);
    bar.innerHTML = barHTML(r);
    fit();
    showBar();
    if (speak) { writeAddress(list); if (ready) announce(r.announce); }
  }


  function choosePath(id) {
    var cycle = ui.cycle, set = ui.cycleSet;
    ui = blank();
    ui.path = id;
    ui.cycleSet = set;
    ui.cycle = set ? cycle : autoCycle();
    if (PATHS[id].categories.length === 1) chooseCategory(PATHS[id].categories[0].choice);
    if (kind(id) === "project") ui.funding = "self";   // as the vendor's: "No, I pay myself" chosen to start
    if (kind(id) === "thesis") ui.stage = "full";      // and Coursework
    currency = "SAR";
  }
  function chooseCategory(c) {
    ui.choice = c;
    ui.program = "";
    var list = programList();
    if (list.length === 1) ui.program = list[0].id;
    var cr = LEVELS[CHOICES[c].level].questions.filter(function (x) { return x.id === "credits"; })[0];
    if (cr && !ui.credits) ui.credits = String(cr["default"]);   // the usual load, in the box
  }
  function setCredits(n) {
    var cr = q("credits");
    if (!cr) return;
    n = Math.min(cr.max, Math.max(cr.min, Math.round(n)));
    ui.credits = String(n);
    var input = document.getElementById("calc4-credits");
    if (input) input.value = ui.credits;
    update(true);
  }
  var USD_FOR = ["international"];
  function currencyFor(nationality) { return USD_FOR.indexOf(nationality) !== -1 ? "USD" : "SAR"; }

  form.addEventListener("submit", function (e) { e.preventDefault(); });
  form.addEventListener("change", function (e) {
    var t = e.target, name = t.getAttribute("data-q");
    if (!name) return;
    if (name === "path") choosePath(t.value);
    else if (name === "category") { if (t.value) chooseCategory(t.value); else { ui.choice = ""; ui.program = ""; } }
    else if (name === "cycle") { ui.cycle = t.value; ui.cycleSet = true; }
    else if (name === "credits") {
      var n = Number(t.value);
      if (t.value === "" || !isFinite(n)) { t.value = ui.credits; return; }   // back to the answer held
      setCredits(n);
      return;
    } else {
      ui[name] = t.value;
      if (name === "nationality") currency = currencyFor(t.value);   // as the vendor's: International shows US dollars
    }
    update(true);
  });
  form.addEventListener("click", function (e) {
    var link = e.target.closest(".calc4-bar__link");
    if (link) {   // View Breakdown: to the card, the breakdown open, its title focused
      e.preventDefault();
      var fold = card.querySelector(".calc4-breakdown");
      if (fold) fold.open = true;
      var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      card.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      var title = card.querySelector("#calc4-estimate-title");
      if (title) title.focus({ preventScroll: true });
      return;
    }
    var b = e.target.closest("button");
    if (!b) return;
    if (b.hasAttribute("data-calc4-step")) {
      setCredits(Number(ui.credits || q("credits").min) + Number(b.getAttribute("data-calc4-step")));
    } else if (b.hasAttribute("data-calc4-currency")) {
      currency = b.getAttribute("data-calc4-currency");
      update(false);
    } else if (b.hasAttribute("data-calc4-reset")) {
      ui = blank();
      currency = "SAR";
      lastAnnounced = "";
      update(true);
      var firstPath = box.querySelector('input[name="calc4-path"]');
      if (firstPath) firstPath.focus();
      statusEl.textContent = "The calculator is cleared. Start again with your study path.";
    }
  });


  (function fromAddress() {
    var a = new URLSearchParams(location.search);
    var path = a.get("path"), cat = a.get("category") || a.get("level");   // "level": the address the other designs wrote
    if (!PATHS[path] && cat && PATH_OF[cat]) path = PATH_OF[cat];
    if (PATHS[path]) {
      var cycle = a.get("cycle");
      if (cycle && CYCLE_Q && CYCLE_Q.options.some(function (o) { return o.id === cycle; })) { ui.cycle = cycle; ui.cycleSet = true; }
      choosePath(path);
      if (cat && PATHS[path].categories.some(function (c) { return c.choice === cat; })) chooseCategory(cat);
      ["program", "track", "nationality", "kfupm", "funding", "distance", "stage"].forEach(function (k) {   // years: not asked
        var v = a.get(k);
        if (v !== null && /^[a-z0-9-]+$/.test(v)) ui[k] = v;
      });
      if (kind(path) === "thesis" && ui.funding === "none") ui.funding = "self";
      if (kind(path) === "thesis" && ["self", "scholarship", "sponsor"].indexOf(ui.funding) === -1) ui.funding = "";
      var cr = a.get("credits"), n = Number(cr);
      if (cr !== null && Number.isInteger(n) && n >= 1 && n <= 30) ui.credits = String(n);
      if (ui.nationality) currency = currencyFor(ui.nationality);
    }
    update(false);
    if (ui.credits && q("credits") && (Number(ui.credits) < q("credits").min || Number(ui.credits) > q("credits").max)) setCredits(Number(ui.credits));
  })();
})();
