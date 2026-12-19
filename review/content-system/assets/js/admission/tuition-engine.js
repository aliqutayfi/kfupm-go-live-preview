(function () {
  "use strict";

  function TuitionEngine(DATA) {
    var LEVELS = {};
    DATA.levels.forEach(function (l) { LEVELS[l.id] = l; });
    var CHOICES = {};
    DATA.choices.forEach(function (c) { CHOICES[c.id] = c; });
    var START = DATA.start;
    var STARTS = {};
    START.options.forEach(function (o) { STARTS[o.id] = o; });
    var RATE = Number(DATA.money.usd_rate);
    var VAT = Number(DATA.money.vat_rate);
    var STATUS = { not_published: "Not published", not_listed: "Not listed", not_offered: "Not offered", excluded: "Doesn't apply" };
    var PER = { once: "once", month: "a month", semester: "a semester", year: "a year", program: "for the whole program", credit_hour: "per credit hour" };
    var WORDS = { 1: "one", 2: "two", 3: "three", 4: "four", 5: "five", 6: "six" };

    var state = { start: null, choice: null, answers: {}, at: "start" };
    var questions = [];        // the chosen level's questions, in order
    var used = {};             // the sources a result cites


    function esc(s) {
      return String(s).replace(/[&<>"']/g, function (c) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
      });
    }
    var fmt0 = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
    var fmt2 = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    function round(x) { return Math.floor(Math.round(x * 100) / 100 + 0.5); }   // halves up, as KFUPM's calculator
    function num(n) { return Number.isInteger(Math.round(n * 100) / 100) ? fmt0.format(n) : fmt2.format(n); }
    function sar(n) { return "SAR " + num(n); }
    function usd(n) { return "$" + fmt0.format(round(n / RATE)); }
    function cite(key) { if (key) used[key] = true; }
    function office(key) { return DATA.offices[key] || null; }
    function mail(o) { return '<a href="' + esc(o.contact) + '">Contact Us<span class="visually-hidden">: ' + esc(o.name) + "</span></a>"; }

    function value(m, withPer) {
      if (!m) return "";
      cite(m.source);
      if (m.amount === null || m.amount === undefined) return STATUS[m.status] || "Not published";
      var v = sar(m.amount);
      if (withPer !== false && m.per && PER[m.per]) v += " " + PER[m.per];
      if (m.vat === "excluded") v += ", plus VAT";
      return v;
    }


    function programs(choice) {
      var level = LEVELS[choice.level];
      if (!choice.groups && !choice.programs) return level.programs.slice();
      return level.programs.filter(function (p) {
        return (choice.groups || []).indexOf(p.group) !== -1 || (choice.programs || []).indexOf(p.id) !== -1;
      });
    }
    function program() {
      if (!state.choice || !state.answers.program) return null;
      var c = CHOICES[state.choice];
      return programs(c).filter(function (p) { return p.id === state.answers.program; })[0] || null;
    }
    function shortName(p) { return p.name.replace(/^Master of Science in /, ""); }

    function matches(cond, answers, prog) {
      return Object.keys(cond).every(function (k) {
        var want = cond[k];
        var have = k === "program.group" ? (prog && prog.group) : answers[k];
        if (have === undefined || have === null || have === "") return false;
        return Array.isArray(want) ? want.indexOf(have) !== -1 : want === have;
      });
    }

    function shown(q) {
      var prog = program();
      if (q.only_for_programs_with_two_tracks && !(prog && prog.years && prog.years.length > 1)) return false;
      return q.show_if ? matches(q.show_if, state.answers, prog) : true;
    }

    function optionShown(o) {
      var prog = program();
      return !(o.not_for_groups && prog && o.not_for_groups.indexOf(prog.group) !== -1);
    }

    function remaining() {
      return questions.filter(function (q) {
        return shown(q) && (state.answers[q.id] === undefined || state.answers[q.id] === "");
      });
    }


    function compute() {
      var choice = CHOICES[state.choice];
      var level = LEVELS[choice.level];
      var left = remaining();
      if (left.length) return { status: "incomplete", left: left.length };
      used = {};
      var r;
      if (level.calc === "by-case") r = byCase(level);
      else if (level.calc === "program-fee") r = programFee(level, choice);
      else r = perSemester(level);
      r.status = r.status || "ready";
      r.choice = choice;
      r.level = level;
      return r;
    }

    function byCase(level) {
      var a = state.answers;
      var c = level.cases.filter(function (x) { return matches(x.when, a); })[0];
      var r = { figures: [], lines: [], blocks: [], confirm: [], linesTitle: "What You Pay and Receive" };
      var years = a.years ? Number(a.years) : null;
      if (c.tuition.amount === 0) {
        r.figures.push({ label: "Tuition", value: "SAR 0", unit: "a year", sub: c.tuition.note });
      } else if (c.tuition.amount) {
        var total = c.tuition.amount * years;
        r.figures.push({ label: "Tuition", value: sar(c.tuition.amount), unit: "a year",
          sub: sar(total) + " over " + WORDS[years] + " years" });
      }
      cite(c.tuition.source);
      if (c.stipend && c.stipend.amount) {
        r.figures.push({ label: "Monthly stipend", value: sar(c.stipend.amount), unit: "a month", sub: "" });
      }
      r.lines.push({ label: "Tuition", value: value(c.tuition), note: c.tuition.amount ? "" : c.tuition.note });
      if (c.tuition.amount && years) {
        r.lines.push({ label: "Tuition over " + WORDS[years] + " years", value: sar(c.tuition.amount * years), total: true,
          note: years === 5 ? "The preparatory year and four years, if the yearly fee also applies in the preparatory year." : "With SkipPrep, four years." });
      }
      r.lines.push({ label: "Monthly stipend", value: value(c.stipend), note: c.stipend.note });
      if (c.excellence_award) {
        var e = c.excellence_award.amounts;
        cite(c.excellence_award.source);
        r.lines.push({ label: "Excellence award, each semester with honors", value: sar(e.first_honors) + ", " + sar(e.second_honors) + " or " + sar(e.third_honors), note: "" });
      }
      var h = c.housing;
      if (h && h.when_far) h = a.distance === "far" ? h.when_far : h.when_near;
      if (h) r.lines.push({ label: "Housing", value: h.amount === 0 ? "Free" : value(h), note: h.note });
      if (c.tuition.confirm) r.confirm.push("the tuition");
      if (c.covered) {
        cite(c.covered_source);
        r.blocks.push({ title: "What the Scholarship Covers", html: list(c.covered) + (c.covered_note ? para(esc(c.covered_note)) : "") });
      }
      if (c.help) {
        cite(c.help.source);
        var o = office(c.help.office);
        r.blocks.push({ title: "Help With Tuition", html: para("<strong>" + esc(c.help.name) + ".</strong> " + esc(c.help.text)) + (o ? para("Ask the " + esc(o.name) + " through " + mail(o) + ".") : "") });
      }
      if (c.route) { cite(c.route_source); r.blocks.push({ title: "How You Apply", html: para(esc(c.route) + ".") }); }
      cite(level.not_included_source);
      r.blocks.push({ title: "Not Included", html: list(level.not_included) });
      r.announce = c.tuition.amount
        ? "Estimated tuition: " + sar(c.tuition.amount) + " a year, " + sar(c.tuition.amount * years) + " over " + WORDS[years] + " years."
        : "Estimated tuition: SAR 0." + (c.stipend && c.stipend.amount ? " Monthly stipend: " + sar(c.stipend.amount) + "." : "");
      r.office = office(level.confirm_with);
      return r;
    }

    function programFee(level, choice) {
      var a = state.answers;
      var p = program();
      var group = level.groups.filter(function (g) { return g.id === p.group; })[0];
      var r = { figures: [], lines: [], blocks: [], confirm: [], program: p };
      var rule = (level.rules || []).filter(function (x) { return matches(x.when, a, p); })[0];
      r.office = office(p.office || level.confirm_with);
      cite(p.source);
      if (rule) {
        cite(rule.source);
        r.status = "na";
        r.figures.push({ label: "Estimated fee for the whole program", value: "Not Applicable", unit: "", sub: "" });
        r.blocks.push({ title: "Why There Is No Estimate", html: para(esc(rule.message)) });
        r.announce = "No estimate: " + rule.message;
        return r;
      }
      var fee, base, vatIncluded = true, sponsored = a.funding === "employer";
      if (sponsored) {
        if (level.sponsored_fee.applies_to_groups.indexOf(p.group) !== -1) {
          base = fee = level.sponsored_fee.amount;
          cite(level.sponsored_fee.source);
          r.lines.push({ label: "Fee for employer-sponsored students", value: sar(fee), note: level.sponsored_fee.note });
        } else {
          var s = p.sponsored || {};
          r.status = "na";
          r.figures.push({ label: "Fee if your employer sponsors you", value: STATUS[s.status] || "Not published", unit: "", sub: "" });
          r.blocks.push({ title: "Why There Is No Estimate", html: para(esc(s.note || "KFUPM publishes no sponsored fee for this program.")) +
            (p.fee && p.fee.amount ? para("The program's own fee is " + esc(value(p.fee)) + ".") : "") });
          r.announce = "No published fee for employer-sponsored students in this program.";
          return r;
        }
      } else if (group.discounts) {
        base = group.fee.amount;
        cite(group.fee.source);
        var running = base;
        r.lines.push({ label: "Base fee", value: sar(base), note: "" });
        level.discounts.forEach(function (d) {
          if (!matches(d.when, a, p)) return;
          var cut = running * d.percent / 100;
          running -= cut;
          cite(d.source);
          r.lines.push({ label: d.name + ", " + d.percent + "%", value: "− " + sar(Math.round(cut * 100) / 100), discount: true, note: d.who });
        });
        fee = round(running);
        if (fee !== base) {
          cite(level.discount_method.source);
          r.saved = base - fee;
        }
      } else {
        base = fee = p.fee.amount;
        vatIncluded = p.fee.vat !== "excluded";
        cite(p.fee.source || p.source);
        r.lines.push({ label: "Program fee", value: sar(fee) + (vatIncluded ? "" : ", plus VAT"), note: p.fee.note });
      }
      if (group.discounts && !sponsored) {
        r.lines.push({ label: "Your estimated fee", value: sar(fee), total: true, note: r.saved ? "" : "No discount applies to your answers." });
      }
      r.base = base; r.fee = fee;   // the numbers, for a design that draws them (design 2's bar)
      var sub = vatIncluded ? "VAT included" : "Plus VAT: " + sar(round(fee * (1 + VAT))) + " with VAT at " + Math.round(VAT * 100) + "%";
      if (!vatIncluded) cite(DATA.money.vat_source);
      if (a.nationality === "international") { sub += " · about " + usd(fee); cite(DATA.money.usd_source); }
      r.figures.push({ label: "Estimated fee for the whole program", value: sar(fee), unit: "", sub: sub });
      if (r.saved) {
        r.after = para("You save " + sar(r.saved) + ", " + (Math.round(r.saved / base * 1000) / 10) + "% of the base fee.");
      }
      var steps = [];
      r.schedule = [];
      var pay = level.payment;
      if (group.discounts || sponsored) {
        cite(pay.application_fee.source);
        steps.push("<strong>When you apply:</strong> a processing fee of " + sar(pay.application_fee.with_vat) + " (" + sar(pay.application_fee.amount) + " plus VAT). " + esc(pay.application_fee.note));
        r.schedule.push({ when: "When you apply", amount: sar(pay.application_fee.with_vat), what: "Processing fee" });
        cite(pay.deposit.source);
        steps.push("<strong>Within two weeks of your approval letter:</strong> a deposit of " + sar(pay.deposit.amount) + ", which counts toward your fee and isn't refunded.");
        r.schedule.push({ when: "Within two weeks of approval", amount: sar(pay.deposit.amount), what: "Deposit, part of your fee" });
        var years = p.years && p.years.length > 1 ? Number(a.track) : (p.years ? p.years[0] : null);
        var plan = (pay.installments.schedules || []).filter(function (x) { return x.years === years; })[0];
        if (plan) {
          cite(pay.installments.source);
          var rest = fee - pay.deposit.amount, paid = 0;
          plan.shares.forEach(function (share, i) {
            var amt = i === plan.shares.length - 1 ? rest - paid : round(rest * share / 100);
            paid += amt;
            steps.push("<strong>" + esc(plan.when[i]) + ":</strong> " + sar(amt) + ", " + share + "% of what is left after the deposit.");
            r.schedule.push({ when: plan.when[i], amount: sar(amt), what: share + "% of the rest" });
          });
        } else {
          steps.push("The rest by semester. KFUPM publishes no schedule for this program's length: ask the program office.");
        }
      } else if (p.installments) {
        steps.push("<strong>" + esc(p.installments.when) + ":</strong> " + p.installments.count + " equal installments of " + sar(p.installments.amount) + (p.installments.vat === "excluded" ? " plus VAT" : "") + ".");
        r.schedule.push({ when: p.installments.when, amount: p.installments.count + " × " + sar(p.installments.amount), what: p.installments.vat === "excluded" ? "Plus VAT" : "" });
      } else if (p.fee && p.fee.per_year) {
        steps.push("<strong>Each year:</strong> " + sar(p.fee.per_year) + " plus VAT.");
        r.schedule.push({ when: "Each year", amount: sar(p.fee.per_year), what: "Plus VAT" });
      }
      if (steps.length) r.blocks.push({ title: "When You Pay", html: '<ol class="calc-list calc-list--steps">' + steps.map(function (s) { return "<li>" + s + "</li>"; }).join("") + "</ol>" });
      var know = [];
      if (group.discounts || sponsored) {
        if (level.intake) { cite(level.intake.source); know.push("These are the fees for the " + esc(level.intake.label) + " intake. " + esc(level.applications.label) + " applications: " + dateRange(level.applications.opens, level.applications.closes) + "."); }
        if (level.program_facts) { cite(level.program_facts.source); know.push(esc(level.program_facts.note)); }
      }
      if (r.saved) know.push("Each discount applies to what is left after the one before, and the total is rounded to the nearest riyal, as KFUPM's own calculator does.");
      if (group.note) know.push(esc(group.note));
      if (p.note) { cite(p.note_source); know.push(esc(p.note)); }
      if (p.length) know.push("Length: " + esc(p.length) + ". " + esc(p.delivery || "") + (p.delivery ? "." : ""));
      if (pay.refunds && (group.discounts || sponsored)) { cite(pay.refunds.source); know.push(esc(pay.refunds.text)); }
      if (know.length) r.blocks.push({ title: "Good to Know", html: list(know, true) });
      if (group.discounts || sponsored) r.blocks.push({ title: "Not Included", html: list(level.not_included.map(function (x) { cite(x.source); return x.text; })) });
      r.announce = "Estimated fee: " + sar(fee) + " for the whole program, " + (vatIncluded ? "VAT included." : "plus VAT.");
      return r;
    }

    function perSemester(level) {
      var a = state.answers;
      var r = { figures: [], lines: [], blocks: [], confirm: [] };
      r.office = office(level.confirm_with);
      var sch = level.scholarship;
      if (a.funding === "scholarship") {
        r.linesTitle = "What You Pay and Receive";
        cite(sch.covers_source);
        r.figures.push({ label: "Tuition with a KFUPM scholarship", value: "SAR 0", unit: "a semester", sub: "" });
        r.lines.push({ label: "Tuition", value: "SAR 0", note: "" });
        r.lines.push({ label: "Monthly stipend", value: value(sch.stipend), note: sch.stipend.note });
        r.blocks.push({ title: "What the Scholarship Covers", html: list(sch.covers) });
        var who = [esc(sch.who)];
        cite(sch.who_source);
        if (sch.international) { cite(sch.international_source); who.push(esc(sch.international)); }
        if (sch.direct_phd) who.push(esc(sch.direct_phd.note));
        r.blocks.push({ title: "Who Can Get It", html: list(who, true) });
        r.announce = "With a KFUPM scholarship you pay no tuition.";
        return r;
      }
      var key = a.track === "non-thesis" ? "non-thesis" : "thesis";
      var table = DATA.fee_tables[key];
      var stage = key === "non-thesis" ? "full" : (a.stage || "full");
      var reg = table.registration[a.nationality][stage];
      var credits = Number(a.credits);
      var hour = table.credit_hour.amount;
      var semester = reg + credits * hour;
      cite(table.registration.source); cite(table.credit_hour.source);
      var nonSaudi = a.nationality === "non-saudi";
      r.figures.push({ label: "Estimated fees for one semester", value: sar(semester), unit: "", sub: nonSaudi ? "About " + usd(semester) : "" });
      r.lines.push({ label: "Registration fee" + (stage === "reduced" ? ", reduced" : ""), value: sar(reg),
        note: key === "non-thesis" ? table.registration.full_when : (stage === "reduced" ? table.registration.reduced_when : table.registration.full_when) });
      r.lines.push({ label: credits + " credit hours × " + sar(hour), value: sar(credits * hour), note: "" });
      r.lines.push({ label: "One semester", value: sar(semester), total: true, note: "" });
      if (key === "thesis" && level.typical) {
        var t = level.typical, sum = 0;
        var rows = t.plan.map(function (s) {
          var rg = table.registration[a.nationality][s.registration];
          var f = rg + s.credits * hour;
          sum += f;
          return "<tr><th scope=\"row\">Semester " + s.semester + "</th><td>" + s.credits + "</td><td>" + num(rg) + "</td><td>" + num(f) + "</td></tr>";
        }).join("");
        if (t.totals && t.totals[a.nationality] !== sum && window.console) console.warn("tuition-calculator: the typical total differs from the data's check", sum, t.totals);
        cite(t.assumptions_source);
        r.blocks.push({ title: "A Typical Degree", html:
          para("About " + sar(sum) + " over " + WORDS[t.semesters] + " semesters and " + t.credit_hours + " credit hours. " + esc(t.example)) +
          '<div class="calc-table" role="region" aria-label="A typical degree, semester by semester" tabindex="0"><table><caption class="visually-hidden">A typical degree, semester by semester, in Saudi riyals</caption>' +
          '<thead><tr><th scope="col">Semester</th><th scope="col">Credit hours</th><th scope="col">Registration (SAR)</th><th scope="col">Fees (SAR)</th></tr></thead><tbody>' + rows +
          '</tbody><tfoot><tr><th scope="row">Total</th><td>' + t.credit_hours + "</td><td></td><td>" + num(sum) + "</td></tr></tfoot></table></div>" +
          '<p class="calc-small">Assuming: ' + t.assumptions.map(esc).join(" ") + "</p>" });
      }
      if (table.deadlines) { cite(table.deadlines_source); r.blocks.push({ title: "When You Pay", html: list(table.deadlines) }); }
      var know = (level.notes || []).map(function (n) { return n.text; });
      if (table.vat) know.push(table.vat);
      if (nonSaudi) know.push("US dollar figures are at SAR " + RATE + " to the dollar, for reference.");
      if (know.length) r.blocks.push({ title: "Good to Know", html: list(know) });
      r.blocks.push({ title: "Not Included", html: list(level.not_included.map(function (x) { return x.text; })) });
      r.announce = "Estimated fees for one semester: " + sar(semester) + ".";
      return r;
    }


    var SMALL_WORDS = { a: 1, an: 1, and: 1, at: 1, by: 1, for: 1, in: 1, of: 1, on: 1, or: 1, the: 1, to: 1, with: 1 };
    function titleCase(t) {
      return t.split(" ").map(function (w, i) { return i && SMALL_WORDS[w] ? w : w.charAt(0).toUpperCase() + w.slice(1); }).join(" ");
    }
    function para(html) { return '<p class="calc-small">' + html + "</p>"; }   // html: escaped by the caller
    function list(items, isHtml) {
      return '<ul class="calc-list">' + items.map(function (x) { return "<li>" + (isHtml ? x : esc(x)) + "</li>"; }).join("") + "</ul>";
    }
    var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    function day(iso) { var p = iso.split("-"); return Number(p[2]) + " " + MONTHS[Number(p[1]) - 1] + " " + p[0]; }
    function dateRange(a, b) { return '<time datetime="' + a + '">' + day(a) + '</time> to <time datetime="' + b + '">' + day(b) + "</time>"; }


    function setChoice(id) {
      if (state.choice === id) return;
      state.choice = id;
      state.answers = {};
      questions = id ? LEVELS[CHOICES[id].level].questions : [];
    }
    function question(id) { return questions.filter(function (q) { return q.id === id; })[0] || null; }

    function prune() {
      for (var pass = 0; pass < 3; pass++) {   // an answer dropped can hide a question after it
        var changed = false;
        questions.forEach(function (q) {
          var v = state.answers[q.id];
          if (v === undefined) return;
          var keep = shown(q);
          if (keep && q.options) {
            var o = q.options.filter(function (x) { return x.id === v; })[0];
            keep = Boolean(o) && optionShown(o);
          }
          if (!keep) { delete state.answers[q.id]; changed = true; }
        });
        if (!changed) break;
      }
    }

    function reset() { state.start = null; state.choice = null; state.answers = {}; state.at = "start"; questions = []; used = {}; }

    return {
      LEVELS: LEVELS, CHOICES: CHOICES, START: START, STARTS: STARTS, RATE: RATE, VAT: VAT, WORDS: WORDS,
      state: state, questions: function () { return questions; }, used: function () { return used; }, reset: reset,
      setChoice: setChoice, question: question, prune: prune, programs: programs, program: program, shortName: shortName,
      matches: matches, shown: shown, optionShown: optionShown, remaining: remaining, compute: compute,
      esc: esc, round: round, num: num, sar: sar, usd: usd, value: value, office: office, mail: mail,
      titleCase: titleCase, para: para, list: list, day: day, dateRange: dateRange
    };
  }

  window.TuitionEngine = TuitionEngine;
})();
