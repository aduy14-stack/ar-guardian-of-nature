// Medan nyata dari OpenStreetMap (gedung, air, jalan, pagar, taman).
// Dipakai untuk menggambar peta dan menaruh misi hanya di tempat terbuka
// yang bisa dicapai pemain tanpa menembus tembok, gedung, air, atau jalan raya.
// Data © kontributor OpenStreetMap, lisensi ODbL (openstreetmap.org/copyright).

export const ATTR = '© kontributor OpenStreetMap';
const CACHE_KEY = 'agn_medan_v1';
const SNAP = 0.002;          // kotak yang dikirim dibulatkan ke ±220 m (bukan titik tepat pemain)
const MARGIN = 70;           // meter di luar area bermain (agar peta di sekitar tetap tergambar)
const ENDPOINT = 'https://overpass-api.de/api/interpreter';

// ---------- Kotak area & cache ----------
export function bboxFor(base, R) {
  const dLat = (R + MARGIN) / 110540, dLon = (R + MARGIN) / (111320 * Math.cos(base.lat * Math.PI / 180));
  const fl = (v) => Math.floor(v / SNAP) * SNAP, cl = (v) => Math.ceil(v / SNAP) * SNAP, f = (v) => +v.toFixed(3);
  return { s: f(fl(base.lat - dLat)), w: f(fl(base.lon - dLon)), n: f(cl(base.lat + dLat)), e: f(cl(base.lon + dLon)) };
}
const covers = (a, b) => a.s <= b.s && a.w <= b.w && a.n >= b.n && a.e >= b.e;

export function cached(base, R) {
  try {
    const c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
    if (c && c.bbox && covers(c.bbox, bboxFor(base, R)) && Date.now() - c.t < 60 * 864e5) return c;
  } catch (e) {}
  return null;
}

function query(b) {
  const bb = `(${b.s},${b.w},${b.n},${b.e})`;
  return `[out:json][timeout:25];(
way["building"]${bb};relation["building"]${bb};
way["natural"~"^(water|wood|scrub|grassland|wetland)$"]${bb};relation["natural"="water"]${bb};
way["waterway"]${bb};way["landuse"~"^(reservoir|basin|grass|meadow|recreation_ground|village_green|forest|orchard)$"]${bb};
way["leisure"~"^(park|garden|pitch|playground|schoolyard|sports_centre|swimming_pool)$"]${bb};
way["amenity"~"^(school|parking|place_of_worship)$"]${bb};
way["highway"]${bb};
way["barrier"~"^(wall|fence|hedge|retaining_wall|city_wall|guard_rail)$"]${bb};
);out geom;`;
}

// Ambil dari server (hanya bila guru/pemain mengizinkan). Mengembalikan objek cache.
export async function fetchOSM(base, R, timeoutMs = 30000) {
  const bbox = bboxFor(base, R);
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), timeoutMs);
  try {
    const r = await fetch(ENDPOINT, {
      method: 'POST', signal: ac.signal,
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'data=' + encodeURIComponent(query(bbox)),
    });
    if (!r.ok) throw new Error('Server peta menjawab ' + r.status);
    const js = await r.json();
    const feats = parse(js);
    const c = { bbox, t: Date.now(), feats };
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(c)); } catch (e) {}
    return c;
  } finally { clearTimeout(timer); }
}

// ---------- Mengolah data OSM ----------
const CAR_W = { motorway: 14, trunk: 12, primary: 11, secondary: 10, tertiary: 8, unclassified: 6, residential: 6, living_street: 5, service: 4, road: 6,
  motorway_link: 7, trunk_link: 7, primary_link: 7, secondary_link: 7, tertiary_link: 6 };
const BIG_ROAD = /^(motorway|trunk|primary|secondary|tertiary)(_link)?$/;
const PATHS = /^(footway|path|pedestrian|cycleway|track|bridleway|corridor)$/;
const WATER_W = { river: 8, canal: 5, stream: 2.5, drain: 1.5, ditch: 1.5 };
const rd = (v) => Math.round(v * 1e6) / 1e6;

function kindOf(t) {
  if (!t) return null;
  if (t.building && t.building !== 'no') return { k: 'building', area: true };
  if (t.natural === 'water' || t.landuse === 'reservoir' || t.landuse === 'basin' || t.waterway === 'riverbank' || t.leisure === 'swimming_pool' || t.natural === 'wetland') return { k: 'water', area: true };
  if (t.waterway && WATER_W[t.waterway]) return { k: 'waterline', w: WATER_W[t.waterway] };
  if (t.barrier) return { k: 'barrier', w: t.barrier === 'hedge' ? 1.2 : 0.6 };
  if (t.highway) {
    if (t.area === 'yes' && t.highway === 'pedestrian') return { k: 'plaza', area: true };
    if (CAR_W[t.highway]) return { k: 'road', w: CAR_W[t.highway], big: BIG_ROAD.test(t.highway) };
    if (t.highway === 'steps') return { k: 'steps', w: 2 };
    if (PATHS.test(t.highway)) return { k: 'path', w: t.highway === 'track' ? 3 : 2 };
    return null;
  }
  if (t.amenity === 'parking') return { k: 'parking', area: true };
  if (t.leisure === 'pitch') return { k: 'pitch', area: true };
  if (t.leisure === 'playground') return { k: 'park', area: true };
  if (t.leisure === 'schoolyard' || t.amenity === 'school') return { k: 'school', area: true };
  if (t.leisure || t.landuse || t.natural) return { k: (t.natural === 'wood' || t.landuse === 'forest' || t.landuse === 'orchard') ? 'wood' : 'park', area: true };
  if (t.amenity === 'place_of_worship') return { k: 'school', area: true };
  return null;
}

function parse(js) {
  const out = [];
  for (const el of js.elements || []) {
    const kd = kindOf(el.tags);
    if (!kd) continue;
    if (el.type === 'way' && el.geometry) {
      const pts = el.geometry.filter(Boolean).map(g => [rd(g.lat), rd(g.lon)]);
      if (pts.length < 2) continue;
      const closed = pts.length > 3 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1];
      if (kd.area && !closed) { if (kd.k === 'building') continue; else continue; }
      out.push({ ...kd, rings: [pts], holes: [] });
    } else if (el.type === 'relation' && el.members) {
      const outer = [], inner = [];
      for (const m of el.members) {
        if (m.type !== 'way' || !m.geometry) continue;
        const pts = m.geometry.filter(Boolean).map(g => [rd(g.lat), rd(g.lon)]);
        if (pts.length > 2) (m.role === 'inner' ? inner : outer).push(pts);
      }
      if (outer.length && kd.area) out.push({ ...kd, rings: outer, holes: inner });
    }
  }
  return out;
}

// Ubah ke meter lokal (x = timur, y = utara) relatif ke Pos
export function toLocalFeats(feats, base) {
  const kx = Math.cos(base.lat * Math.PI / 180) * 111320, ky = 110540;
  const cv = (r) => r.map(([la, lo]) => ({ x: (lo - base.lon) * kx, y: (la - base.lat) * ky }));
  return feats.map(f => ({ ...f, rings: f.rings.map(cv), holes: (f.holes || []).map(cv) }));
}

// ---------- Kisi jalan (1 sel = 1 m) ----------
export const BLOCK = 1, NOSPAWN = 2, PREF = 4;
function inPoly(x, y, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
}
function segDist(px, py, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy;
  let t = L ? ((px - a.x) * dx + (py - a.y) * dy) / L : 0; t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - a.x - t * dx, py - a.y - t * dy);
}

export function buildGrid(local, R) {
  const c = 1, half = Math.ceil(R + 6), n = half * 2 + 1;
  const flags = new Uint8Array(n * n);
  const cx = (i) => (i - half) * c, idx = (i, j) => j * n + i;
  const toI = (x) => Math.round(x / c) + half;
  const counts = { building: 0, water: 0, road: 0, path: 0, barrier: 0 };
  const eachCellIn = (minx, miny, maxx, maxy, fn) => {
    const i0 = Math.max(0, toI(minx)), i1 = Math.min(n - 1, toI(maxx)), j0 = Math.max(0, toI(miny)), j1 = Math.min(n - 1, toI(maxy));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) fn(i, j, cx(i), cx(j));
  };
  const area = (f, flag) => {
    for (const ring of f.rings) {
      let minx = 1e9, miny = 1e9, maxx = -1e9, maxy = -1e9;
      for (const p of ring) { minx = Math.min(minx, p.x); maxx = Math.max(maxx, p.x); miny = Math.min(miny, p.y); maxy = Math.max(maxy, p.y); }
      if (maxx < -half || minx > half || maxy < -half || miny > half) continue;
      eachCellIn(minx, miny, maxx, maxy, (i, j, x, y) => {
        if (inPoly(x, y, ring) && !f.holes.some(h => inPoly(x, y, h))) flags[idx(i, j)] |= flag;
      });
      // tepi tipis tetap tertutup walau sel tidak tepat di dalam
      if (flag & BLOCK) line({ rings: [ring], w: 0.2 }, flag);
    }
  };
  function line(f, flag) {
    const r = f.w / 2 + c * 0.5;
    for (const ring of f.rings) for (let k = 0; k < ring.length - 1; k++) {
      const a = ring[k], b = ring[k + 1];
      eachCellIn(Math.min(a.x, b.x) - r, Math.min(a.y, b.y) - r, Math.max(a.x, b.x) + r, Math.max(a.y, b.y) + r, (i, j, x, y) => {
        if (segDist(x, y, a, b) <= r) flags[idx(i, j)] |= flag;
      });
    }
  }
  // urutan: area lunak dulu, lalu penghalang
  for (const f of local) if (f.k === 'park' || f.k === 'school' || f.k === 'pitch' || f.k === 'plaza') area(f, PREF);
  for (const f of local) if (f.k === 'wood') area(f, NOSPAWN);
  for (const f of local) if (f.k === 'parking') area(f, NOSPAWN);
  for (const f of local) if (f.k === 'path') { line(f, PREF); counts.path++; }
  for (const f of local) if (f.k === 'steps') line(f, NOSPAWN);
  for (const f of local) if (f.k === 'road') { line(f, f.big ? BLOCK | NOSPAWN : NOSPAWN); counts.road++; }
  for (const f of local) if (f.k === 'building') { area(f, BLOCK | NOSPAWN); counts.building++; }
  for (const f of local) if (f.k === 'water') { area(f, BLOCK | NOSPAWN); counts.water++; }
  for (const f of local) if (f.k === 'waterline') { line(f, BLOCK | NOSPAWN); counts.water++; }
  for (const f of local) if (f.k === 'barrier') { line(f, BLOCK | NOSPAWN); counts.barrier++; }
  // di luar area bermain tidak boleh dilewati
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (Math.hypot(cx(i), cx(j)) > R) flags[idx(i, j)] |= BLOCK | NOSPAWN;
  // jarak aman ke penghalang/jalan (meter, kira-kira)
  const clr = new Uint8Array(n * n).fill(255), q = [];
  for (let k = 0; k < n * n; k++) if (flags[k] & (BLOCK | NOSPAWN)) { clr[k] = 0; q.push(k); }
  for (let h = 0; h < q.length; h++) {
    const k = q[h], i = k % n, j = (k / n) | 0;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= n || b >= n) continue;
      const kk = b * n + a; if (clr[kk] > clr[k] + 1) { clr[kk] = clr[k] + 1; q.push(kk); }
    }
  }
  return { n, half, c, R, flags, clr, counts, reach: null, reachFrom: -1 };
}

const cellOf = (g, p) => {
  const i = Math.round(p.x / g.c) + g.half, j = Math.round(p.y / g.c) + g.half;
  return (i < 0 || j < 0 || i >= g.n || j >= g.n) ? -1 : j * g.n + i;
};
const cellPt = (g, k) => ({ x: (k % g.n - g.half) * g.c, y: (((k / g.n) | 0) - g.half) * g.c });

export const passable = (g, p) => { const k = cellOf(g, p); return k >= 0 && !(g.flags[k] & BLOCK); };
export const blockedKind = (g, p) => { const k = cellOf(g, p); return k < 0 ? BLOCK : g.flags[k]; };

// Sel yang bisa dicapai dari posisi pemain tanpa menembus penghalang (BFS 4 arah)
export function reachable(g, from) {
  let s = cellOf(g, from);
  if (s < 0 || (g.flags[s] & BLOCK)) { // GPS meleset ke dalam gedung: mulai dari sel terbuka terdekat
    const o = nearestOpen(g, from); s = o ? cellOf(g, o) : -1;
  }
  if (s === g.reachFrom && g.reach) return g.reach;
  const m = new Uint8Array(g.n * g.n);
  if (s >= 0) {
    const q = [s]; m[s] = 1;
    for (let h = 0; h < q.length; h++) {
      const k = q[h], i = k % g.n, j = (k / g.n) | 0;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= g.n || b >= g.n) continue;
        const kk = b * g.n + a; if (m[kk] || (g.flags[kk] & BLOCK)) continue;
        m[kk] = 1; q.push(kk);
      }
    }
  }
  g.reach = m; g.reachFrom = s;
  return m;
}
export function nearestOpen(g, p) {
  let best = null, bd = 1e9;
  for (let k = 0; k < g.n * g.n; k++) if (!(g.flags[k] & BLOCK)) {
    const q = cellPt(g, k), d = Math.hypot(q.x - p.x, q.y - p.y);
    if (d < bd) { bd = d; best = q; }
  }
  return best;
}

// Apakah titik layak untuk benda permainan (terbuka, tidak di jalan, bisa dicapai)?
export function good(g, p, from, minClr = 2) {
  const k = cellOf(g, p);
  if (k < 0 || (g.flags[k] & (BLOCK | NOSPAWN)) || g.clr[k] < minClr) return false;
  return !!reachable(g, from)[k];
}

// Pilih titik acak yang layak. opt: {from, minD, maxR, minR, avoid:[{x,y}], sep}
export function pick(g, opt) {
  const m = reachable(g, opt.from);
  for (const minClr of [3, 2, 1]) {
    const cand = [];
    let wsum = 0;
    for (let k = 0; k < g.n * g.n; k++) {
      if (!m[k] || (g.flags[k] & (BLOCK | NOSPAWN)) || g.clr[k] < minClr) continue;
      const p = cellPt(g, k), r = Math.hypot(p.x, p.y);
      if (r > opt.maxR || r < (opt.minR || 0)) continue;
      if (Math.hypot(p.x - opt.from.x, p.y - opt.from.y) < (opt.minD || 0)) continue;
      if ((opt.avoid || []).some(a => Math.hypot(a.x - p.x, a.y - p.y) < (opt.sep || 0))) continue;
      const w = (g.flags[k] & PREF) ? 3 : 1;  // jalan setapak & taman lebih disukai
      cand.push([k, w]); wsum += w;
    }
    if (!cand.length) continue;
    let r = Math.random() * wsum;
    for (const [k, w] of cand) { r -= w; if (r <= 0) { const p = cellPt(g, k); return { x: p.x + (Math.random() - 0.5) * 0.6, y: p.y + (Math.random() - 0.5) * 0.6 }; } }
    return cellPt(g, cand[cand.length - 1][0]);
  }
  return null;
}

// Geser titik ke tempat layak terdekat (untuk misi/pos lama yang ternyata di dalam gedung)
export function snap(g, p, from) {
  if (good(g, p, from)) return p;
  const m = reachable(g, from);
  let best = null, bd = 1e9;
  for (const minClr of [2, 1]) {
    for (let k = 0; k < g.n * g.n; k++) {
      if (!m[k] || (g.flags[k] & (BLOCK | NOSPAWN)) || g.clr[k] < minClr) continue;
      const q = cellPt(g, k), d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d < bd) { bd = d; best = q; }
    }
    if (best) return best;
  }
  return p;
}
