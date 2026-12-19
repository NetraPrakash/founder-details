const DATA_FILE = "dataset.csv";
const US_FILE = "https://cdn.jsdelivr.net/npm/us-atlas@3.0.1/states-albers-10m.json";

const SECTOR_COLORS = {
  "AI & Software": "#4f9dff",
  "Healthcare & Biotechnology": "#3ddc97",
  "Financial Services & Insurance": "#f4c95d",
  "Consumer & Commerce": "#ff8fab",
  "Industrials & Robotics": "#ff9f5a",
  "Aerospace, Defense & Government": "#b69cff",
  "Media, Creator & Sports": "#ff6b6b",
  "Energy & Climate": "#9be564",
  "Transportation & Mobility": "#35d0e0",
  "Real Estate & Construction": "#d9c2a0"
};
const FALLBACK = "#92a3c6";
const colorOf = (s) => SECTOR_COLORS[s] || FALLBACK;

const W = 975, H = 610, R = 4.2, SPACING = 10;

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

function readCompanies(rows) {
  const head = rows[0].map((h) => h.trim());
  const col = (n) => head.indexOf(n);
  return rows.slice(1).map((r) => ({
    name: r[col("Company Name")],
    date: r[col("Unicorn Date")],
    sector: r[col("Sector")],
    state: r[col("State")],
    founders: (r[col("Founder(s)")] || "").split(";").map((s) => s.trim()).filter(Boolean).join(", ")
  })).filter((c) => c.name);
}

/* Give each company an (x, y) spot inside its state, packed around the state's center */
function placeDots(features, companies, d3) {
  const byState = d3.group(companies, (c) => c.state);
  const order = d3.groupSort(companies, (v) => -v.length, (c) => c.sector);
  const placed = [];
  const dy = SPACING * Math.sqrt(3) / 2;

  features.forEach((feat) => {
    const list = byState.get(feat.properties.name);
    if (!list) return;
    const polys = feat.geometry.type === "Polygon" ? [feat.geometry.coordinates] : feat.geometry.coordinates;
    const ring = polys.map((p) => p[0]).sort((a, b) => Math.abs(d3.polygonArea(b)) - Math.abs(d3.polygonArea(a)))[0];
    const [cx, cy] = d3.polygonCentroid(ring);
    const fits = (x, y) => [[0, 0], [R, 0], [-R, 0], [0, R], [0, -R]].every(([a, b]) => d3.polygonContains(ring, [x + a, y + b]));

    const grid = (x0, x1, y0, y1) => {
      const pts = [];
      for (let y = y0, r = 0; y <= y1; y += dy, r++)
        for (let x = x0 + (r % 2 ? SPACING / 2 : 0); x <= x1; x += SPACING) pts.push([x, y]);
      return pts;
    };
    const dist = (p) => Math.hypot(p[0] - cx, p[1] - cy);
    const xs = d3.extent(ring, (d) => d[0]), ys = d3.extent(ring, (d) => d[1]);
    let pts = grid(xs[0], xs[1], ys[0], ys[1]).filter((p) => fits(p[0], p[1])).sort((a, b) => dist(a) - dist(b));
    if (pts.length < list.length) {
      /* Tiny states: spill just past the border, nearest to the center first */
      const extra = grid(cx - 60, cx + 60, cy - 60, cy + 60)
        .filter((p) => pts.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) >= SPACING * 0.9))
        .sort((a, b) => dist(a) - dist(b));
      pts = pts.concat(extra);
    }
    pts = pts.slice(0, list.length).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    const sorted = list.slice().sort((a, b) => order.indexOf(a.sector) - order.indexOf(b.sector) || a.name.localeCompare(b.name));
    sorted.forEach((c, i) => placed.push({ ...c, x: pts[i][0], y: pts[i][1] }));
  });
  return placed;
}

/* ---- page ---- */
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const fmtDate = (d) => new Date(d + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
let active = null;

function showTip(e, d) {
  const tip = document.getElementById("tip");
  tip.innerHTML = `<strong>${esc(d.name)}</strong><span>${esc(d.sector)}</span><br>${esc(d.state)}, unicorn since ${fmtDate(d.date)}<br><span>${esc(d.founders)}</span>`;
  tip.hidden = false;
  const x = Math.min(e.clientX + 16, window.innerWidth - tip.offsetWidth - 8);
  const y = e.clientY + 18 + tip.offsetHeight > window.innerHeight ? e.clientY - tip.offsetHeight - 14 : e.clientY + 18;
  tip.style.left = x + "px";
  tip.style.top = y + "px";
}
const hideTip = () => { document.getElementById("tip").hidden = true; };

function applyFilter(total) {
  const off = (d) => active && d.sector !== active;
  d3.selectAll(".mdot, .intl-item").classed("off", off);
  d3.selectAll(".legend-item").attr("aria-pressed", function () { return this.dataset.sector === active; });
  const n = active ? d3.selectAll(".legend-item").filter(function () { return this.dataset.sector === active; }).datum().count : total;
  document.getElementById("summary").textContent = active ? `${n} ${active} companies. Click it again to show everything.` : `All ${total} companies. Click an industry to isolate it.`;
}

async function init() {
  try {
    const [csv, us] = await Promise.all([
      fetch(DATA_FILE).then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); }),
      fetch(US_FILE).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    ]);
    const companies = readCompanies(parseCSV(csv));
    const features = topojson.feature(us, us.objects.states).features;
    const stateNames = new Set(features.map((f) => f.properties.name));
    const onMap = companies.filter((c) => stateNames.has(c.state));
    const intl = companies.filter((c) => !stateNames.has(c.state));
    const placed = placeDots(features, onMap, d3);
    const total = companies.length;

    const svg = d3.select("#map").attr("viewBox", `0 0 ${W} ${H}`);
    const path = d3.geoPath();
    svg.append("g").selectAll("path").data(features).join("path").attr("class", "state").attr("d", path);
    svg.append("path").attr("class", "borders").attr("d", path(topojson.mesh(us, us.objects.states, (a, b) => a !== b)));

    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dots = svg.append("g").selectAll("circle").data(placed).join("circle")
      .attr("class", "mdot").attr("cx", (d) => d.x).attr("cy", (d) => d.y)
      .attr("fill", (d) => colorOf(d.sector)).attr("r", calm ? R : 0)
      .on("mousemove", (e, d) => { if (!active || d.sector === active) showTip(e, d); })
      .on("mouseleave", hideTip);
    if (!calm) dots.transition().delay((d, i) => 300 + i * 6).duration(450).attr("r", R);

    const counts = d3.rollups(companies, (v) => v.length, (c) => c.sector).sort((a, b) => b[1] - a[1]);
    d3.select("#legend").selectAll("button").data(counts.map(([sector, count]) => ({ sector, count }))).join("button")
      .attr("class", "legend-item").attr("type", "button").attr("aria-pressed", "false")
      .attr("data-sector", (d) => d.sector)
      .html((d) => `<i class="swatch" style="background:${colorOf(d.sector)}"></i><span>${esc(d.sector)}</span><b>${d.count}</b>`)
      .on("click", (e, d) => { active = active === d.sector ? null : d.sector; applyFilter(total); });

    if (intl.length) {
      document.getElementById("intlBox").hidden = false;
      document.getElementById("intlCount").textContent = intl.length;
      d3.select("#intlList").selectAll("li").data(intl).join("li").attr("class", "intl-item")
        .html((d) => `<i class="swatch" style="background:${colorOf(d.sector)}"></i>${esc(d.name)}`)
        .on("mousemove", (e, d) => { if (!active || d.sector === active) showTip(e, d); })
        .on("mouseleave", hideTip);
    }
    applyFilter(total);
  } catch (err) {
    document.getElementById("summary").textContent = "Could not load the map data. If you opened map.html as a file, view the GitHub Pages site instead.";
    console.error(err);
  }
}

if (typeof document !== "undefined" && document.getElementById("map")) init();
