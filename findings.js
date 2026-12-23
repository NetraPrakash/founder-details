const DATA_FILE = "dataset.csv";

const AGES = ["20s", "30s", "40s", "50s"];
const EDUS = ["High school", "Undergrad", "Post-grad"];
const EXPS = ["Industry Professional", "Serial Founder", "Corporate Executive", "Early-Career Founder"];
const AGE_COLORS = { "20s": "#d6e6ff", "30s": "#8dbcf7", "40s": "#4a8fe6", "50s": "#2a62c4" };
const EXP_COLORS = { "Serial Founder": "#d6e6ff", "Corporate Executive": "#8dbcf7", "Industry Professional": "#4a8fe6", "Early-Career Founder": "#2a62c4" };
const SECTOR_COLORS = {
  "AI & Software": "#4f9dff", "Healthcare & Biotechnology": "#3ddc97", "Financial Services & Insurance": "#f4c95d",
  "Consumer & Commerce": "#ff8fab", "Industrials & Robotics": "#ff9f5a", "Aerospace, Defense & Government": "#b69cff",
  "Media, Creator & Sports": "#ff6b6b", "Energy & Climate": "#9be564", "Transportation & Mobility": "#35d0e0",
  "Real Estate & Construction": "#d9c2a0"
};
const sectorColor = (s) => SECTOR_COLORS[s] || "#92a3c6";

/* Small CSV parser that handles quoted fields */
function parseCSV(text) {
  text = text.replace(/^\uFEFF/, "");
  const rows = [];
  let row = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false; }
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.length > 1 || row[0] !== "") rows.push(row);
      row = [];
    } else field += c;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  return rows;
}

/* Companies, each with a team of founders */
function load(rows) {
  const head = rows[0].map((h) => h.trim());
  const col = (n) => head.indexOf(n);
  const founders = [], companies = [];
  for (const r of rows.slice(1)) {
    const company = r[col("Company Name")];
    if (!company) continue;
    const names = (r[col("Founder(s)")] || "").split(";").map((s) => s.trim()).filter(Boolean);
    if (!names.length) continue;
    const list = (c) => (r[col(c)] || "").split(";").map((s) => s.trim());
    const edu = list("Highest educational level"), age = list("Approx. age at founding year"), exp = list("Previous experience");
    const sector = r[col("Sector")], state = r[col("State")];
    const team = names.map((name, i) => {
      const f = { id: founders.length, name, company, sector, state, edu: edu[i] || "Unknown", age: age[i] || "Unknown", exp: exp[i] || "Unknown" };
      founders.push(f);
      return f;
    });
    companies.push({ name: company, sector, state, team });
  }
  return { founders, companies };
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const count = (arr, key, vals) => vals.map((v) => ({ label: v, value: arr.filter((f) => f[key] === v).length }));
const mode = (list, key) => {
  const c = {};
  list.forEach((f) => { const v = f[key]; if (v && v !== "Unknown") c[v] = (c[v] || 0) + 1; });
  return Object.entries(c).sort((a, b) => b[1] - a[1])[0] || ["n/a", 0];
};

/* One bar split into segments, with a legend */
function stack(items, total) {
  return `<div class="stackbar">` +
    items.filter((it) => it.value > 0).map((it, i) => `<span style="--w:${(it.value / total) * 100}%;--c:${it.color};--i:${i}"></span>`).join("") +
    `</div><div class="stacklegend">` +
    items.map((it) => `<span><i class="swatch" style="background:${it.color}"></i>${esc(it.label)} <b>${it.value} (${pct(it.value, total)}%)</b></span>`).join("") +
    `</div>`;
}
function grow(box) {
  const spans = [...box.querySelectorAll(".stackbar span")];
  spans.forEach((s) => { s.style.width = "0"; });
  void box.offsetWidth;
  spans.forEach((s) => { s.style.width = ""; });
}

/* Tooltip shared by the interactive visuals */
function tooltip(root, selector, html) {
  const tip = document.getElementById("tip");
  root.addEventListener("mousemove", (e) => {
    const t = e.target.closest(selector);
    const h = t && !t.classList.contains("dim") ? html(t) : null;
    if (!h) { tip.hidden = true; return; }
    tip.innerHTML = h;
    tip.hidden = false;
    const x = Math.min(e.clientX + 16, window.innerWidth - tip.offsetWidth - 8);
    const y = e.clientY + 18 + tip.offsetHeight > window.innerHeight ? e.clientY - tip.offsetHeight - 14 : e.clientY + 18;
    tip.style.left = x + "px";
    tip.style.top = y + "px";
  });
  root.addEventListener("mouseleave", () => { tip.hidden = true; });
}
const founderTip = (f) => `<strong>${esc(f.name)}</strong>${esc(f.company)}<br><span>${esc(f.sector)}</span><br><span>${esc(f.edu)}, ${esc(f.age)}, ${esc(f.exp)}</span>`;

/* Dot chart: one column of dots per group; click a group's label to isolate it */
function unitChart(list, key, groups, colors) {
  return `<div class="ugroups">` + groups.map((g) => {
    const items = list.filter((f) => f[key] === g);
    return `<div class="ugroup"><div class="ugrid">` +
      items.map((f) => `<i class="udot" data-id="${f.id}" data-g="${esc(g)}" style="--c:${colors[g]}"></i>`).join("") +
      `</div><button type="button" class="ulabel" data-g="${esc(g)}" aria-pressed="false">${esc(g)} <b>${items.length}</b></button></div>`;
  }).join("") + `</div><p class="uread" aria-live="polite"></p>`;
}
function wireUnits(root, F, list, key, hint, describe) {
  const read = root.querySelector(".uread");
  let sel = null;
  const apply = () => {
    root.querySelectorAll(".udot").forEach((d) => d.classList.toggle("dim", sel !== null && d.dataset.g !== sel));
    root.querySelectorAll(".ulabel").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.g === sel)));
    read.textContent = sel === null ? hint : describe(sel, list.filter((f) => f[key] === sel));
  };
  root.addEventListener("click", (e) => {
    const b = e.target.closest(".ulabel");
    if (!b) return;
    sel = sel === b.dataset.g ? null : b.dataset.g;
    apply();
  });
  tooltip(root, ".udot", (el) => founderTip(F[el.dataset.id]));
  apply();
}

function buildFindings(d) {
  const F = d.founders, C = d.companies, N = C.length;
  const out = [];

  /* 1. Age */
  const ageList = F.filter((f) => AGES.includes(f.age)), ageKnown = ageList.length;
  const a20 = ageList.filter((f) => f.age === "20s").length, a30 = ageList.filter((f) => f.age === "30s").length;
  out.push({
    big: pct(a30, ageKnown) + "%",
    bigLabel: "of founders were in their 30s when they started",
    title: "The 30s are the sweet spot.",
    text: `${a30} of the ${ageKnown} founders with a known age started their company in their 30s, against ${a20} in their 20s. Founders in their 30s outnumber those in their 20s by about ${(a30 / a20).toFixed(1)} to 1.`,
    viz: unitChart(ageList, "age", AGES, AGE_COLORS),
    wire: (root) => wireUnits(root, F, ageList, "age", "Every dot is a founder. Click an age group to see who is in it, or hover a dot.",
      (g, items) => `${g}: ${items.length} founders, ${pct(items.length, ageKnown)}% of those with a known age. Most common education: ${mode(items, "edu")[0]}. Most common industry: ${mode(items, "sector")[0]}.`)
  });

  /* 2. Education, by industry */
  const eduList = F.filter((f) => EDUS.includes(f.edu));
  const sectors = Object.entries(eduList.reduce((m, f) => (m[f.sector] = (m[f.sector] || 0) + 1, m), {})).sort((a, b) => b[1] - a[1]).map((x) => x[0]);
  const allPost = pct(eduList.filter((f) => f.edu === "Post-grad").length, eduList.length);
  out.push({
    big: allPost + "%",
    bigLabel: "hold a postgraduate degree",
    title: "Most hold an advanced degree.",
    text: `${eduList.filter((f) => f.edu === "Post-grad").length} of the ${eduList.length} founders with a known education level have a postgraduate degree as their highest. Only ${eduList.filter((f) => f.edu === "High school").length} stopped at high school. Pick an industry to see if it holds there too.`,
    viz: `<div class="chips">` + ["All industries", ...sectors].map((s, i) => `<button type="button" class="chip" data-s="${esc(s)}" aria-pressed="${i === 0}">${esc(s)}</button>`).join("") +
      `</div><div class="estack"></div><p class="uread" aria-live="polite"></p>`,
    wire: (root) => {
      const bar = root.querySelector(".estack"), read = root.querySelector(".uread");
      const show = (s) => {
        const list = eduList.filter((f) => s === "All industries" || f.sector === s);
        const c = count(list, "edu", EDUS), n = list.length, post = c[2].value;
        bar.innerHTML = stack([
          { label: "Post-grad", value: post, color: "#8dbcf7" },
          { label: "Undergrad", value: c[1].value, color: "#4a8fe6" },
          { label: "High school", value: c[0].value, color: "#2a62c4" }
        ], n);
        grow(bar);
        read.textContent = `${s}: ${post} of ${n} founders with a known education level hold a postgraduate degree (${pct(post, n)}%).` +
          (s === "All industries" ? "" : ` Across all industries it is ${allPost}%.`) + (n < 15 ? " This is a small group, so treat it lightly." : "");
      };
      root.addEventListener("click", (e) => {
        const b = e.target.closest(".chip");
        if (!b) return;
        root.querySelectorAll(".chip").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        show(b.dataset.s);
      });
      show("All industries");
    }
  });

  /* 3. Experience */
  const ind = F.filter((f) => f.exp === "Industry Professional").length, ser = F.filter((f) => f.exp === "Serial Founder").length;
  const early = F.filter((f) => f.exp === "Early-Career Founder").length;
  const expList = F.filter((f) => EXPS.includes(f.exp));
  out.push({
    big: pct(ind + ser, expList.length) + "%",
    bigLabel: "were industry professionals or had founded a company before",
    title: "Experience beats youth.",
    text: `${ind} founders came from industry roles and ${ser} had started a company before. Only ${early} were early-career founders.`,
    viz: unitChart(expList, "exp", EXPS, EXP_COLORS),
    wire: (root) => wireUnits(root, F, expList, "exp", "Every dot is a founder. Click a background to see who is in it, or hover a dot.",
      (g, items) => `${g}: ${items.length} founders, ${pct(items.length, expList.length)}% of all ${expList.length}. Most common age: ${mode(items, "age")[0]}. Most common industry: ${mode(items, "sector")[0]}.`)
  });

  /* 4. Geography, with the industry mix of each place */
  const byState = {};
  C.forEach((c) => { byState[c.state] = (byState[c.state] || 0) + 1; });
  const states = Object.entries(byState).sort((a, b) => b[1] - a[1]);
  const top = states.slice(0, 4), topNames = top.map((x) => x[0]);
  const rest = N - top.reduce((s, x) => s + x[1], 0);
  const geo = top.map(([label, value]) => ({ label, value })).concat(rest > 0 ? [{ label: "All other states", value: rest }] : []);
  const gmax = Math.max(...geo.map((g) => g.value));
  out.push({
    big: pct(top[0][1], N) + "%",
    bigLabel: `of unicorns are based in ${top[0][0]}`,
    title: `${top[0][0]} is the center of gravity.`,
    text: `${top[0][1]} of the ${N} companies are based in ${top[0][0]}. ${top[1][0]} is next with ${top[1][1]}. Click a place to see which industries it is built on.`,
    viz: geo.map((g, i) => `<button type="button" class="vrow" data-s="${esc(g.label)}" aria-pressed="${i === 0}"><span class="vlabel">${esc(g.label)}</span>` +
      `<span class="vtrack"><i class="vfill" style="--w:${(g.value / gmax) * 100}%;--c:#4a8fe6;--i:${i}"></i></span>` +
      `<span class="vval">${g.value} (${pct(g.value, N)}%)</span></button>`).join("") +
      `<div class="gstack"></div><p class="uread" aria-live="polite"></p>`,
    wire: (root) => {
      const bar = root.querySelector(".gstack"), read = root.querySelector(".uread");
      const show = (label) => {
        const list = C.filter((c) => (label === "All other states" ? !topNames.includes(c.state) : c.state === label));
        const bySector = Object.entries(list.reduce((m, c) => (m[c.sector] = (m[c.sector] || 0) + 1, m), {})).sort((a, b) => b[1] - a[1]);
        bar.innerHTML = stack(bySector.map(([s, v]) => ({ label: s, value: v, color: sectorColor(s) })), list.length);
        grow(bar);
        read.textContent = `${label}: ${list.length} companies. Biggest industry: ${bySector[0][0]} (${bySector[0][1]}).`;
      };
      root.addEventListener("click", (e) => {
        const b = e.target.closest(".vrow");
        if (!b) return;
        root.querySelectorAll(".vrow").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        show(b.dataset.s);
      });
      show(geo[0].label);
    }
  });

  return out;
}

/* ---- page ---- */
function render(findings) {
  const story = document.getElementById("story");
  story.innerHTML = findings.map((f, i) =>
    `<section class="finding"><div class="wrap fgrid">` +
    `<div class="fnum"><span class="idx">0${i + 1}</span><strong class="big">${esc(f.big)}</strong><span class="biglabel">${esc(f.bigLabel)}</span></div>` +
    `<div class="fbody"><h2>${esc(f.title)}</h2><p>${esc(f.text)}</p><div class="viz">${f.viz}</div></div>` +
    `</div></section>`).join("");
  const secs = [...story.querySelectorAll(".finding")];
  findings.forEach((f, i) => f.wire && f.wire(secs[i].querySelector(".viz")));
  if (!("IntersectionObserver" in window)) { secs.forEach((s) => s.classList.add("in")); return; }
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
  }), { threshold: 0.2, rootMargin: "0px 0px -10% 0px" });
  secs.forEach((s) => io.observe(s));
}

async function init() {
  try {
    const res = await fetch(DATA_FILE);
    if (!res.ok) throw new Error(res.status);
    render(buildFindings(load(parseCSV(await res.text()))));
  } catch (err) {
    document.getElementById("story").innerHTML = `<div class="wrap"><p class="summary">Could not load dataset.csv. View the GitHub Pages site instead of opening the file directly.</p></div>`;
    console.error(err);
  }
}

if (typeof document !== "undefined" && document.getElementById("story")) init();
