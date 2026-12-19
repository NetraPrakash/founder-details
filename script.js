const DATA_FILE = "dataset.csv";

/* Dot colors follow age: lighter for younger, deeper blue for older */
const COLORS = {
  "20s": "#d6e6ff",
  "30s": "#8dbcf7",
  "40s": "#4a8fe6",
  "50s": "#2a62c4",
  "Unknown": "#5b6b8f"
};

const GROUPS = [
  { key: "edu", label: "Highest Level of Education", field: "Highest educational level",
    values: ["High school", "Undergrad", "Post-grad"] },
  { key: "age", label: "Age when founding", field: "Approx. age at founding year",
    values: ["20s", "30s", "40s", "50s"] },
  { key: "exp", label: "Previous experience", field: "Previous experience",
    values: ["Early-Career Founder", "Industry Professional", "Corporate Executive", "Serial Founder"] }
];

const TYPICAL = { edu: ["Post-grad"], age: ["30s"], exp: ["Industry Professional"] };

const $ = (id) => document.getElementById(id);
const selected = { edu: new Set(), age: new Set(), exp: new Set() };
let founders = [];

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

/* One entry per founder; each cell lists values separated by semicolons */
function buildFounders(rows) {
  const head = rows[0].map((h) => h.trim());
  const col = (name) => head.indexOf(name);
  const out = [];
  const companies = new Set();
  for (const r of rows.slice(1)) {
    const company = r[col("Company Name")];
    const names = (r[col("Founder(s)")] || "").split(";").map((s) => s.trim()).filter(Boolean);
    companies.add(company);
    const lists = {};
    GROUPS.forEach((g) => { lists[g.key] = (r[col(g.field)] || "").split(";").map((s) => s.trim()); });
    names.forEach((name, i) => {
      const f = { name, company, sector: r[col("Sector")] };
      GROUPS.forEach((g) => {
        const v = lists[g.key][i];
        f[g.key] = g.values.includes(v) ? v : "Unknown";
      });
      out.push(f);
    });
  }
  return { out, companyCount: companies.size };
}

function matches(f) {
  return GROUPS.every((g) => selected[g.key].size === 0 || selected[g.key].has(f[g.key]));
}

function renderControls() {
  $("controls").innerHTML = "";
  GROUPS.forEach((g) => {
    const wrap = document.createElement("div");
    wrap.className = "group";
    wrap.innerHTML = `<h3>${g.label}</h3><div class="chips"></div>`;
    const chips = wrap.querySelector(".chips");
    g.values.forEach((v) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip" + (v === "Unknown" ? " muted" : "");
      b.dataset.group = g.key;
      b.dataset.value = v;
      b.setAttribute("aria-pressed", "false");
      if (g.key === "age") b.innerHTML = `<i class="swatch" style="background:${COLORS[v]}"></i>${v}`;
      else b.textContent = v;
      chips.appendChild(b);
    });
    $("controls").appendChild(wrap);
  });
  $("controls").addEventListener("click", (e) => {
    const b = e.target.closest(".chip");
    if (!b) return;
    const set = selected[b.dataset.group];
    set.has(b.dataset.value) ? set.delete(b.dataset.value) : set.add(b.dataset.value);
    update();
  });
}

function renderGrid() {
  const order = (g, v) => { const i = g.values.indexOf(v); return i === -1 ? 99 : i; };
  const [edu, age, exp] = [GROUPS[0], GROUPS[1], GROUPS[2]];
  /* Ascending age first, then education, then experience within each age */
  founders.sort((a, b) =>
    order(age, a.age) - order(age, b.age) ||
    order(edu, a.edu) - order(edu, b.edu) ||
    order(exp, a.exp) - order(exp, b.exp));
  const grid = $("grid");
  founders.forEach((f, i) => {
    const d = document.createElement("div");
    d.className = "dot on";
    d.style.setProperty("--c", COLORS[f.age]);
    d.dataset.i = i;
    grid.appendChild(d);
  });
}

function update() {
  document.querySelectorAll(".chip").forEach((b) =>
    b.setAttribute("aria-pressed", selected[b.dataset.group].has(b.dataset.value)));
  const dots = $("grid").children;
  let n = 0;
  founders.forEach((f, i) => {
    const hit = matches(f);
    if (hit) n++;
    dots[i].classList.toggle("on", hit);
    dots[i].classList.toggle("off", !hit);
  });
  const pct = founders.length ? (n / founders.length) * 100 : 0;
  $("matchCount").textContent = n;
  $("matchPct").textContent = `(${pct.toFixed(pct < 10 && n ? 1 : 0)}%)`;
  $("meterFill").style.width = pct + "%";
  const parts = GROUPS.map((g) => [...selected[g.key]].join(" or ")).filter(Boolean);
  $("summary").textContent = parts.length
    ? parts.join(", ")
    : "No filters yet, so every founder is lit.";
}

function setSelection(map) {
  GROUPS.forEach((g) => { selected[g.key] = new Set(map ? map[g.key] || [] : []); });
  update();
}

function setupTooltip() {
  const tip = $("tip");
  const grid = $("grid");
  grid.addEventListener("mousemove", (e) => {
    const d = e.target.closest(".dot");
    if (!d || d.classList.contains("off")) { tip.hidden = true; return; }
    const f = founders[d.dataset.i];
    tip.innerHTML = `<strong>${f.name}</strong>${f.company}<br><span>${f.sector}</span><br><span>${f.edu}, ${f.age}, ${f.exp}</span>`;
    tip.hidden = false;
    const x = Math.min(e.clientX + 16, window.innerWidth - tip.offsetWidth - 8);
    const y = e.clientY + 18 + tip.offsetHeight > window.innerHeight ? e.clientY - tip.offsetHeight - 14 : e.clientY + 18;
    tip.style.left = x + "px";
    tip.style.top = y + "px";
  });
  grid.addEventListener("mouseleave", () => { tip.hidden = true; });
}

async function init() {
  try {
    const res = await fetch(DATA_FILE);
    if (!res.ok) throw new Error(res.status);
    const { out, companyCount } = buildFounders(parseCSV(await res.text()));
    founders = out;
    $("stats").innerHTML =
      `<div><dd>${companyCount}</dd><dt>US companies which reached $1B</dt></div>` +
      `<div><dd>${founders.length}</dd><dt>founders profiled</dt></div>`;
    $("totalCount").textContent = founders.length;
    renderControls();
    renderGrid();
    setupTooltip();
    $("typicalBtn").addEventListener("click", () => setSelection(TYPICAL));
    $("resetBtn").addEventListener("click", () => setSelection(null));
    update();
  } catch (err) {
    $("summary").textContent = "Could not load dataset.csv. If you opened index.html as a file, run a local server or view the GitHub Pages site instead.";
    console.error(err);
  }
}

init();
